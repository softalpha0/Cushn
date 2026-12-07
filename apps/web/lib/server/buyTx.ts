import { getAssociatedTokenAddressSync } from '@solana/spl-token';
import { PublicKey } from '@solana/web3.js';
import { CushnPmAmm, clusterConfig, quoteBuyYesFromAccount } from 'pm-amm-client';

/**
 * Server-only: prepare an UNSIGNED "buy YES" transaction for a trader's wallet (F-04, V-01–V-09).
 * Shared by POST /api/buy-tx (the app, Feature 10) and the Blink (Feature 22), so both run the
 * same checks and build the same transaction. Cushn never signs or holds funds here.
 */

export const cluster = (process.env.NEXT_PUBLIC_MARKETS_CLUSTER ?? 'devnet') as
  'devnet' | 'mainnet-beta';
export const WORKER = process.env.NEXT_PUBLIC_WORKER_URL ?? 'http://localhost:4000';
/** BR-07: never more than the larger cap in one buy (the builder applies the per-length cap). */
export const MAX_TOKENS = 500;
/** BR-07: max tokens one wallet may hold in one market. */
export const WALLET_MARKET_CAP = 1_000;
/** V-03: keep ≥ 0.01 SOL for fees. */
const MIN_SOL_LAMPORTS = 10_000_000;
const SIGNATURE_FEE_LAMPORTS = 5_000;
/** E-05: a higher price than shown by more than the 1% tolerance (BR-13) needs a new confirm. */
const PRICE_TOLERANCE_BPS = 100;

let amm: CushnPmAmm | null = null;
export const ammClient = () =>
  (amm ??= new CushnPmAmm(
    clusterConfig(
      cluster,
      process.env.MARKETS_RPC_URL || process.env.NEXT_PUBLIC_MARKETS_RPC_URL || undefined,
    ),
  ));

/** Error text for the server log, including Node's network cause (e.g. ENOTFOUND, ETIMEDOUT). */
export function describe(e: unknown): string {
  if (!(e instanceof Error)) return String(e);
  const cause = (e as { cause?: { code?: string; message?: string } }).cause;
  return cause ? `${e.message} (cause: ${cause.code ?? cause.message})` : e.message;
}

/** V-09 kill switch from the worker; null when it can't be checked (callers fail closed). */
export async function buyingPaused(): Promise<boolean | null> {
  try {
    const r = await fetch(`${WORKER}/config`, { signal: AbortSignal.timeout(3_000) });
    if (!r.ok) return null;
    return ((await r.json()) as { buyingPaused: boolean }).buyingPaused;
  } catch {
    return null;
  }
}

/**
 * BR-14: the market's status as Cushn's worker knows it. "Touched" exists only there (the chain
 * learns the result at resolution), so every buy asks (bug 11). 'missing' = not a Cushn market;
 * null = the worker can't be reached (callers fail closed, like the kill switch).
 */
export async function cushnMarket(
  market: string,
): Promise<{ status: string; asset: string; direction: string } | 'missing' | null> {
  try {
    const r = await fetch(`${WORKER}/proof/${market}`, { signal: AbortSignal.timeout(3_000) });
    if (r.status === 404) return 'missing';
    if (!r.ok) return null;
    const { status, asset, direction } = (
      (await r.json()) as { market: { status: string; asset: string; direction: string } }
    ).market;
    return { status, asset, direction };
  } catch {
    return null;
  }
}

/**
 * Feature 26: how much more cover (whole USDC) this asset + direction can take before Cushn's
 * exposure limits; null when the worker can't be reached (callers fail closed).
 */
export async function exposureRoom(asset: string, direction: string): Promise<number | null> {
  try {
    const r = await fetch(`${WORKER}/exposure?asset=${asset}&direction=${direction}`, {
      signal: AbortSignal.timeout(3_000),
    });
    if (!r.ok) return null;
    const room = ((await r.json()) as { roomTokens?: number }).roomTokens;
    return typeof room === 'number' ? room : null;
  } catch {
    return null;
  }
}

export interface BuyQuoteOut {
  usdcInRaw: string;
  feeRaw: string;
  minYesRaw: string;
  tokens: number;
  endTs: number;
  quotedAt: number;
}

export type BuyTxResult =
  | {
      ok: true;
      quote: BuyQuoteOut;
      feeLamports: number;
      tx?: string;
      lastValidBlockHeight?: number;
    }
  | { ok: false; status: number; code: string; message: string; extra?: Record<string, string> };

const fail = (
  status: number,
  code: string,
  message: string,
  extra?: Record<string, string>,
): BuyTxResult => ({ ok: false, status, code, message, extra });

