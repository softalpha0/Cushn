import { PGlite } from '@electric-sql/pglite';
import { runMigrations, schema } from 'db';
import { drizzle } from 'drizzle-orm/pglite';
import { beforeEach, describe, expect, it } from 'vitest';
import { parseLimitArgs, readLimits, setLimits } from './admin';
import { buildEvidence } from './evidence';
import { formatChecks, runPreflight, type PreflightDeps } from './preflight';

let db: ReturnType<typeof drizzle<typeof schema>>;
beforeEach(async () => {
  const pg = new PGlite();
  await runMigrations(pg);
  db = drizzle(pg, { schema });
});

describe('admin limits (Feature 19: mainnet seed and caps are settings)', () => {
  it('parses name=value pairs into config fields', () => {
    expect(parseLimitArgs(['seed=100', 'cap-short=25', 'markets-per-day=10'])).toEqual({
      seedUsdc: '100',
      capShort: 25,
      maxNewMarketsPerDay: 10,
    });
  });
  it('refuses unknown names, zero, negatives and junk', () => {
    expect(() => parseLimitArgs(['seeds=100'])).toThrow(/Unknown limit/);
    expect(() => parseLimitArgs(['seed=0'])).toThrow(/positive/);
    expect(() => parseLimitArgs(['seed=-5'])).toThrow(/positive/);
    expect(() => parseLimitArgs(['cap-short=2.5'])).toThrow(/whole number/);
    expect(() => parseLimitArgs(['cap-short'])).toThrow(/Unknown limit/);
  });
  it('changes only the named limits', async () => {
    const before = await readLimits(db);
    await setLimits(db, { seedUsdc: '100', capShort: 25 });
    const after = await readLimits(db);
    expect(after.seedUsdc).toBe('100');
    expect(after.capShort).toBe(25);
    expect(after.capLong).toBe(before.capLong);
    expect(after.maxNewMarketsPerDay).toBe(before.maxNewMarketsPerDay);
  });
});

describe('evidence export', () => {
  it('lists every market and cover with explorer links; totals exclude internal wallets', async () => {
    const [m] = await db
      .insert(schema.markets)
      .values({
        pubkey: 'Mkt1',
        marketId: 1n,
        asset: 'SOL',
        direction: 'down',
        strike: '57',
        endTs: new Date('2026-12-03T12:00:00Z'),
        seedUsdc: '500',
        status: 'resolved',
        outcome: 'yes',
        createTx: 'CreateSig1111',
        resolveTx: 'ResolveSig2222',
        reclaimTx: 'ReclaimSig6666',
        reclaimedUsdc: '221.959661',
      })
      .returning();
    await db.insert(schema.covers).values([
      {
        wallet: 'Trader1',
        marketId: m!.id,
        tokens: '100',
        costUsdc: '2',
        feeUsdc: '0.04',
        buyTx: 'BuySig3333',
        redeemTx: 'RedeemSig4444',
        status: 'redeemed',
      },
      {
        wallet: 'Cushn1',
        marketId: m!.id,
        tokens: '50',
        costUsdc: '1',
        feeUsdc: '0.02',
        buyTx: 'BuySig5555',
        isInternal: true,
      },
    ]);
    await db.insert(schema.touchProofs).values({
      marketId: m!.id,
      pythFeedId: 'manual-devnet-test',
      price: '57',
      conf: '0',
      publishTime: new Date('2026-12-03T11:30:00Z'),
      rawUpdate: Buffer.from(''),
    });
    const f = await buildEvidence(db, 'devnet', new Date('2026-12-03T13:00:00Z'));
    expect(f['markets.csv']).toContain(
      'https://explorer.solana.com/tx/CreateSig1111?cluster=devnet',
    );
    expect(f['markets.csv']).toContain('SOL below $57.00');
    expect(f['covers.csv'].trim().split('\n')).toHaveLength(3); // header + both covers
    expect(f['covers.csv']).toContain(
      'https://explorer.solana.com/tx/RedeemSig4444?cluster=devnet',
    );
    const stats = JSON.parse(f['stats.json']);
    expect(stats).toMatchObject({ cluster: 'devnet', users: 1, covers: 1 });
    expect(f['summary.md']).toContain('Cushn evidence · devnet · 2026-12-03');
    expect(f['summary.md']).toContain('(Cushn)');
    expect(f['summary.md']).toContain('test money only');
    // dev-touch settlements are labelled, never passed off as real touches
    expect(f['summary.md']).toContain('yes (manual devnet test)');
    expect(f['markets.csv']).toContain(',manual devnet test,');
    expect(f['markets.csv']).toContain(
      'https://explorer.solana.com/tx/ReclaimSig6666?cluster=devnet',
    );
    expect(f['summary.md']).toContain('$500.00 seeded into 1 markets; $221.96 claimed back');
  });
  it('uses mainnet explorer links without a cluster suffix', async () => {
    await db.insert(schema.markets).values({
      pubkey: 'Mkt2',
      marketId: 2n,
      asset: 'SOL',
      direction: 'up',
      strike: '70',
      endTs: new Date(),
      seedUsdc: '100',
      createTx: 'MainSig',
    });
    const f = await buildEvidence(db, 'mainnet-beta');
    expect(f['markets.csv']).toContain('https://explorer.solana.com/tx/MainSig,');
    expect(f['summary.md']).not.toContain('test money only');
  });
});

