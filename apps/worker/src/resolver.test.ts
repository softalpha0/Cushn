import { PGlite } from '@electric-sql/pglite';
import { runMigrations, schema } from 'db';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { beforeEach, describe, expect, it } from 'vitest';
import { type PriceFeed, type PriceUpdate, parseHermes, scale } from './prices-pyth';
import { Resolver, type ResolverChain, qualifies } from './resolver';

const T0 = Date.UTC(2026, 11, 2, 15, 0) / 1000; // market start
const END = T0 + 3600;
let db: ReturnType<typeof drizzle<typeof schema>>;
let clock = T0 + 60;

beforeEach(async () => {
  const pg = new PGlite();
  await runMigrations(pg);
  db = drizzle(pg, { schema });
  clock = T0 + 60;
  await db.insert(schema.markets).values({
    pubkey: 'MktDown',
    marketId: 1n,
    asset: 'SOL',
    direction: 'down',
    strike: '143.5',
    endTs: new Date(END * 1000),
    seedUsdc: '500',
    status: 'live',
    createTx: 'c1',
    createdAt: new Date(T0 * 1000),
  });
});

/** Fake feed: push updates by hand; optional history for backfill. */
function feed(history?: (t: number) => PriceUpdate[]) {
  let push: (u: PriceUpdate) => void = () => {};
  const f: PriceFeed & { push: (u: PriceUpdate) => Promise<void> } = {
    source: 'pyth',
    start(on) {
      push = on;
      return () => {};
    },
    ...(history ? { priceAt: async (_a: unknown, t: number) => history(t) } : {}),
    push: async (u) => {
      push(u);
      await new Promise((r) => setTimeout(r, 5));
    },
  };
  return f;
}
const upd = (price: string, opts: Partial<PriceUpdate> = {}): PriceUpdate => ({
  asset: 'SOL',
  price: scale(BigInt(Math.round(Number(price) * 1e8)), -8),
  conf: 5_000_000n, // $0.05
  publishTime: clock - 1,
  feedId: 'ef0d',
  source: 'pyth',
  raw: Buffer.from('signed-update'),
  ...opts,
});
function chain(alreadyResolved: 'yes' | 'no' | null = null) {
  const calls: string[] = [];
  const reclaims: string[] = [];
  const c: ResolverChain = {
    marketState: async () => ({ resolved: alreadyResolved !== null, winning: alreadyResolved }),
    resolve: async (_p, side) => {
      calls.push(side);
      return `resolve-${side}`;
    },
    reclaim: async (p) => {
      reclaims.push(p);
      return { signature: `reclaim-${p}`, usdcRaw: 221_959_661n };
    },
  };
  return { c, calls, reclaims };
}
const market = async () =>
  (await db.select().from(schema.markets).where(eq(schema.markets.pubkey, 'MktDown')))[0]!;
const make = (f: PriceFeed, c: ResolverChain | null = chain().c) =>
  new Resolver({ db, chain: c, feed: f, cluster: 'mainnet-beta', nowMs: () => clock * 1000 });

describe('BR-10 touch rule', () => {
  it('qualifies only at/through the strike with confidence ≤ 0.5%', () => {
    const strike = 14_350_000_000n; // $143.50 at 8 dp
    expect(qualifies({ price: 14_348_000_000n, conf: 5_000_000n }, 'down', strike)).toBe(true);
    expect(qualifies({ price: 14_350_000_000n, conf: 0n }, 'down', strike)).toBe(true);
    expect(qualifies({ price: 14_351_000_000n, conf: 0n }, 'down', strike)).toBe(false);
    expect(qualifies({ price: 14_348_000_000n, conf: 100_000_000n }, 'down', strike)).toBe(false); // 0.7%
    expect(qualifies({ price: 14_351_000_000n, conf: 0n }, 'up', strike)).toBe(true);
  });
});

