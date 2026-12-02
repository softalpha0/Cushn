import { PGlite } from '@electric-sql/pglite';
import { eq, sql } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { beforeEach, describe, expect, it } from 'vitest';
import { runMigrations } from './migrate';
import * as schema from './schema';

let pg: PGlite;
let db: ReturnType<typeof drizzle<typeof schema>>;

beforeEach(async () => {
  pg = new PGlite(); // real Postgres, in memory
  await runMigrations(pg);
  db = drizzle(pg, { schema });
});

const market = (over: Partial<typeof schema.markets.$inferInsert> = {}) => ({
  pubkey: 'Mkt1',
  marketId: 1n,
  asset: 'SOL' as const,
  direction: 'down' as const,
  strike: '143.500000',
  endTs: new Date('2026-12-03T16:00:00Z'),
  seedUsdc: '20',
  createTx: 'tx1',
  ...over,
});

describe('migrations', () => {
  it('create every table from TDD §11.3 and apply only once', async () => {
    const tables = (
      await pg.query<{ table_name: string }>(
        "select table_name from information_schema.tables where table_schema = 'public' order by 1",
      )
    ).rows.map((r) => r.table_name);
    expect(tables).toEqual(
      expect.arrayContaining([
        '_migrations',
        'alert_links',
        'config',
        'covers',
        'markets',
        'stats',
        'touch_proofs',
      ]),
    );
    expect(await runMigrations(pg)).toEqual([]); // second run: nothing to do
  });

  it('seed the single config row with TDD defaults', async () => {
    const [row] = await db.select().from(schema.config);
    expect(row).toMatchObject({
      id: 1,
      buyingPaused: false,
      capShort: 500,
      capLong: 200,
      capWalletMkt: 1000,
      maxNewMarketsPerDay: 10,
    });
    await expect(pg.query('insert into config (id) values (2)')).rejects.toThrow(); // only one row allowed
  });
});

describe('constraints', () => {
  it('never allow the same (asset, direction, strike, end) twice (D-1)', async () => {
    await db.insert(schema.markets).values(market());
    await expect(
      db.insert(schema.markets).values(market({ pubkey: 'Mkt2', createTx: 'tx2' })),
    ).rejects.toThrow();
  });

  it('reject unknown assets and statuses', async () => {
    await expect(
      db.insert(schema.markets).values(market({ asset: 'DOGE' as never })),
    ).rejects.toThrow();
    await expect(
      pg.query(
        "insert into markets (pubkey, market_id, asset, direction, strike, end_ts, seed_usdc, create_tx, status) values ('x', 1, 'SOL', 'down', 1, now(), 1, 'tx9', 'weird')",
      ),
    ).rejects.toThrow();
  });

  it('ignore duplicate buys by signature (indexer is duplicate-safe)', async () => {
    const [m] = await db.insert(schema.markets).values(market()).returning();
    const cover = {
      wallet: 'W1',
      marketId: m!.id,
      tokens: '100',
      costUsdc: '8',
      feeUsdc: '0.16',
      buyTx: 'buy1',
    };
    await db.insert(schema.covers).values(cover);
    await db.insert(schema.covers).values(cover).onConflictDoNothing();
    expect((await db.select().from(schema.covers)).length).toBe(1);
  });
});

describe('stats view (D-6)', () => {
  it('counts real traders only and excludes Cushn wallets', async () => {
    const [m] = await db.insert(schema.markets).values(market()).returning();
    await db.insert(schema.covers).values([
      {
        wallet: 'Alice',
        marketId: m!.id,
        tokens: '100',
        costUsdc: '8',
        feeUsdc: '0.16',
        buyTx: 'b1',
        status: 'won',
      },
      {
        wallet: 'Alice',
        marketId: m!.id,
        tokens: '50',
        costUsdc: '4',
        feeUsdc: '0.08',
        buyTx: 'b2',
      },
      {
        wallet: 'Bob',
        marketId: m!.id,
        tokens: '20',
        costUsdc: '2',
        feeUsdc: '0.04',
        buyTx: 'b3',
        status: 'redeemed',
      },
      {
        wallet: 'CushnKeeper',
        marketId: m!.id,
        tokens: '999',
        costUsdc: '99',
        feeUsdc: '1',
        buyTx: 'b4',
        isInternal: true,
      },
    ]);
    const [s] = await db.select().from(schema.stats);
    expect(s).toMatchObject({ users: 2, covers: 3 });
    expect(Number(s!.volumeUsdc)).toBe(14);
    expect(Number(s!.feesUsdc)).toBeCloseTo(0.28);
    // Migration 0004: "paid out" = real traders' tokens in markets that resolved YES.
    expect(Number(s!.payoutsUsdc)).toBe(0);
    await db.update(schema.markets).set({ status: 'resolved', outcome: 'yes' });
    const [after] = await db.select().from(schema.stats);
    expect(Number(after!.payoutsUsdc)).toBe(170); // 100 + 50 + 20, Cushn's 999 excluded
  });
});

describe('drizzle mirror matches the SQL', () => {
  it('reads and updates config through typed queries', async () => {
    await db.update(schema.config).set({ buyingPaused: true }).where(eq(schema.config.id, 1));
    const r = await db.execute(sql`select buying_paused from config where id = 1`);
    expect((r.rows[0] as { buying_paused: boolean }).buying_paused).toBe(true);
  });
});
