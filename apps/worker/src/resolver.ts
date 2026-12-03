import type { Asset } from 'core';
import { schema } from 'db';
import { and, asc, eq, isNotNull, isNull } from 'drizzle-orm';
import type { AlertEvent } from './alerts';
import { MAX_AGE_SECS, PRICE_DECIMALS, type PriceFeed, type PriceUpdate } from './prices-pyth';

/**
 * Resolver (DP-5, BR-10, BR-11, F-06).
 * Touch rule (BR-10): a down market is touched by a price update with price ≤ strike,
 * conf/price ≤ 0.5%, not older than the source's age limit (Hermes 10 s; Pyth on-chain 90 s,
 * Dec 2 change) and published before end_ts (up mirrors). The first qualifying
 * update is stored as the proof. After end_ts: YES if touched, else NO, sent on-chain by the
 * market authority (pm-AMM only allows that after the end). Idempotent: an already-resolved
 * market is just recorded.
 */
export const MAX_CONF_BPS = 50n; // 0.5%
/** No accepted update for this long = a gap in coverage; NO then needs backfill (R-6). */
const GAP_SECS = 15;
const BACKFILL_STEP_SECS = 5;
const BACKFILL_MAX_SAMPLES_PER_TICK = 60;
/** Reclaims per tick (one transaction each), so old markets are worked through gradually. */
const RECLAIMS_PER_TICK = 3;
const usdc6 = (raw: bigint) =>
  `${raw / 1_000_000n}.${(raw % 1_000_000n).toString().padStart(6, '0')}`;

type Market = typeof schema.markets.$inferSelect;

export interface ResolverChain {
  marketState(pubkey: string): Promise<{ resolved: boolean; winning: 'yes' | 'no' | null }>;
  resolve(pubkey: string, side: 'yes' | 'no'): Promise<string>;
  /**
   * Feature 19: claim back the keeper's leftover in a resolved market (simulated first, so a
   * failure costs nothing). Throws NOT_OUR_MARKET when another wallet created it.
   */
  reclaim(pubkey: string): Promise<{ signature: string; usdcRaw: bigint }>;
}

export interface ResolverDeps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- drizzle instances differ by driver
  db: any;
  /** null when no authority key is configured: touches are still recorded, nothing is resolved. */
  chain: ResolverChain | null;
  feed: PriceFeed;
  /** Mainnet refuses to resolve NO without a backfillable (Pyth) feed. */
  cluster: 'devnet' | 'mainnet-beta';
  nowMs?: () => number;
  /** Feature 20: touch / settle / ending-soon events for Telegram alerts (fire and forget). */
  onAlert?: (e: AlertEvent) => void;
  log?: { info: (o: object, m: string) => void; error: (o: object, m: string) => void };
}

/** strike (6 dp, numeric text) → 8 dp bigint, to compare with prices. */
function strike8(text: string): bigint {
  const [w = '0', f = ''] = text.split('.');
  return (
    BigInt(w) * 10n ** BigInt(PRICE_DECIMALS) + BigInt((f + '00000000').slice(0, PRICE_DECIMALS))
  );
}
const fmt8 = (v: bigint) => {
  const s = (v < 0n ? -v : v).toString().padStart(PRICE_DECIMALS + 1, '0');
  return `${v < 0n ? '-' : ''}${s.slice(0, -PRICE_DECIMALS)}.${s.slice(-PRICE_DECIMALS)}`;
};

/** BR-10 for one update and one market (time window checked by the caller). Exported for tests. */
export function qualifies(
  u: Pick<PriceUpdate, 'price' | 'conf'>,
  direction: 'down' | 'up',
  strike: bigint,
): boolean {
  if (u.price <= 0n) return false;
  if (u.conf * 10_000n > u.price * MAX_CONF_BPS) return false;
  return direction === 'down' ? u.price <= strike : u.price >= strike;
}

export class Resolver {
  private markets: Market[] = [];
  private readonly coverage = new Map<Asset, { from: number; last: number }>();
  private readonly backfilledTo = new Map<number, number>();
  private readonly lastPublish = new Map<Asset, number>();
  private readonly lastPrice = new Map<Asset, number>();
  private stopFeed: (() => void) | null = null;
  private ticking = false;
  /** Markets whose reclaim failed this run: logged once, retried after a restart. */
  private readonly reclaimSkipped = new Set<number>();

  constructor(private readonly d: ResolverDeps) {}

  private nowSecs = () => Math.floor((this.d.nowMs ?? Date.now)() / 1000);

