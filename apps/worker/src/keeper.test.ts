import { PGlite } from '@electric-sql/pglite';
import { nextExpiry, toBase } from 'core';
import { runMigrations, schema } from 'db';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  Keeper,
  KeeperError,
  applyClusterDefaults,
  formatStrike,
  isOfferedExpiry,
  marketName,
  type MarketRequest,
} from './keeper';
import { fakeChain } from './test-helpers';

// 2026-12-02 14:20:00 UTC (BR-05 example time)
const NOW_MS = Date.UTC(2026, 11, 2, 14, 20, 0);
const NOW = NOW_MS / 1000;
const SOL_PRICE = toBase('150');

let db: ReturnType<typeof drizzle<typeof schema>>;
beforeEach(async () => {
  const pg = new PGlite();
  await runMigrations(pg);
  db = drizzle(pg, { schema });
  await applyClusterDefaults(db, 'devnet');
});

const keeper = (chain = fakeChain(), over: Partial<ConstructorParameters<typeof Keeper>[0]> = {}) =>
  new Keeper({
    db,
    cluster: 'devnet',
    chain,
    getPrice: async () => SOL_PRICE,
    nowMs: () => NOW_MS,
    sleep: async () => undefined,
    ...over,
  });

const req = (over: Partial<MarketRequest> = {}): MarketRequest => ({
  asset: 'SOL',
  direction: 'down',
  strike: toBase('143.5'),
  endTs: nextExpiry('1h', NOW), // 16:00 UTC
  ...over,
});

const code = async (p: Promise<unknown>) => {
  try {
    await p;
    return 'no error';
  } catch (e) {
    return e instanceof KeeperError ? e.code : String(e);
  }
};

describe('get-or-create (AC-06)', () => {
  it('creates and seeds a market, then returns the same one without creating again', async () => {
    const chain = fakeChain();
    const k = keeper(chain);
    const first = await k.request(req());
    expect(first).toMatchObject({ status: 'ready', created: true });
    expect(chain.created).toHaveLength(1);
    expect(chain.created[0]).toMatchObject({
      endTs: Date.UTC(2026, 11, 2, 16) / 1000, // exact scheduled end
      seedRaw: 500_000_000n, // devnet seed $500 (decision Dec 2)
      name: 'Cushn SOL down 143.5 2026-12-02 16:00Z',
    });
    const second = await k.request(req());
    expect(second).toMatchObject({ status: 'ready', created: false, pubkey: first.pubkey });
    expect(chain.created).toHaveLength(1);
    const rows = await db.select().from(schema.markets);
    expect(rows).toHaveLength(1);
    expect(rows[0]).toMatchObject({ status: 'live', createTx: 'sig_1', seedUsdc: '500.000000' });
  });

  it('two requests at the same time create one market', async () => {
    const chain = fakeChain();
    const k = keeper(chain);
    const [a, b] = await Promise.all([k.request(req()), k.request(req())]);
    expect(chain.created).toHaveLength(1);
    expect(a.pubkey).toBe(b.pubkey);
  });

  it('a restart that lost the DB row adopts the on-chain market instead of creating another', async () => {
    const chain = fakeChain();
    const { pubkey } = chain.addressFor('SOL|down|143500000|' + nextExpiry('1h', NOW));
    chain.accounts.add(pubkey); // created on-chain before the crash
    const r = await keeper(chain).request(req());
    expect(r).toMatchObject({ status: 'ready', created: false, pubkey });
    expect(chain.created).toHaveLength(0);
    const [row] = await db.select().from(schema.markets);
    expect(row?.createTx).toBe('sig_recovered');
  });

  it('starting price follows the touch-probability formula (option A)', async () => {
    const chain = fakeChain();
    await keeper(chain).request(req({ endTs: nextExpiry('24h', NOW), strike: toBase('140') }));
    const bps = chain.created[0]!.initialPriceBps;
    expect(bps).toBeGreaterThan(100);
    expect(bps).toBeLessThan(9900);
    await keeper(chain).request(req({ strike: toBase('140') })); // 1h, 6.7% away → floor
    expect(chain.created[1]!.initialPriceBps).toBe(100);
  });
});

