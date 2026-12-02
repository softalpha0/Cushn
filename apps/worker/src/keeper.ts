import {
  ASSETS,
  COVER_LENGTHS,
  MIN_SECS_TO_EXPIRY,
  STRIKE_STEP,
  initialPriceBps,
  isTooClose,
  nextExpiry,
  toBase,
  type Asset,
  type Direction,
} from 'core';
import { schema } from 'db';
import { and, asc, count, eq, gt, gte, isNull } from 'drizzle-orm';

/**
 * Keeper: get-or-create markets on the strike grid and expiry schedule (D-1, DP-4, BR-03/05/06/09).
 * Duplicates are impossible on-chain (deterministic market address, see `KeeperChain.addressFor`)
 * and in the DB (unique key). Creations run one at a time so the daily cap can't be overshot.
 */

/** What the keeper needs from Solana (real one in chain.ts; fakes in tests). */
export interface KeeperChain {
  authority: string;
  addressFor(key: string): { marketId: bigint; pubkey: string };
  exists(pubkey: string): Promise<boolean>;
  firstSignature(pubkey: string): Promise<string | null>;
  create(p: {
    marketId: bigint;
    endTs: number;
    name: string;
    initialPriceBps: number;
    seedRaw: bigint;
  }): Promise<{ signature: string }>;
  balances(): Promise<{ lamports: number; usdcRaw: bigint }>;
}

export interface MarketRequest {
  asset: Asset;
  direction: Direction;
  strike: bigint;
  endTs: number;
}

export interface MarketView {
  pubkey: string;
  asset: Asset;
  direction: Direction;
  strike: string;
  endTs: number;
  status: string;
  seedUsdc: string;
}

export type RequestResult =
  | { status: 'ready'; pubkey: string; created: boolean; market: MarketView }
  | { status: 'creating'; pubkey: string };

export class KeeperError extends Error {
  constructor(
    readonly code: string,
    readonly httpStatus: number,
    message: string,
    readonly extra: Record<string, unknown> = {},
  ) {
    super(message);
  }
}

/** Rent + fees for one market is ~0.028 SOL (Feature 2); keep a margin. */
export const MIN_LAMPORTS = 50_000_000;
/** An end time chosen by a client may be up to this old (the clock moved while they signed). */
const EXPIRY_GRACE_SECS = 60;
const RETRY_DELAYS_MS = [1_000, 2_000, 4_000];
const DAY = 86_400;

export const marketKey = (r: MarketRequest) => `${r.asset}|${r.direction}|${r.strike}|${r.endTs}`;

/** 143500000n → "143.5" */
export function formatStrike(v: bigint): string {
  const whole = v / 1_000_000n;
  const frac = (v % 1_000_000n).toString().padStart(6, '0').replace(/0+$/, '');
  return frac ? `${whole}.${frac}` : `${whole}`;
}

/** "Cushn SOL down 143.5 2026-12-02 16:00Z" (≤ 64 bytes, pm-AMM limit). */
export function marketName(r: MarketRequest): string {
  const when = new Date(r.endTs * 1000).toISOString().slice(0, 16).replace('T', ' ');
  return `Cushn ${r.asset} ${r.direction} ${formatStrike(r.strike)} ${when}Z`;
}

/** Parse untrusted JSON into a MarketRequest, or throw a 400 KeeperError. */
export function parseMarketRequest(body: Record<string, unknown>): MarketRequest {
  const { asset, direction, strike, expiry } = body;
  if (typeof asset !== 'string' || !ASSETS.includes(asset as Asset))
    throw new KeeperError('BAD_REQUEST', 400, 'asset must be SOL, ETH or BTC');
  if (direction !== 'down' && direction !== 'up')
    throw new KeeperError('BAD_REQUEST', 400, 'direction must be down or up');
  let strikeBase: bigint;
  try {
    strikeBase = toBase(String(strike));
  } catch {
    throw new KeeperError('BAD_REQUEST', 400, 'strike must be a plain decimal like "143.5"');
  }
  if (typeof expiry !== 'number' || !Number.isInteger(expiry))
    throw new KeeperError('BAD_REQUEST', 400, 'expiry must be unix seconds');
  return { asset: asset as Asset, direction, strike: strikeBase, endTs: expiry };
}

/** V-12 / BR-05: the end time is the current next expiry for some cover length. */
export function isOfferedExpiry(endTs: number, nowSecs: number): boolean {
  if (endTs - nowSecs < MIN_SECS_TO_EXPIRY) return false;
  return COVER_LENGTHS.some(
    (len) =>
      nextExpiry(len, nowSecs) === endTs || nextExpiry(len, nowSecs - EXPIRY_GRACE_SECS) === endTs,
  );
}