describe('preflight (read-only readiness check)', () => {
  const ok: PreflightDeps = {
    cluster: 'mainnet-beta',
    allowMainnetKeeper: 'yes',
    authoritySet: true,
    rpcSlot: async () => 1,
    rpcHistory: async () => 1,
    pythSlot: async () => 1,
    limits: async () => ({
      seedUsdc: '100',
      maxNewMarketsPerDay: 10,
      capShort: 25,
      capLong: 25,
      capWalletMkt: 50,
      maxOpenLongExpiry: 2,
      capOpenSide: 2000,
      capOpenTotal: 5000,
      defaultsFor: 'mainnet-beta',
    }),
    paused: async () => false,
    balances: async () => ({ address: 'Keeper1', lamports: 300_000_000, usdcRaw: 250_000_000n }),
  };
  const level = (checks: Awaited<ReturnType<typeof runPreflight>>, name: string) =>
    checks.find((c) => c.name === name)?.level;

  it('is READY when everything answers and the wallet can seed a market', async () => {
    const checks = await runPreflight(ok);
    expect(checks.every((c) => c.level === 'OK')).toBe(true);
    expect(formatChecks(checks)).toMatch(/READY$/);
    expect(checks.find((c) => c.name === 'keeper USDC')?.detail).toContain(
      'enough to seed 2 markets at $100',
    );
  });
  it('fails an RPC without transaction history (bug 9)', async () => {
    const checks = await runPreflight({
      ...ok,
      rpcHistory: async () => {
        throw new Error('Transaction history is not available from this node');
      },
    });
    expect(level(checks, 'transaction history')).toBe('FAIL');
    expect(formatChecks(checks)).toMatch(/NOT READY: 1 to fix/);
  });
  it("fails mainnet when the keeper is not switched on or can't seed one market", async () => {
    const checks = await runPreflight({
      ...ok,
      allowMainnetKeeper: undefined,
      balances: async () => ({ address: 'Keeper1', lamports: 10_000_000, usdcRaw: 50_000_000n }),
    });
    expect(level(checks, 'keeper')).toBe('FAIL');
    expect(level(checks, 'keeper SOL')).toBe('FAIL');
    expect(level(checks, 'keeper USDC')).toBe('FAIL');
  });
  it('fails a mainnet worker pointed at the devnet database', async () => {
    const checks = await runPreflight({
      ...ok,
      limits: async () => ({ ...(await ok.limits()), defaultsFor: 'devnet' }),
    });
    expect(level(checks, 'database cluster')).toBe('FAIL');
  });
});