describe('Resolver', () => {
  it('AC-07: a valid update at $143.48 marks the market Touched and stores the proof', async () => {
    const f = feed();
    const r = make(f);
    await r.start();
    await f.push(upd('143.60'));
    expect((await market()).status).toBe('live');
    await f.push(upd('143.48'));
    expect((await market()).status).toBe('touched');
    const [proof] = await db.select().from(schema.touchProofs);
    expect(proof).toMatchObject({ price: '143.48000000', conf: '0.05000000', pythFeedId: 'ef0d' });
    expect(Buffer.from(proof!.rawUpdate).toString()).toBe('signed-update');
  });

  it('ignores stale (> 10 s) and wide-confidence updates', async () => {
    const f = feed();
    await make(f).start();
    await f.push(upd('143.00', { publishTime: clock - 11 }));
    await f.push(upd('143.00', { conf: 1_000_000_000n })); // $10 conf
    expect((await market()).status).toBe('live');
    expect(await db.select().from(schema.touchProofs)).toHaveLength(0);
  });

  it('AC-08: touched → resolves YES after the end; never before', async () => {
    const f = feed();
    const { c, calls } = chain();
    const r = make(f, c);
    await r.start();
    await f.push(upd('143.00'));
    await r.tick();
    expect(calls).toEqual([]); // not ended yet
    clock = END + 5;
    await r.tick();
    expect(calls).toEqual(['yes']);
    expect(await market()).toMatchObject({
      status: 'resolved',
      outcome: 'yes',
      resolveTx: 'resolve-yes',
    });
  });

  it('AC-08: no touch with full coverage → resolves NO after a price past the end', async () => {
    const f = feed();
    const { c, calls } = chain();
    // Coverage from before the market started: start the resolver early.
    clock = T0 - 5;
    const r = make(f, c);
    await r.start();
    await f.push(upd('150', { publishTime: T0 - 6 }));
    for (clock = T0; clock <= END + 2; clock += 10) await f.push(upd('150'));
    await r.tick();
    expect(calls).toEqual(['no']);
    expect((await market()).outcome).toBe('no');
  });

  it('restart mid-market: backfills the unseen part from history and finds the touch', async () => {
    // Worker came up 30 min into the market; history shows a touch at T0 + 600.
    const hist = (t: number) => [
      upd(t >= T0 + 600 && t < T0 + 610 ? '143.40' : '150', {
        publishTime: t,
        source: 'pyth-history',
      }),
    ];
    const f = feed(hist);
    const { c, calls } = chain();
    clock = T0 + 1800;
    const r = make(f, c);
    await r.start();
    for (; clock <= END + 2; clock += 10) await f.push(upd('150'));
    for (let i = 0; i < 10 && calls.length === 0; i++) await r.tick(); // backfill runs in slices
    expect(calls).toEqual(['yes']);
    const [proof] = await db.select().from(schema.touchProofs);
    expect(proof?.price).toBe('143.40000000');
  });

  it('mainnet without history refuses to resolve NO over a gap', async () => {
    const f = feed(); // no priceAt
    const { c, calls } = chain();
    clock = T0 + 1800; // came up late → gap
    const r = make(f, c);
    await r.start();
    for (; clock <= END + 2; clock += 10) await f.push(upd('150'));
    await r.tick();
    expect(calls).toEqual([]);
    expect((await market()).outcome).toBeNull();
  });

  it('idempotent: an already-resolved market is recorded, not resolved again', async () => {
    const f = feed();
    const { c, calls } = chain('yes');
    const r = make(f, c);
    await r.start();
    await f.push(upd('143.00'));
    clock = END + 5;
    await r.tick();
    await r.tick();
    expect(calls).toEqual([]);
    expect((await market()).outcome).toBe('yes');
  });

  it('without an authority key, touches are recorded but nothing is resolved', async () => {
    const f = feed();
    const r = make(f, null);
    await r.start();
    await f.push(upd('143.00'));
    clock = END + 5;
    await r.tick();
    expect(await market()).toMatchObject({ status: 'touched', outcome: null });
  });
});

describe('parseHermes', () => {
  it('reads Hermes JSON (parsed + binary) into 8-dp prices', () => {
    const [u] = parseHermes(
      {
        binary: { encoding: 'hex', data: ['504e4155'] },
        parsed: [
          {
            id: 'ef0d8b6fda2ceba41da15d4095d1da392a0d2f8ed0c6c7bc0f4cfac8c280b56d',
            price: { price: '14348000000', conf: '5000000', expo: -8, publish_time: 1796220000 },
          },
        ],
      },
      'pyth',
    );
    expect(u).toMatchObject({
      asset: 'SOL',
      price: 14_348_000_000n,
      conf: 5_000_000n,
      publishTime: 1796220000,
    });
    expect(u!.raw.toString('hex')).toBe('504e4155');
  });
  it('scales other exponents', () => {
    expect(scale(1435n, -1)).toBe(14_350_000_000n);
    expect(scale(1_434_800_000_000n, -10)).toBe(14_348_000_000n);
  });
});