const toView = (row: typeof schema.markets.$inferSelect): MarketView => ({
  pubkey: row.pubkey,
  asset: row.asset,
  direction: row.direction,
  strike: formatStrike(toBase(row.strike)),
  endTs: Math.floor(row.endTs.getTime() / 1000),
  status: row.status,
  seedUsdc: formatStrike(toBase(row.seedUsdc)),
});

export interface KeeperStatus {
  enabled: boolean;
  authority: string | null;
  lowBalance: boolean;
  sol: number | null;
  usdc: number | null;
  checkedAt: number | null;
}

export interface KeeperDeps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- drizzle instances differ by driver
  db: any;
  cluster: 'devnet' | 'mainnet-beta';
  /** null = keeper disabled (no authority key configured). */
  chain: KeeperChain | null;
  getPrice: (asset: Asset) => Promise<bigint>;
  nowMs?: () => number;
  sleep?: (ms: number) => Promise<void>;
  log?: { info: (o: object, m: string) => void; error: (o: object, m: string) => void };
}

export class Keeper {
  private queue: Promise<unknown> = Promise.resolve();
  private readonly inFlight = new Map<string, Promise<RequestResult & { status: 'ready' }>>();
  private lastStatus: KeeperStatus;

  constructor(private readonly d: KeeperDeps) {
    this.lastStatus = {
      enabled: d.chain !== null,
      authority: d.chain?.authority ?? null,
      lowBalance: false,
      sol: null,
      usdc: null,
      checkedAt: null,
    };
  }

  private now = () => (this.d.nowMs ?? Date.now)();
  private nowSecs = () => Math.floor(this.now() / 1000);
  private sleep = (ms: number) =>
    (this.d.sleep ?? ((t) => new Promise((r) => setTimeout(r, t))))(ms);

  status(): KeeperStatus {
    return this.lastStatus;
  }

  private async config() {
    const [row] = await this.d.db.select().from(schema.config).where(eq(schema.config.id, 1));
    if (!row) throw new KeeperError('NO_CONFIG', 503, 'Config row missing');
    return row as typeof schema.config.$inferSelect;
  }

  private async findMarket(r: MarketRequest) {
    const [row] = await this.d.db
      .select()
      .from(schema.markets)
      .where(
        and(
          eq(schema.markets.asset, r.asset),
          eq(schema.markets.direction, r.direction),
          eq(schema.markets.strike, formatStrike(r.strike)),
          eq(schema.markets.endTs, new Date(r.endTs * 1000)),
        ),
      );
    return (row as typeof schema.markets.$inferSelect | undefined) ?? null;
  }

  /** New markets created today (UTC) and the daily limit (BR-06), for the builder's cap state. */
  async newMarketsToday(): Promise<{ today: number; limit: number }> {
    const cfg = await this.config();
    const dayStart = new Date(Math.floor(this.nowSecs() / DAY) * DAY * 1000);
    const [{ n }] = await this.d.db
      .select({ n: count() })
      .from(schema.markets)
      .where(gte(schema.markets.createdAt, dayStart));
    return { today: Number(n), limit: cfg.maxNewMarketsPerDay };
  }

  /** Live markets (GET /markets), soonest end first. */
  async listLive(filter: { asset?: Asset; direction?: Direction } = {}): Promise<MarketView[]> {
    const conds = [
      eq(schema.markets.status, 'live'),
      gt(schema.markets.endTs, new Date(this.now())),
    ];
    if (filter.asset) conds.push(eq(schema.markets.asset, filter.asset));
    if (filter.direction) conds.push(eq(schema.markets.direction, filter.direction));
    const rows = await this.d.db
      .select()
      .from(schema.markets)
      .where(and(...conds))
      .orderBy(asc(schema.markets.endTs), asc(schema.markets.strike));
    return (rows as (typeof schema.markets.$inferSelect)[]).map(toView);
  }