describe('validation (V-12)', () => {
  it('rejects off-grid strikes, too-close strikes and unscheduled end times', async () => {
    const k = keeper();
    expect(await code(k.request(req({ strike: toBase('143.3') })))).toBe('OFF_GRID');
    expect(await code(k.request(req({ strike: toBase('149.5') })))).toBe('STRIKE_TOO_CLOSE'); // 0.33%
    expect(await code(k.request(req({ direction: 'up', strike: toBase('140') })))).toBe(
      'STRIKE_TOO_CLOSE',
    );
    expect(await code(k.request(req({ endTs: nextExpiry('1h', NOW) + 60 })))).toBe('BAD_EXPIRY');
    expect(await code(k.request(req({ endTs: NOW + 120 })))).toBe('BAD_EXPIRY');
  });
  it('accepts every offered length, and an end time picked up to 60 s earlier', () => {
    for (const len of ['5m', '15m', '1h', '4h', '24h', '7d', '30d'] as const)
      expect(isOfferedExpiry(nextExpiry(len, NOW), NOW)).toBe(true);
    // Picked at 14:59:50 (→ 16:00), checked at 15:00:20 (now the next 1h end is 17:00): still accepted.
    const at = Date.UTC(2026, 11, 2, 15, 0, 20) / 1000;
    expect(isOfferedExpiry(nextExpiry('1h', at - 30), at)).toBe(true);
    // A 5m end chosen 50 s ago now has < 330 s left: refused (pm-AMM minimum + buffer).
    expect(isOfferedExpiry(nextExpiry('5m', NOW - 50), NOW)).toBe(false);
    expect(isOfferedExpiry(nextExpiry('1h', NOW) + 3600 * 5, NOW)).toBe(false);
  });
  it('refuses when buying is paused (423) or the price is unavailable', async () => {
    await db.update(schema.config).set({ buyingPaused: true }).where(eq(schema.config.id, 1));
    expect(await code(keeper().request(req()))).toBe('BUYING_PAUSED');
    await db.update(schema.config).set({ buyingPaused: false }).where(eq(schema.config.id, 1));
    const k = keeper(fakeChain(), { getPrice: async () => Promise.reject(new Error('down')) });
    expect(await code(k.request(req()))).toBe('PRICE_UNAVAILABLE');
  });
});

describe('limits', () => {
  it('daily cap (BR-06): the 6th new market of the day is refused, existing ones still served (AC-15)', async () => {
    const chain = fakeChain();
    const k = keeper(chain);
    for (const s of ['143.5', '143', '142.5', '142', '141.5'])
      await k.request(req({ strike: toBase(s) }));
    expect(chain.created).toHaveLength(5);
    expect(await code(k.request(req({ strike: toBase('141') })))).toBe('DAILY_CAP');
    expect(await k.request(req())).toMatchObject({ status: 'ready', created: false });
  });
  it('low balance: refuses new markets and reports it', async () => {
    const chain = fakeChain({ balances: async () => ({ lamports: 2e9, usdcRaw: 499_000_000n }) });
    const k = keeper(chain);
    expect(await code(k.request(req()))).toBe('LOW_BALANCE');
    expect(k.status()).toMatchObject({ enabled: true, lowBalance: true, usdc: 499 });
    expect(chain.created).toHaveLength(0);
  });
  it('retries a failed create 3 times, then gives up with CREATE_FAILED', async () => {
    let tries = 0;
    const chain = fakeChain({
      create: async () => {
        tries++;
        throw new Error('blockhash expired');
      },
    });
    expect(await code(keeper(chain).request(req()))).toBe('CREATE_FAILED');
    expect(tries).toBe(4);
  });
  it('a retry finds the market if an earlier try actually landed', async () => {
    const chain = fakeChain();
    let tries = 0;
    chain.create = async (p) => {
      tries++;
      chain.accounts.add(`mkt_${p.marketId.toString(36)}`);
      throw new Error('timeout'); // landed but we never heard back
    };
    expect(await keeper(chain).request(req())).toMatchObject({ status: 'ready' });
    expect(tries).toBe(1);
  });
  it('without an authority key the keeper is disabled (503)', async () => {
    expect(await code(keeper(fakeChain(), { chain: null }).request(req()))).toBe('KEEPER_DISABLED');
  });
  it('answers "creating" if creation is slow, and finishes in the background', async () => {
    let release!: () => void;
    const chain = fakeChain();
    const slowCreate = chain.create;
    chain.create = async (p) => {
      await new Promise<void>((r) => (release = r));
      return slowCreate(p);
    };
    const k = keeper(chain);
    const r = await k.request(req(), 10);
    expect(r.status).toBe('creating');
    release();
    await new Promise((r) => setTimeout(r, 20));
    expect(await k.listLive()).toHaveLength(1);
  });
});

describe('helpers and defaults', () => {
  it('formats strikes and names', () => {
    expect(formatStrike(toBase('143.5'))).toBe('143.5');
    expect(formatStrike(toBase('50000'))).toBe('50000');
    expect(
      Buffer.byteLength(marketName(req({ asset: 'BTC', strike: toBase('123450') }))),
    ).toBeLessThanOrEqual(64);
  });
  it('devnet defaults are applied once and never overwrite a later change', async () => {
    const [row] = await db.select().from(schema.config);
    expect(row).toMatchObject({
      seedUsdc: '500.000000',
      maxNewMarketsPerDay: 5,
      defaultsFor: 'devnet',
    });
    await db.update(schema.config).set({ seedUsdc: '200' });
    expect(await applyClusterDefaults(db, 'devnet')).toBe(false);
    const [after] = await db.select().from(schema.config);
    expect(after?.seedUsdc).toBe('200.000000');
  });
  it('lists live markets, filtered', async () => {
    const k = keeper();
    await k.request(req());
    expect(await k.listLive({ asset: 'SOL', direction: 'down' })).toEqual([
      expect.objectContaining({ asset: 'SOL', direction: 'down', strike: '143.5', status: 'live' }),
    ]);
    expect(await k.listLive({ direction: 'up' })).toEqual([]);
  });
});
