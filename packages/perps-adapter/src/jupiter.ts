import { Connection, PublicKey } from '@solana/web3.js';
import type { Asset } from 'core';
import { type PerpPosition } from './types';

/**
 * Jupiter Perps adapter (TDD §13.2). Read-only, mainnet.
 * Addresses: Jupiter docs (developers.jup.ag/docs/perps, custody + pool pages) and the
 * IDL/examples repo they link (github.com/julianfssen/jupiter-perps-anchor-idl-parsing), Dec 2.
 * Byte offsets checked against a real mainnet Position account (discriminator, pool, custody).
 */
export const JUPITER_PERPS_PROGRAM = new PublicKey('PERPHjGBqRHArX4DySjwM6UJHiR3sWAatqfdBS2qQJu');
export const JLP_POOL = new PublicKey('5BUwFW4nRbftYTDMbgxykoFWqWHPzahFSNAaaaJtVKsq');
const CUSTODY = {
  SOL: new PublicKey('7xS2gz2bTp3fwCC7knJvUWTEU9Tycczu6VhJYKgi1wdz'),
  ETH: new PublicKey('AQCGyheWPLeo6Qp9WpYS9m3Qj479t7R636N9ey1rEjEn'),
  BTC: new PublicKey('5Pv3gM9JrFFH883SWAhvJC9RPYmo8UNxuFtv5bMMALkm'),
  USDC: new PublicKey('G18jKKXQwBbrHeiK3C9MRXhkHsLHf7XgCSisykV46EZa'),
  USDT: new PublicKey('4vkNeXiYEUizLdrpdPS1eC2mccyM4NUPRtERrk6ZETkk'),
};

/** Pyth feed IDs, looked up from the Hermes API (/v2/price_feeds) on Dec 2 — not from memory. */
export const PYTH_FEED_IDS: Record<Asset, string> = {
  SOL: 'ef0d8b6fda2ceba41da15d4095d1da392a0d2f8ed0c6c7bc0f4cfac8c280b56d',
  ETH: 'ff61491a931112ddf1bd8147cd1b641375f79f5825126d665480874634fd0ace',
  BTC: 'e62df6c8b4a85fe1a67db44dc12de5db330f7ac66b72dc658afedf0f4a415b43',
};
/**
 * Hermes moved behind an API key (Pyth docs, read Dec 2): base URL below, header
 * `Authorization: Bearer <key>`, free key from a Pyth Terminal account. The old public
 * hermes.pyth.network answers 401. The key is server-side only (never in the browser).
 */
export const PYTH_HERMES = 'https://pyth.dourolabs.app/hermes';

/** Position account layout (IDL): 8-byte discriminator, then fields in order. */
const OFFSET = {
  owner: 8,
  custody: 72,
  collateralCustody: 104,
  side: 152,
  price: 153,
  sizeUsd: 161,
  collateralUsd: 169,
};
const SIDE_LONG = 1;
const SIDE_SHORT = 2;

/** The 9 fixed position slots per wallet (Jupiter docs): longs use the asset as collateral, shorts USDC/USDT. */
export function positionSlots(wallet: PublicKey) {
  const slots: {
    asset: Asset;
    side: 'long' | 'short';
    custody: PublicKey;
    collateral: PublicKey;
  }[] = [];
  for (const asset of ['SOL', 'ETH', 'BTC'] as const) {
    slots.push({ asset, side: 'long', custody: CUSTODY[asset], collateral: CUSTODY[asset] });
    for (const stable of [CUSTODY.USDC, CUSTODY.USDT]) {
      slots.push({ asset, side: 'short', custody: CUSTODY[asset], collateral: stable });
    }
  }
  return slots.map((s) => {
    const [address] = PublicKey.findProgramAddressSync(
      [
        Buffer.from('position'),
        wallet.toBuffer(),
        JLP_POOL.toBuffer(),
        s.custody.toBuffer(),
        s.collateral.toBuffer(),
        Buffer.from([s.side === 'long' ? SIDE_LONG : SIDE_SHORT]),
      ],
      JUPITER_PERPS_PROGRAM,
    );
    return { ...s, address };
  });
}

export interface DecodedJupiterPosition {
  owner: string;
  custody: string;
  side: 'long' | 'short';
  /** Entry price, 6 dp. */
  price: bigint;
  sizeUsd: bigint;
  collateralUsd: bigint;
}

export function decodePosition(data: Buffer): DecodedJupiterPosition | null {
  if (data.length < 177) return null;
  const sideByte = data[OFFSET.side];
  if (sideByte !== SIDE_LONG && sideByte !== SIDE_SHORT) return null;
  return {
    owner: new PublicKey(data.subarray(OFFSET.owner, OFFSET.owner + 32)).toBase58(),
    custody: new PublicKey(data.subarray(OFFSET.custody, OFFSET.custody + 32)).toBase58(),
    side: sideByte === SIDE_LONG ? 'long' : 'short',
    price: data.readBigUInt64LE(OFFSET.price),
    sizeUsd: data.readBigUInt64LE(OFFSET.sizeUsd),
    collateralUsd: data.readBigUInt64LE(OFFSET.collateralUsd),
  };
}

/**
 * Cushn's estimate (Jupiter doesn't publish its liquidation formula, Q-6/Q-7):
 * long: entry × (1 − collateral/size), short: entry × (1 + collateral/size). Ignores fees and
 * borrow interest, so the real price is somewhat closer to the current price.
 */