export async function prepareBuyTx(p: {
  market: string;
  wallet: string;
  tokens: number;
  /** The price the trader was shown (E-05); skipped when absent. */
  shownUsdcInRaw?: number;
  dryRun?: boolean;
  /** Per-buy cap for this market's length (BR-07); defaults to the larger cap. */
  maxTokens?: number;
  /** Also enforce the 1,000-per-wallet-per-market cap from the wallet's YES balance. */
  checkWalletCap?: boolean;
}): Promise<BuyTxResult> {
  let market: PublicKey;
  let wallet: PublicKey;
  try {
    market = new PublicKey(p.market);
    wallet = new PublicKey(p.wallet);
  } catch {
    return fail(400, 'BAD_REQUEST', 'market and wallet must be Solana addresses');
  }
  const max = Math.min(p.maxTokens ?? MAX_TOKENS, MAX_TOKENS);
  if (!Number.isInteger(p.tokens) || p.tokens <= 0 || p.tokens > max)
    return fail(400, 'BAD_TOKENS', `tokens must be 1–${max}`, { max: String(max) });

  // V-09 kill switch (fail closed: if we can't check it, don't build a buy).
  const paused = await buyingPaused();
  if (paused !== false) return fail(423, 'BUYING_PAUSED', 'New cover is paused');

  // BR-14 (bug 11): no new cover once price has touched the strike, even though the chain would
  // still accept the swap until the market resolves.
  const info = await cushnMarket(p.market);
  if (info === null) return fail(503, 'BUY_UNAVAILABLE', "Can't check this market right now");
  if (info === 'missing') return fail(404, 'NO_MARKET', 'Not a Cushn market');
  const { status } = info;
  if (status === 'touched') return fail(409, 'MARKET_TOUCHED', 'Price already touched the strike'); // BR-14, E-06
  if (status !== 'live' && status !== 'created')
    return fail(409, 'MARKET_CLOSED', 'This market just closed to new cover'); // V-07, E-06

  // Feature 26: exposure limits, so one crash can't take more than Cushn can pay.
  const room = await exposureRoom(info.asset, info.direction);
  if (room === null) return fail(503, 'BUY_UNAVAILABLE', "Can't check Cushn's limits right now");
  if (p.tokens > room)
    return fail(409, 'EXPOSURE_FULL', `Cushn can take ${room} more of this cover right now`, {
      room: String(room),
    });

  try {
    const amm = ammClient();
    const m = await amm.fetchMarket(market);
    const now = Math.floor(Date.now() / 1000);
    if (m.resolved || Number(m.endTs) - now < 60)
      return fail(409, 'MARKET_CLOSED', 'This market just closed to new cover'); // V-07, E-06
    const q = quoteBuyYesFromAccount(market, m, p.tokens, now);

    const shown = p.shownUsdcInRaw;
    if (
      shown !== undefined &&
      Number.isFinite(shown) &&
      shown > 0 &&
      q.usdcInRaw * 10_000 > shown * (10_000 + PRICE_TOLERANCE_BPS)
    )
      return fail(409, 'PRICE_CHANGED', 'The price changed', {
        newUsdcInRaw: String(q.usdcInRaw),
      }); // E-05

    // V-02 / V-03 balances, and (Blink) the wallet's YES already held in this market.
    const ata = (mint: PublicKey) =>
      amm.connection
        .getTokenAccountBalance(getAssociatedTokenAddressSync(mint, wallet))
        .then((r) => Number(r.value.amount))
        .catch(() => 0);
    const [lamports, usdcRaw, yesRaw] = await Promise.all([
      amm.connection.getBalance(wallet),
      ata(m.collateralMint),
      p.checkWalletCap ? ata(amm.sdk.yesMint(market)) : Promise.resolve(0),
    ]);
    if (p.checkWalletCap) {
      const held = Math.floor(yesRaw / 1_000_000);
      if (held + p.tokens > WALLET_MARKET_CAP)
        return fail(409, 'WALLET_CAP', 'Over the cover limit for this market', {
          left: String(Math.max(0, WALLET_MARKET_CAP - held)),
        });
    }
    if (usdcRaw < q.usdcInRaw)
      return fail(402, 'NOT_ENOUGH_USDC', 'Not enough USDC', {
        needRaw: String(q.usdcInRaw),
        haveRaw: String(usdcRaw),
      }); // E-02

    const built = await amm.buildBuyYesTx(wallet, q, m);
    const feeLamports = SIGNATURE_FEE_LAMPORTS + built.rentLamports;
    if (lamports < Math.max(MIN_SOL_LAMPORTS, feeLamports))
      return fail(402, 'NOT_ENOUGH_SOL', 'Not enough SOL for fees'); // E-04

    const quote: BuyQuoteOut = {
      usdcInRaw: String(q.usdcInRaw),
      feeRaw: String(q.feeRaw),
      minYesRaw: String(q.minYesRaw),
      tokens: p.tokens,
      endTs: Number(m.endTs),
      quotedAt: q.quotedAt,
    };
    if (p.dryRun) return { ok: true, quote, feeLamports };
    return {
      ok: true,
      quote,
      feeLamports,
      tx: built.tx
        .serialize({ requireAllSignatures: false, verifySignatures: false })
        .toString('base64'),
      lastValidBlockHeight: built.lastValidBlockHeight,
    };
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error(JSON.stringify({ at: 'buy-tx', error: describe(e) }));
    if (msg.includes('Not enough liquidity'))
      return fail(409, 'NO_LIQUIDITY', 'Not enough liquidity for that size');
    if (msg.includes('No pm-AMM market')) return fail(404, 'NO_MARKET', 'Market not found');
    return fail(503, 'BUY_UNAVAILABLE', "Can't prepare the buy right now");
  }
}