  /** Re-read the authority's balances (60 s housekeeping timer, TDD §10). */
  async checkBalances(): Promise<KeeperStatus> {
    const chain = this.d.chain;
    if (!chain) return this.lastStatus;
    const cfg = await this.config();
    const b = await chain.balances();
    const seedRaw = toBase(cfg.seedUsdc);
    const lowBalance = b.lamports < MIN_LAMPORTS || b.usdcRaw < seedRaw;
    // Log only when it turns low (not every minute), and once when it's topped up again.
    if (lowBalance && !this.lastStatus.lowBalance)
      this.d.log?.error(
        { sol: b.lamports / 1e9, usdc: Number(b.usdcRaw) / 1e6 },
        'keeper balance low: new markets are refused until topped up',
      );
    if (!lowBalance && this.lastStatus.lowBalance)
      this.d.log?.info(
        { sol: b.lamports / 1e9, usdc: Number(b.usdcRaw) / 1e6 },
        'keeper balance ok again',
      );
    this.lastStatus = {
      enabled: true,
      authority: chain.authority,
      lowBalance,
      sol: b.lamports / 1e9,
      usdc: Number(b.usdcRaw) / 1e6,
      checkedAt: this.nowSecs(),
    };
    return this.lastStatus;
  }

  /**
   * Get-or-create (DP-4). Returns the existing market, or creates + seeds one. If creation takes
   * longer than `waitMs`, returns { status: 'creating', pubkey } and keeps going in the background.
   */
  async request(r: MarketRequest, waitMs = 25_000): Promise<RequestResult> {
    // 1. Validate (V-12): grid strike, offered expiry, ≥ 0.5% from price.
    if (r.strike <= 0n || r.strike % STRIKE_STEP[r.asset] !== 0n)
      throw new KeeperError(
        'OFF_GRID',
        400,
        `Strike must be on the ${r.asset} grid (every $${formatStrike(STRIKE_STEP[r.asset])})`,
      );
    if (!isOfferedExpiry(r.endTs, this.nowSecs()))
      throw new KeeperError('BAD_EXPIRY', 400, 'End time is not a scheduled expiry for any length');
    const cfg = await this.config();
    if (cfg.buyingPaused) throw new KeeperError('BUYING_PAUSED', 423, 'New cover is paused');
    let price: bigint;
    try {
      price = await this.d.getPrice(r.asset);
    } catch {
      throw new KeeperError('PRICE_UNAVAILABLE', 503, `Can't read the ${r.asset} price right now`);
    }
    if (isTooClose(r.strike, price, r.direction))
      throw new KeeperError(
        'STRIKE_TOO_CLOSE',
        400,
        `Strike must be at least 0.5% ${r.direction === 'down' ? 'below' : 'above'} the current price ($${formatStrike(price)})`,
        { price: formatStrike(price) },
      );

    // 2. Existing market → return it (works even when the daily cap is reached, AC-15).
    const existing = await this.findMarket(r);
    if (existing)
      return { status: 'ready', pubkey: existing.pubkey, created: false, market: toView(existing) };

    // 3. Create (one at a time; same key shares one creation).
    const chain = this.d.chain;
    if (!chain)
      throw new KeeperError('KEEPER_DISABLED', 503, 'Market creation is not set up on this worker');
    const key = marketKey(r);
    const { pubkey } = chain.addressFor(key);
    let job = this.inFlight.get(key);
    if (!job) {
      job = this.enqueue(() => this.create(r, price, chain)).finally(() =>
        this.inFlight.delete(key),
      );
      this.inFlight.set(key, job);
    }
    let timer: ReturnType<typeof setTimeout> | undefined;
    const waited = await Promise.race([
      job,
      new Promise<null>((res) => {
        timer = setTimeout(() => res(null), waitMs);
      }),
    ]).finally(() => clearTimeout(timer));
    if (waited === null) {
      job.catch(() => undefined); // still running; failures are logged inside create()
      return { status: 'creating', pubkey };
    }
    return waited;
  }

  private enqueue<T>(fn: () => Promise<T>): Promise<T> {
    const run = this.queue.then(fn, fn);
    this.queue = run.catch(() => undefined);
    return run;
  }

