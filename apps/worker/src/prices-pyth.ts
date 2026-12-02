import { PublicKey } from '@solana/web3.js';
import type { Asset } from 'core';

/**
 * Price feeds for the resolver (BR-10).
 * Default (Q-16 decision B): Pyth price accounts on Solana mainnet, free and verifiable.
 * Optional: Pyth Hermes with a (paid) key: a stream of signed updates + price history (R-6).
 */
export const PYTH_FEED_IDS: Record<Asset, string> = {
  SOL: 'ef0d8b6fda2ceba41da15d4095d1da392a0d2f8ed0c6c7bc0f4cfac8c280b56d',
  ETH: 'ff61491a931112ddf1bd8147cd1b641375f79f5825126d665480874634fd0ace',
  BTC: 'e62df6c8b4a85fe1a67db44dc12de5db330f7ac66b72dc658afedf0f4a415b43',
};
const ASSET_BY_FEED = Object.fromEntries(
  Object.entries(PYTH_FEED_IDS).map(([a, id]) => [id, a as Asset]),
) as Record<string, Asset>;

/** Prices are kept at 8 decimals (Pyth's usual expo is −8). */
export const PRICE_DECIMALS = 8;

export interface PriceUpdate {
  asset: Asset;
  /** Price and confidence at 8 decimals. */
  price: bigint;
  conf: bigint;
  /** Unix seconds when the publisher network produced it. */
  publishTime: number;
  /** Pyth feed id (Hermes), or "pyth-onchain:<price account>" (on-chain feed). */
  feedId: string;
  source: 'pyth' | 'pyth-history' | 'pyth-onchain';
  /** Raw signed update (Hermes) or the price account's bytes (on-chain), stored as proof. */
  raw: Buffer;
}

export interface PriceFeed {
  readonly source: PriceUpdate['source'];
  /** Start delivering updates; returns a stop function. */
  start(onUpdate: (u: PriceUpdate) => void): () => void;
  /** Prices at a past unix second (backfill after downtime, R-6); null if this feed can't. */
  priceAt?(assets: Asset[], unixSecs: number): Promise<PriceUpdate[]>;
}

/** Scale an integer mantissa with exponent `expo` to PRICE_DECIMALS. */
export function scale(mantissa: bigint, expo: number): bigint {
  const shift = PRICE_DECIMALS + expo;
  return shift >= 0 ? mantissa * 10n ** BigInt(shift) : mantissa / 10n ** BigInt(-shift);
}

interface HermesParsed {
  id: string;
  price: { price: string; conf: string; expo: number; publish_time: number };
}
interface HermesBody {
  binary?: { encoding: string; data: string[] };
  parsed?: HermesParsed[];
}

/** Turn one Hermes JSON body into updates (exported for tests). */
export function parseHermes(body: HermesBody, source: 'pyth' | 'pyth-history'): PriceUpdate[] {
  const hex = body.binary?.data?.[0];
  const raw = hex
    ? Buffer.from(hex, body.binary?.encoding === 'base64' ? 'base64' : 'hex')
    : Buffer.alloc(0);
  return (body.parsed ?? []).flatMap((p) => {
    const asset = ASSET_BY_FEED[p.id.replace(/^0x/, '')];
    if (!asset) return [];
    return [
      {
        asset,
        price: scale(BigInt(p.price.price), p.price.expo),
        conf: scale(BigInt(p.price.conf), p.price.expo),
        publishTime: p.price.publish_time,
        feedId: p.id.replace(/^0x/, ''),
        source,
        raw,
      },
    ];
  });
}

export class HermesFeed implements PriceFeed {
  readonly source = 'pyth' as const;
  constructor(
    private readonly base: string,
    private readonly apiKey: string,
    private readonly assets: Asset[] = ['SOL', 'ETH', 'BTC'],
    private readonly log?: {
      error: (o: object, m: string) => void;
      info: (o: object, m: string) => void;
    },
  ) {}

  private ids(assets: Asset[]) {
    return assets.map((a) => `ids[]=${PYTH_FEED_IDS[a]}`).join('&');
  }

  start(onUpdate: (u: PriceUpdate) => void): () => void {
    let stopped = false;
    let controller: AbortController | null = null;
    const loop = async () => {
      let backoff = 1_000;
      while (!stopped) {
        controller = new AbortController();
        try {
          const res = await fetch(
            `${this.base}/v2/updates/price/stream?${this.ids(this.assets)}&parsed=true`,
            {
              headers: { Authorization: `Bearer ${this.apiKey}`, Accept: 'text/event-stream' },
              signal: controller.signal,
            },
          );
          if (!res.ok || !res.body) throw new Error(`Hermes stream → HTTP ${res.status}`);
          this.log?.info({}, 'Pyth price stream connected');
          backoff = 1_000;
          const reader = res.body.getReader();
          const decoder = new TextDecoder();
          let buf = '';
          for (;;) {
            const { value, done } = await reader.read();
            if (done) break;
            buf += decoder.decode(value, { stream: true });
            let nl: number;
            while ((nl = buf.indexOf('\n')) >= 0) {
              const line = buf.slice(0, nl).trim();
              buf = buf.slice(nl + 1);
              if (!line.startsWith('data:')) continue;
              try {
                for (const u of parseHermes(JSON.parse(line.slice(5)) as HermesBody, 'pyth'))
                  onUpdate(u);
              } catch {
                /* skip a malformed event */
              }
            }
          }
        } catch (err) {
          if (stopped) return;
          this.log?.error(
            { error: err instanceof Error ? err.message : String(err) },
            'Pyth stream dropped; reconnecting',
          );
        }
        await new Promise((r) => setTimeout(r, backoff));
        backoff = Math.min(backoff * 2, 30_000);
      }
    };
    void loop();
    return () => {
      stopped = true;
      controller?.abort();
    };
  }