  status() {
    const now = this.nowSecs();
    const late = this.markets.filter((m) => m.endTs.getTime() / 1000 < now - 300).length;
    const pyth = [...this.lastPublish.values()];
    return {
      source: this.d.feed.source,
      lastPriceTs: pyth.length ? Math.max(...pyth) : null,
      resolvingLate: late > 0,
    };
  }

  async start() {
    await this.refresh();
    this.stopFeed = this.d.feed.start((u) => void this.onUpdate(u).catch(() => undefined));
  }
  stop() {
    this.stopFeed?.();
  }

  /** Unresolved markets (cached; refreshed every few seconds). */
  async refresh() {
    const before = new Map(this.markets.map((m) => [m.id, m.status]));
    this.markets = (await this.d.db
      .select()
      .from(schema.markets)
      .where(isNull(schema.markets.outcome))) as Market[];
    // A touch recorded outside this process (dev-touch, devnet test tool) still gets its alert.
    for (const m of this.markets)
      if (before.get(m.id) === 'live' && m.status === 'touched')
        this.d.onAlert?.({ kind: 'touched', market: m });
  }

  async onUpdate(u: PriceUpdate) {
    const now = this.nowSecs();
    if (now - u.publishTime > MAX_AGE_SECS[u.source]) return; // stale (BR-10)
    this.lastPublish.set(u.asset, u.publishTime);
    this.lastPrice.set(u.asset, Number(u.price) / 10 ** PRICE_DECIMALS);
    const cov = this.coverage.get(u.asset);
    if (!cov || now - cov.last > GAP_SECS)
      this.coverage.set(u.asset, { from: u.publishTime, last: now });
    else cov.last = now;
    for (const m of this.markets) {
      if (m.asset !== u.asset || m.status !== 'live') continue;
      const start = Math.floor(m.createdAt.getTime() / 1000);
      const end = Math.floor(m.endTs.getTime() / 1000);
      if (u.publishTime < start || u.publishTime >= end) continue;
      if (qualifies(u, m.direction, strike8(m.strike))) await this.recordTouch(m, u);
    }
  }

  private async recordTouch(m: Market, u: PriceUpdate) {
    const rows = await this.d.db
      .insert(schema.touchProofs)
      .values({
        marketId: m.id,
        pythFeedId: u.feedId,
        price: fmt8(u.price),
        conf: fmt8(u.conf),
        publishTime: new Date(u.publishTime * 1000),
        rawUpdate: u.raw,
      })
      .onConflictDoNothing()
      .returning({ id: schema.touchProofs.marketId });
    await this.d.db
      .update(schema.markets)
      .set({ status: 'touched' })
      .where(and(eq(schema.markets.id, m.id), eq(schema.markets.status, 'live')));
    m.status = 'touched';
    if (rows.length > 0) this.d.onAlert?.({ kind: 'touched', market: m });
    if (rows.length > 0)
      this.d.log?.info(
        {
          market: m.pubkey,
          price: fmt8(u.price),
          conf: fmt8(u.conf),
          publishTime: u.publishTime,
          source: u.source,
        },
        'market touched',
      );
  }

  /** Is [start, end) fully seen live for this asset? If not, the start of the unseen part. */
  private unseenUntil(m: Market): number | null {
    const start = Math.max(
      Math.floor(m.createdAt.getTime() / 1000),
      this.backfilledTo.get(m.id) ?? 0,
    );
    const end = Math.floor(m.endTs.getTime() / 1000);
    const cov = this.coverage.get(m.asset);
    if (!cov) return end; // nothing seen yet
    if (cov.from <= start) return null;
    return Math.min(cov.from, end);
  }

  /** Read past prices for the unseen part of a market's life (R-6). true when complete. */
  private async backfill(m: Market): Promise<boolean> {
    const until = this.unseenUntil(m);
    if (until === null) return true;
    if (!this.d.feed.priceAt) return false;
    let t = Math.max(Math.floor(m.createdAt.getTime() / 1000), this.backfilledTo.get(m.id) ?? 0);
    for (let n = 0; n < BACKFILL_MAX_SAMPLES_PER_TICK && t < until; n++, t += BACKFILL_STEP_SECS) {
      const updates = await this.d.feed.priceAt([m.asset], t);
      for (const u of updates) {
        const end = Math.floor(m.endTs.getTime() / 1000);
        if (
          u.asset === m.asset &&
          u.publishTime < end &&
          qualifies(u, m.direction, strike8(m.strike))
        ) {
          await this.recordTouch(m, u);
          this.backfilledTo.set(m.id, until);
          return true;
        }
      }
      this.backfilledTo.set(m.id, t + BACKFILL_STEP_SECS);
    }
    return (this.backfilledTo.get(m.id) ?? 0) >= until;
  }