describe('GET /proof/:pubkey', () => {
  it('returns the market, rule and touch proof; 404 for unknown markets', async () => {
    const { buildServer } = await import('./server');
    const f = feed();
    await make(f).start();
    await f.push(upd('143.48'));
    const app = buildServer({ db, cluster: 'devnet', allowedOrigins: [], getSlot: async () => 1 });
    const res = await app.inject({ method: 'GET', url: '/proof/MktDown' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toMatchObject({
      market: { pubkey: 'MktDown', strike: '143.5', status: 'touched', outcome: null },
      rule: { maxConfBps: 50, maxAgeSecs: 10, feedSource: 'pyth' },
      touched: true,
      proof: {
        price: '143.48000000',
        conf: '0.05000000',
        rawUpdateHex: Buffer.from('signed-update').toString('hex'),
      },
    });
    expect((await app.inject({ method: 'GET', url: '/proof/Nope' })).statusCode).toBe(404);
  });

  it('without a touch proof, states the rule of the source this worker resolves with', async () => {
    const { buildServer } = await import('./server');
    await make(feed()).start();
    const app = buildServer({
      db,
      cluster: 'devnet',
      allowedOrigins: [],
      getSlot: async () => 1,
      priceSource: 'pyth-onchain',
    });
    const res = await app.inject({ method: 'GET', url: '/proof/MktDown' });
    expect(res.json()).toMatchObject({
      rule: { maxAgeSecs: 90, feedSource: 'pyth-onchain' },
      touched: false,
      proof: null,
    });
  });
});

describe('Pyth on-chain feed (Q-16 decision B)', () => {
  it('decodes a real PriceUpdateV2 account (SOL/USD, captured from mainnet Dec 2)', async () => {
    const { readFileSync } = await import('node:fs');
    const { decodePriceUpdateV2, PYTH_FEED_IDS } = await import('./prices-pyth');
    const raw = Buffer.from(
      readFileSync(new URL('./fixtures/pyth-sol-price-update-v2.b64', import.meta.url), 'utf8'),
      'base64',
    );
    const d = decodePriceUpdateV2(raw)!;
    expect(d.feedId).toBe(PYTH_FEED_IDS.SOL);
    expect(d.expo).toBe(-8);
    expect(Number(d.price) / 1e8).toBeGreaterThan(10);
    expect(Number(d.conf)).toBeGreaterThan(0);
    expect(d.publishTime).toBeGreaterThan(1_790_000_000);
  });
  it('derives the shard accounts (SOL shard 0 and ETH shard 7 match the live ones)', async () => {
    const { pythPriceAccounts } = await import('./prices-pyth');
    expect(pythPriceAccounts('SOL')[0]).toBe('7UVimffxr9ow1uXYxsr4LHAcV58mLzhmwaeKvJ1pjLiE');
    expect(pythPriceAccounts('ETH')[7]).toBe('6YhCw6hZwkQQ22MtYeXn7zLwGRKqM1AUCTLkSiMpuuA9');
    expect(pythPriceAccounts('BTC')[7]).toBe('GJ2bfPSgXcEBWMfuFXicboWqWf75Xy4dESX36ojBciNV');
  });
  it('on-chain prices may be up to 90 s old (BR-10 change); older ones are ignored', async () => {
    const f = feed();
    await make(f).start();
    await f.push(upd('143.00', { source: 'pyth-onchain', publishTime: clock - 91 }));
    expect((await market()).status).toBe('live');
    await f.push(
      upd('143.00', {
        source: 'pyth-onchain',
        publishTime: clock - 60,
        feedId: 'pyth-onchain:7UVi',
      }),
    );
    expect((await market()).status).toBe('touched');
  });
});

describe('reclaim leftover after resolution (Feature 19)', () => {
  const resolvedRow = (n: number) => ({
    pubkey: `Old${n}`,
    marketId: BigInt(100 + n),
    asset: 'SOL' as const,
    direction: 'down' as const,
    strike: String(50 + n),
    endTs: new Date((T0 - 3600) * 1000),
    seedUsdc: '500',
    status: 'resolved' as const,
    outcome: 'no' as const,
    createTx: `old-c${n}`,
  });
  const errors: string[] = [];
  const log = { info: () => undefined, error: (_o: object, m: string) => void errors.push(m) };

  it('reclaims right after resolving, once, and records the USDC paid back', async () => {
    const f = feed();
    const { c, reclaims } = chain();
    const r = make(f, c);
    await r.start();
    await f.push(upd('143.00'));
    clock = END + 5;
    await r.tick();
    await r.tick();
    expect(reclaims).toEqual(['MktDown']);
    expect(await market()).toMatchObject({
      outcome: 'yes',
      reclaimTx: 'reclaim-MktDown',
      reclaimedUsdc: '221.959661',
    });
  });

  it('works through old resolved markets, oldest first, 3 per tick', async () => {
    await db.insert(schema.markets).values([1, 2, 3, 4].map(resolvedRow));
    const { c, reclaims } = chain();
    const r = make(feed(), c);
    await r.tick();
    expect(reclaims).toEqual(['Old1', 'Old2', 'Old3']);
    await r.tick();
    expect(reclaims).toEqual(['Old1', 'Old2', 'Old3', 'Old4']);
    await r.tick();
    expect(reclaims).toHaveLength(4); // nothing left
  });

  it('a failed or foreign market is logged once and left unreclaimed (no retry loop)', async () => {
    await db.insert(schema.markets).values([resolvedRow(1), resolvedRow(2)]);
    const { c } = chain();
    let tries = 0;
    c.reclaim = async (p) => {
      tries++;
      throw new Error(p === 'Old1' ? 'NOT_OUR_MARKET' : 'Reclaim simulation failed: x');
    };
    errors.length = 0;
    const r = new Resolver({
      db,
      chain: c,
      feed: feed(),
      cluster: 'devnet',
      log,
      nowMs: () => clock * 1000,
    });
    await r.tick();
    await r.tick();
    expect(tries).toBe(2);
    expect(errors).toEqual([
      'reclaim skipped: another wallet created this market',
      'reclaim failed; will retry after a restart',
    ]);
    const rows = await db
      .select()
      .from(schema.markets)
      .where(eq(schema.markets.status, 'resolved'));
    expect(rows.every((m) => m.reclaimTx === null)).toBe(true);
  });

  it('without an authority key nothing is reclaimed', async () => {
    await db.insert(schema.markets).values(resolvedRow(1));
    const r = make(feed(), null);
    await r.tick();
    expect(
      (await db.select().from(schema.markets).where(eq(schema.markets.pubkey, 'Old1')))[0]!
        .reclaimTx,
    ).toBeNull();
  });
});

describe('alert events (Feature 20)', () => {
  const withAlerts = (f: PriceFeed, c: ResolverChain | null = chain().c) => {
    const events: string[] = [];
    const r = new Resolver({
      db,
      chain: c,
      feed: f,
      cluster: 'mainnet-beta',
      nowMs: () => clock * 1000,
      onAlert: (e) => events.push(e.kind),
    });
    return { r, events };
  };

  it('touched once when the price touches, then ready when it settles YES', async () => {
    const f = feed();
    const { r, events } = withAlerts(f);
    await r.start();
    await f.push(upd('143.00'));
    await f.push(upd('142.00'));
    await r.tick();
    expect(events).toEqual(['touched']);
    clock = END + 5;
    await r.tick();
    expect(events).toEqual(['touched', 'ready']);
  });

  it('a touch written by dev-touch (outside the resolver) still alerts on the next refresh', async () => {
    const { r, events } = withAlerts(feed());
    await r.refresh();
    await db
      .update(schema.markets)
      .set({ status: 'touched' })
      .where(eq(schema.markets.pubkey, 'MktDown'));
    await r.refresh();
    await r.refresh();
    expect(events).toEqual(['touched']);
  });

  it('"ending soon" only for covers of 24 h or more, in their last hour', async () => {
    const long = T0 + 7 * 24 * 3600;
    await db.insert(schema.markets).values({
      pubkey: 'MktLong',
      marketId: 2n,
      asset: 'SOL',
      direction: 'down',
      strike: '120',
      endTs: new Date(long * 1000),
      seedUsdc: '500',
      status: 'live',
      createTx: 'c2',
      createdAt: new Date(T0 * 1000),
    });
    const f = feed();
    const { r, events } = withAlerts(f, null);
    await r.start();
    clock = long - 2 * 3600;
    await f.push(upd('150.00'));
    await r.tick();
    expect(events).toEqual([]); // 2 h left
    clock = long - 1800;
    await f.push(upd('150.00'));
    await r.tick();
    expect(events).toEqual(['endingSoon']); // the 1 h market (MktDown) never warns
  });
});