export function estimateJupiterLiquidation(p: DecodedJupiterPosition): bigint | null {
  if (p.sizeUsd === 0n || p.collateralUsd >= p.sizeUsd) return null; // ≤ 1x: no liquidation price
  const delta = (p.price * p.collateralUsd) / p.sizeUsd;
  const liq = p.side === 'long' ? p.price - delta : p.price + delta;
  return liq > 0n ? liq : null;
}

type PriceFetcher = (assets: Asset[]) => Promise<Partial<Record<Asset, bigint>>>;

/** Latest Pyth prices (6 dp) from Hermes. Needs a Pyth API key. */
export async function pythPrices(
  assets: Asset[],
  apiKey: string,
): Promise<Partial<Record<Asset, bigint>>> {
  if (assets.length === 0) return {};
  const query = assets.map((a) => `ids[]=${PYTH_FEED_IDS[a]}`).join('&');
  const res = await fetch(`${PYTH_HERMES}/v2/updates/price/latest?${query}&parsed=true`, {
    headers: { Authorization: `Bearer ${apiKey}` },
  });
  if (!res.ok) throw new Error(`Pyth Hermes → HTTP ${res.status}`);
  const body = (await res.json()) as {
    parsed?: { id: string; price: { price: string; expo: number } }[];
  };
  const out: Partial<Record<Asset, bigint>> = {};
  for (const item of body.parsed ?? []) {
    const asset = (Object.keys(PYTH_FEED_IDS) as Asset[]).find(
      (a) => PYTH_FEED_IDS[a] === item.id.replace(/^0x/, ''),
    );
    if (!asset) continue;
    const shift = 6 + item.price.expo; // to 6 dp
    const raw = BigInt(item.price.price);
    out[asset] = shift >= 0 ? raw * 10n ** BigInt(shift) : raw / 10n ** BigInt(-shift);
  }
  return out;
}

/** Fallback without a Pyth key: Phoenix's public oracle price for the asset (no auth). */
export async function phoenixOraclePrices(
  assets: Asset[],
): Promise<Partial<Record<Asset, bigint>>> {
  const out: Partial<Record<Asset, bigint>> = {};
  await Promise.all(
    assets.map(async (a) => {
      const res = await fetch(`https://perp-api.phoenix.trade/v1/market/${a}/stats/latest`);
      if (!res.ok) return;
      const st = (await res.json()) as { oracle_price?: number; mark_price?: number };
      const v = st.oracle_price ?? st.mark_price;
      if (typeof v === 'number') out[a] = BigInt(Math.round(v * 1e6));
    }),
  );
  return out;
}

/** Reference prices for "x% away": Pyth when a key is configured, otherwise Phoenix's oracle price. */
export function referencePrices(pythApiKey?: string): PriceFetcher {
  return async (assets) => {
    if (pythApiKey) {
      try {
        return await pythPrices(assets, pythApiKey);
      } catch {
        // fall through to the public fallback
      }
    }
    return phoenixOraclePrices(assets);
  };
}

/** Read a wallet's open Jupiter Perps positions: one getMultipleAccountsInfo call for the 9 slots. */
export async function getJupiterPositions(
  owner: string,
  opts: {
    connection?: Pick<Connection, 'getMultipleAccountsInfo'>;
    rpcUrl?: string;
    prices?: PriceFetcher;
  } = {},
): Promise<PerpPosition[]> {
  const wallet = new PublicKey(owner);
  const connection =
    opts.connection ??
    new Connection(opts.rpcUrl ?? 'https://api.mainnet-beta.solana.com', 'confirmed');
  const slots = positionSlots(wallet);
  const infos = await connection.getMultipleAccountsInfo(slots.map((s) => s.address));

  const open = slots
    .map((slot, i) => {
      const info = infos[i];
      if (!info || !info.owner.equals(JUPITER_PERPS_PROGRAM)) return null;
      const decoded = decodePosition(info.data as Buffer);
      if (!decoded || decoded.sizeUsd === 0n || decoded.owner !== wallet.toBase58()) return null; // closed or foreign
      return { slot, decoded };
    })
    .filter((x): x is NonNullable<typeof x> => x !== null);
  if (open.length === 0) return [];

  const prices = await (opts.prices ?? referencePrices())([
    ...new Set(open.map((o) => o.slot.asset)),
  ]);
  return open.map(({ slot, decoded }) => {
    const liq = estimateJupiterLiquidation(decoded);
    const mark = prices[slot.asset] ?? decoded.price;
    const units = decoded.price > 0n ? Number(decoded.sizeUsd) / Number(decoded.price) : 0;
    return {
      id: `jupiter:${slot.address.toBase58()}`,
      venue: 'jupiter',
      asset: slot.asset,
      side: decoded.side,
      size: units.toFixed(4).replace(/\.?0+$/, ''),
      sizeUsd: decoded.sizeUsd,
      entryPrice: decoded.price,
      markPrice: mark,
      marginUsd: decoded.collateralUsd,
      leverage:
        decoded.collateralUsd > 0n
          ? Math.round((Number(decoded.sizeUsd) / Number(decoded.collateralUsd)) * 10) / 10
          : 0,
      liquidationPrice: liq,
      liquidationSource: liq === null ? null : 'estimate',
      marginMode: 'isolated',
      coverable: liq !== null,
    } satisfies PerpPosition;
  });
}
