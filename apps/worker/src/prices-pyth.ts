import type { Asset } from 'core';

/**
 * Price feeds for the resolver (BR-10, Q-16 decision A, Dec 2).
 * Pyth Hermes (API key, server-side only): live stream of signed updates + price at a past time
 * for backfill (R-6). Without a key, devnet only: Phoenix's oracle price, clearly labelled.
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
  /** Pyth feed id, or "phoenix:SOL" for the devnet fallback. */
  feedId: string;
  source: 'pyth' | 'pyth-history' | 'phoenix-devnet-fallback';
  /** Raw signed update (Pyth) or the JSON we received (fallback), stored as proof. */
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

/** Devnet-only fallback while no Pyth key is set: Phoenix oracle every 2 s, conf unknown (0). */
export class PhoenixDevnetFeed implements PriceFeed {
  readonly source = 'phoenix-devnet-fallback' as const;
  constructor(private readonly assets: Asset[] = ['SOL', 'ETH', 'BTC']) {}
  start(onUpdate: (u: PriceUpdate) => void): () => void {
    const tick = async () => {
      await Promise.all(
        this.assets.map(async (asset) => {
          try {
            const res = await fetch(
              `https://perp-api.phoenix.trade/v1/market/${asset}/stats/latest`,
              {
                signal: AbortSignal.timeout(5_000),
              },
            );
            if (!res.ok) return;
            const text = await res.text();
            const st = JSON.parse(text) as { oracle_price?: number };
            if (typeof st.oracle_price !== 'number') return;
            onUpdate({
              asset,
              price: BigInt(Math.round(st.oracle_price * 1e8)),
              conf: 0n,
              publishTime: Math.floor(Date.now() / 1000),
              feedId: `phoenix:${asset}`,
              source: this.source,
              raw: Buffer.from(text),
            });
          } catch {
            /* next tick */
          }
        }),
      );
    };
    void tick();
    const id = setInterval(() => void tick(), 2_000);
    return () => clearInterval(id);
  }
}