  async priceAt(assets: Asset[], unixSecs: number): Promise<PriceUpdate[]> {
    const res = await fetch(
      `${this.base}/v2/updates/price/${unixSecs}?${this.ids(assets)}&parsed=true`,
      {
        headers: { Authorization: `Bearer ${this.apiKey}` },
        signal: AbortSignal.timeout(10_000),
      },
    );
    if (!res.ok) throw new Error(`Hermes history → HTTP ${res.status}`);
    return parseHermes((await res.json()) as HermesBody, 'pyth-history');
  }
}

/**
 * Pyth prices read from Solana mainnet (Q-16 decision B, Dec 2: Hermes keys are paid-only now).
 * Pyth's push oracle keeps one PriceUpdateV2 account per feed (shard 0), owned by the Pyth
 * receiver program and updated about once a minute when the market is calm (measured Dec 2).
 * Free, and anyone can verify the account on-chain. Polled every 2 s.
 */
export const PYTH_PUSH_ORACLE = 'pythWSnswVUd12oZpeFP8e9CVaEqJg25g1Vtc2biRsT';
export const PYTH_RECEIVER = 'rec5EKMGg6MxZYaMdyBfgwp4d5rB9T1VQH5pJv5LtFJ';

/** Decode a PriceUpdateV2 account (Anchor). Exported for tests. null if not fully verified. */
export function decodePriceUpdateV2(data: Buffer): {
  feedId: string;
  price: bigint;
  conf: bigint;
  expo: number;
  publishTime: number;
} | null {
  let o = 8 + 32; // discriminator + write_authority
  const level = data[o];
  if (level === 0) return null; // Partial{num_signatures}: not fully verified by Wormhole guardians
  o += 1; // Full
  const feedId = data.subarray(o, o + 32).toString('hex');
  o += 32;
  const price = data.readBigInt64LE(o);
  o += 8;
  const conf = data.readBigUInt64LE(o);
  o += 8;
  const expo = data.readInt32LE(o);
  o += 4;
  const publishTime = Number(data.readBigInt64LE(o));
  return { feedId, price, conf, expo, publishTime };
}

/** Shards Pyth may keep a feed's price account in. */
export const PYTH_SHARDS = 8;

/**
 * A feed's price accounts: PDA of [shard as u16 LE, feed id] under the push oracle, one per
 * shard. Which shard Pyth keeps fresh differs per feed (Dec 2: SOL shard 0, ETH/BTC shard 7),
 * so the feed reads all of them and uses the freshest.
 */
export function pythPriceAccounts(asset: Asset): string[] {
  return [...Array(PYTH_SHARDS).keys()].map((shard) => {
    const seed = Buffer.alloc(2);
    seed.writeUInt16LE(shard);
    const [pda] = PublicKey.findProgramAddressSync(
      [seed, Buffer.from(PYTH_FEED_IDS[asset], 'hex')],
      new PublicKey(PYTH_PUSH_ORACLE),
    );
    return pda.toBase58();
  });
}

/** BR-10 age limit per source: Hermes streams sub-second; on-chain accounts update ~once a minute. */
export const MAX_AGE_SECS: Record<PriceUpdate['source'], number> = {
  pyth: 10,
  'pyth-history': 10,
  'pyth-onchain': 90,
};

export class PythOnChainFeed implements PriceFeed {
  readonly source = 'pyth-onchain' as const;
  constructor(
    private readonly rpcUrl: string,
    private readonly accounts: Record<Asset, string[]>,
    private readonly log?: { error: (o: object, m: string) => void },
  ) {}

  start(onUpdate: (u: PriceUpdate) => void): () => void {
    const entries = (Object.entries(this.accounts) as [Asset, string[]][]).flatMap(
      ([asset, list]) => list.map((address) => [asset, address] as const),
    );
    let failing = false;
    const tick = async () => {
      try {
        const res = await fetch(this.rpcUrl, {
          method: 'POST',
          headers: { 'content-type': 'application/json' },
          body: JSON.stringify({
            jsonrpc: '2.0',
            id: 1,
            method: 'getMultipleAccounts',
            params: [entries.map(([, a]) => a), { encoding: 'base64', commitment: 'confirmed' }],
          }),
          signal: AbortSignal.timeout(8_000),
        });
        const body = (await res.json()) as {
          result?: { value: ({ data: [string, string]; owner: string } | null)[] };
        };
        const values = body.result?.value;
        if (!values) throw new Error('bad getMultipleAccounts response');
        failing = false;
        // Freshest verified account per asset.
        const best = new Map<Asset, PriceUpdate>();
        values.forEach((acc, i) => {
          const [asset, address] = entries[i]!;
          if (!acc || acc.owner !== PYTH_RECEIVER) return;
          const raw = Buffer.from(acc.data[0], 'base64');
          const d = decodePriceUpdateV2(raw);
          if (!d || d.feedId !== PYTH_FEED_IDS[asset]) return;
          const cur = best.get(asset);
          if (cur && cur.publishTime >= d.publishTime) return;
          best.set(asset, {
            asset,
            price: scale(d.price, d.expo),
            conf: scale(d.conf, d.expo),
            publishTime: d.publishTime,
            feedId: `pyth-onchain:${address}`,
            source: this.source,
            raw,
          });
        });
        for (const u of best.values()) onUpdate(u);
      } catch (err) {
        if (!failing)
          this.log?.error(
            { error: err instanceof Error ? err.message : String(err) },
            'Pyth on-chain price read failed',
          );
        failing = true;
      }
    };
    void tick();
    const id = setInterval(() => void tick(), 2_000);
    return () => clearInterval(id);
  }
}