  private async create(
    r: MarketRequest,
    price: bigint,
    chain: KeeperChain,
  ): Promise<RequestResult & { status: 'ready' }> {
    // Re-check inside the queue: an earlier job may have created it.
    const again = await this.findMarket(r);
    if (again)
      return { status: 'ready', pubkey: again.pubkey, created: false, market: toView(again) };

    const key = marketKey(r);
    const { marketId, pubkey } = chain.addressFor(key);
    const cfg = await this.config();
    const seedRaw = toBase(cfg.seedUsdc);

    // Recovery: the market exists on-chain (e.g. the worker stopped after creating it) → record it.
    if (await chain.exists(pubkey)) return this.record(r, marketId, pubkey, chain, seedRaw, null);

    // Daily cap (BR-06), counted per UTC day.
    const dayStart = new Date(Math.floor(this.nowSecs() / DAY) * DAY * 1000);
    const [{ n }] = await this.d.db
      .select({ n: count() })
      .from(schema.markets)
      .where(gte(schema.markets.createdAt, dayStart));
    if (Number(n) >= cfg.maxNewMarketsPerDay)
      throw new KeeperError('DAILY_CAP', 409, 'Daily limit for new markets reached', {
        limit: cfg.maxNewMarketsPerDay,
      });

    // Mainnet: at most N open 7d/30d markets (BR-06). 7d/30d ends are always > 2 days away.
    if (this.d.cluster === 'mainnet-beta' && r.endTs - this.nowSecs() > 2 * DAY) {
      const [{ n: open }] = await this.d.db
        .select({ n: count() })
        .from(schema.markets)
        .where(
          and(
            eq(schema.markets.status, 'live'),
            gt(schema.markets.endTs, new Date((this.nowSecs() + 2 * DAY) * 1000)),
          ),
        );
      if (Number(open) >= cfg.maxOpenLongExpiry)
        throw new KeeperError('LONG_EXPIRY_CAP', 409, 'Too many open 7d/30d markets');
    }

    // Balance (DP-4: stop creating when low).
    const status = await this.checkBalances();
    if (status.lowBalance)
      throw new KeeperError(
        'LOW_BALANCE',
        503,
        'Market creation is paused while the keeper is topped up',
      );

    const volBps = { SOL: cfg.volSolBps, ETH: cfg.volEthBps, BTC: cfg.volBtcBps }[r.asset];
    const priceBps = initialPriceBps({
      price,
      strike: r.strike,
      direction: r.direction,
      secsToEnd: r.endTs - this.nowSecs(),
      volBps,
    });

    // Create + seed, retried 3× (DP-4). Before each retry, check if an earlier try landed.
    let lastErr: unknown;
    for (let attempt = 0; attempt <= RETRY_DELAYS_MS.length; attempt++) {
      if (attempt > 0) {
        await this.sleep(RETRY_DELAYS_MS[attempt - 1]!);
        if (await chain.exists(pubkey))
          return this.record(r, marketId, pubkey, chain, seedRaw, null);
      }
      try {
        const { signature } = await chain.create({
          marketId,
          endTs: r.endTs,
          name: marketName(r),
          initialPriceBps: priceBps,
          seedRaw,
        });
        this.d.log?.info({ pubkey, key, priceBps, seed: cfg.seedUsdc }, 'market created');
        return this.record(r, marketId, pubkey, chain, seedRaw, signature);
      } catch (err) {
        lastErr = err;
        this.d.log?.error(
          { key, attempt: attempt + 1, error: err instanceof Error ? err.message : String(err) },
          'market creation failed',
        );
      }
    }
    throw new KeeperError('CREATE_FAILED', 503, "Couldn't open that market right now", {
      cause: lastErr instanceof Error ? lastErr.message : String(lastErr),
    });
  }

  private async record(
    r: MarketRequest,
    marketId: bigint,
    pubkey: string,
    chain: KeeperChain,
    seedRaw: bigint,
    signature: string | null,
  ): Promise<RequestResult & { status: 'ready' }> {
    const createTx = signature ?? (await chain.firstSignature(pubkey)) ?? `unknown:${pubkey}`;
    await this.d.db
      .insert(schema.markets)
      .values({
        pubkey,
        marketId,
        asset: r.asset,
        direction: r.direction,
        strike: formatStrike(r.strike),
        endTs: new Date(r.endTs * 1000),
        seedUsdc: formatStrike(seedRaw),
        status: 'live',
        createTx,
      })
      .onConflictDoNothing();
    const row = await this.findMarket(r);
    if (!row) throw new KeeperError('CREATE_FAILED', 503, 'Market created but not recorded');
    return {
      status: 'ready',
      pubkey: row.pubkey,
      created: signature !== null,
      market: toView(row),
    };
  }
}

/** One-time cluster defaults (decision Dec 2): devnet seed $500, 5 new markets/day. */
export async function applyClusterDefaults(
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- drizzle instances differ by driver
  db: any,
  cluster: 'devnet' | 'mainnet-beta',
): Promise<boolean> {
  const set =
    cluster === 'devnet'
      ? { seedUsdc: '500', maxNewMarketsPerDay: 5, defaultsFor: cluster }
      : { defaultsFor: cluster }; // mainnet seed/cap decided before Feature 19 (Q-3)
  const rows = await db
    .update(schema.config)
    .set({ ...set, updatedAt: new Date() })
    .where(and(eq(schema.config.id, 1), isNull(schema.config.defaultsFor)))
    .returning({ id: schema.config.id });
  return rows.length > 0;
}