  /** Settle every ended market (every ~10 s). */
  async tick() {
    if (this.ticking) return;
    this.ticking = true;
    try {
      await this.refresh();
      const now = this.nowSecs();
      for (const m of this.markets) {
        const end = Math.floor(m.endTs.getTime() / 1000);
        this.maybeEndingSoon(m, end, now);
        if (end > now) continue;
        try {
          await this.settle(m, now);
        } catch (err) {
          this.d.log?.error(
            { market: m.pubkey, error: err instanceof Error ? err.message : String(err) },
            'resolve failed; will retry',
          );
        }
      }
      await this.reclaimResolved();
    } finally {
      this.ticking = false;
    }
  }

  private async settle(m: Market, now: number) {
    let side: 'yes' | 'no';
    if (m.status === 'touched') side = 'yes';
    else {
      // NO needs the whole life seen: live coverage past the end, plus backfill of any gap.
      const cov = this.coverage.get(m.asset);
      const end = Math.floor(m.endTs.getTime() / 1000);
      if (!cov || cov.last < end) return; // wait for a price after the end
      const complete = await this.backfill(m);
      // backfill() may have just recorded a touch (it updates m.status).
      if ((m.status as string) === 'touched') side = 'yes';
      else if (complete) side = 'no';
      else if (this.d.cluster === 'devnet' && !this.d.feed.priceAt) {
        this.d.log?.error(
          { market: m.pubkey },
          'no price history for part of this market (the worker was off): resolving NO anyway on devnet',
        );
        side = 'no';
      } else return; // backfill continues next tick
    }
    if (!this.d.chain) return; // no authority key: can't resolve
    const onChain = await this.d.chain.marketState(m.pubkey);
    let resolveTx: string | null = null;
    if (onChain.resolved) side = onChain.winning ?? side;
    else resolveTx = await this.d.chain.resolve(m.pubkey, side);
    await this.d.db
      .update(schema.markets)
      .set({ status: 'resolved', outcome: side, ...(resolveTx ? { resolveTx } : {}) })
      .where(eq(schema.markets.id, m.id));
    this.d.onAlert?.({ kind: side === 'yes' ? 'ready' : 'expired', market: m });
    this.d.log?.info(
      {
        market: m.pubkey,
        outcome: side,
        resolveTx,
        lateBy: now - Math.floor(m.endTs.getTime() / 1000),
      },
      'market resolved',
    );
  }

  /** DESIGN §7 "ending soon": covers of 24 h or more, in their last hour, not yet touched. */
  private maybeEndingSoon(m: Market, end: number, now: number) {
    const start = Math.floor(m.createdAt.getTime() / 1000);
    const price = this.lastPrice.get(m.asset);
    if (m.status !== 'live' || price === undefined) return;
    if (end - start < 24 * 3600 || end <= now || end - now > 3600) return;
    this.d.onAlert?.({ kind: 'endingSoon', market: m, price });
  }

  /**
   * Feature 19: get the keeper's leftover back from resolved markets (oldest first, a few per
   * tick). Without this every market's seed stays locked after it ends.
   */
  async reclaimResolved() {
    if (!this.d.chain) return;
    const rows = (await this.d.db
      .select()
      .from(schema.markets)
      .where(and(isNotNull(schema.markets.outcome), isNull(schema.markets.reclaimTx)))
      .orderBy(asc(schema.markets.id))) as Market[];
    let sent = 0;
    for (const m of rows) {
      if (sent >= RECLAIMS_PER_TICK) break;
      if (this.reclaimSkipped.has(m.id)) continue;
      try {
        const r = await this.d.chain.reclaim(m.pubkey);
        sent++;
        await this.d.db
          .update(schema.markets)
          .set({ reclaimTx: r.signature, reclaimedUsdc: usdc6(r.usdcRaw) })
          .where(eq(schema.markets.id, m.id));
        this.d.log?.info(
          { market: m.pubkey, reclaimTx: r.signature, usdc: usdc6(r.usdcRaw) },
          'leftover reclaimed',
        );
      } catch (err) {
        this.reclaimSkipped.add(m.id);
        const error = err instanceof Error ? err.message : String(err);
        this.d.log?.error(
          { market: m.pubkey, error },
          error === 'NOT_OUR_MARKET'
            ? 'reclaim skipped: another wallet created this market'
            : 'reclaim failed; will retry after a restart',
        );
      }
    }
  }
}
