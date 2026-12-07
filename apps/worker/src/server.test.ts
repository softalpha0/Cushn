import { PGlite } from '@electric-sql/pglite';
import { runMigrations, schema } from 'db';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { beforeEach, describe, expect, it } from 'vitest';
import { Keypair } from '@solana/web3.js';
import { nextExpiry, toBase } from 'core';
import { requestMessage } from './auth';
import { readEnv } from './env';
import { Keeper, applyClusterDefaults } from './keeper';
import { fakeChain, walletSign } from './test-helpers';
import { buildServer } from './server';

let pg: PGlite;
let db: ReturnType<typeof drizzle<typeof schema>>;

beforeEach(async () => {
  pg = new PGlite();
  await runMigrations(pg);
  db = drizzle(pg, { schema });
});

const server = (over: Partial<Parameters<typeof buildServer>[0]> = {}) =>
  buildServer({
    db,
    cluster: 'devnet',
    allowedOrigins: ['http://localhost:3000'],
    getSlot: async () => 123,
    ...over,
  });

describe('GET /health', () => {
  it('is ok when the database and RPC answer', async () => {
    const res = await server().inject({ method: 'GET', url: '/health' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({
      ok: true,
      cluster: 'devnet',
      db: 'ok',
      rpc: 'ok',
      lastSlot: 123,
      lastPythTs: null,
      keeper: null,
    });
  });
  it('returns 503 when the RPC is down', async () => {
    const res = await server({ getSlot: async () => Promise.reject(new Error('down')) }).inject({
      method: 'GET',
      url: '/health',
    });
    expect(res.statusCode).toBe(503);
    expect(res.json()).toMatchObject({ ok: false, rpc: 'down', db: 'ok', lastSlot: null });
  });
  it('returns 503 when the database is down', async () => {
    const app = server();
    await pg.close();
    const res = await app.inject({ method: 'GET', url: '/health' });
    expect(res.statusCode).toBe(503);
    expect(res.json()).toMatchObject({ ok: false, db: 'down' });
  });
});

describe('GET /config', () => {
  it('returns caps, lengths and the kill switch from the config row', async () => {
    const res = await server().inject({ method: 'GET', url: '/config' });
    expect(res.statusCode).toBe(200);
    expect(res.json()).toEqual({
      buyingPaused: false,
      caps: { short: 500, long: 200, walletMarket: 1000 },
      lengths: ['5m', '15m', '1h', '4h', '24h', '7d', '30d'],
      cluster: 'devnet',
      newMarkets: null,
      resolvingLate: false,
    });
  });
  it('reflects the kill switch (BR-16)', async () => {
    await db.update(schema.config).set({ buyingPaused: true }).where(eq(schema.config.id, 1));
    expect((await server().inject({ method: 'GET', url: '/config' })).json().buyingPaused).toBe(
      true,
    );
  });
});

describe('CORS', () => {
  it('allows the web app origin and nobody else', async () => {
    const app = server();
    const ok = await app.inject({
      method: 'GET',
      url: '/config',
      headers: { origin: 'http://localhost:3000' },
    });
    expect(ok.headers['access-control-allow-origin']).toBe('http://localhost:3000');
    const other = await app.inject({
      method: 'GET',
      url: '/config',
      headers: { origin: 'https://evil.example' },
    });
    expect(other.headers['access-control-allow-origin']).toBeUndefined();
    const pre = await app.inject({
      method: 'OPTIONS',
      url: '/config',
      headers: { origin: 'http://localhost:3000' },
    });
    expect(pre.statusCode).toBe(204);
  });
});

describe('readEnv', () => {
  it('requires DATABASE_URL and defaults to devnet', () => {
    expect(() => readEnv({})).toThrow(/DATABASE_URL/);
    expect(readEnv({ DATABASE_URL: 'postgres://x' })).toMatchObject({
      cluster: 'devnet',
      port: 4000,
      rpcUrl: 'https://api.devnet.solana.com',
    });
  });
  it('requires an explicit RPC on mainnet and parses allowed origins', () => {
    expect(() => readEnv({ DATABASE_URL: 'x', MARKETS_CLUSTER: 'mainnet-beta' })).toThrow(
      /RPC_URL/,
    );
    expect(
      readEnv({ DATABASE_URL: 'x', ALLOWED_ORIGINS: 'https://a.app, https://b.app' })
        .allowedOrigins,
    ).toEqual(['https://a.app', 'https://b.app']);
    expect(() => readEnv({ DATABASE_URL: 'x', MARKETS_CLUSTER: 'testnet' })).toThrow();
  });
});

describe('market routes (Feature 8)', () => {
  const NOW_MS = Date.UTC(2026, 11, 2, 14, 20, 0);
  let clock = NOW_MS;
  const setup = async () => {
    clock = NOW_MS;
    await applyClusterDefaults(db, 'devnet');
    const chain = fakeChain();
    const keeper = new Keeper({
      db,
      cluster: 'devnet',
      chain,
      getPrice: async () => toBase('150'),
      nowMs: () => clock,
      sleep: async () => undefined,
    });
    return { app: server({ keeper, nowMs: () => clock }), chain };
  };
  const body = (over: Record<string, unknown> = {}) => ({
    asset: 'SOL',
    direction: 'down',
    strike: '143.5',
    expiry: nextExpiry('1h', NOW_MS / 1000),
    ...over,
  });
  const signed = async (app: Awaited<ReturnType<typeof setup>>['app'], kp: Keypair) => {
    const wallet = kp.publicKey.toBase58();
    const n = await app.inject({ method: 'GET', url: `/auth/nonce?wallet=${wallet}` });
    const { nonce } = n.json() as { nonce: string };
    return { wallet, nonce, signature: walletSign(kp, requestMessage(nonce)) };
  };

  it('signed request creates the market; a second wallet gets the same one; GET /markets lists it', async () => {
    const { app, chain } = await setup();
    const a = await app.inject({
      method: 'POST',
      url: '/markets/request',
      payload: { ...body(), ...(await signed(app, Keypair.generate())) },
    });
    expect(a.statusCode).toBe(200);
    expect(a.json()).toMatchObject({ status: 'ready', created: true });
    const b = await app.inject({
      method: 'POST',
      url: '/markets/request',
      payload: { ...body(), ...(await signed(app, Keypair.generate())) },
    });
    expect(b.json()).toMatchObject({ status: 'ready', created: false, pubkey: a.json().pubkey });
    expect(chain.created).toHaveLength(1);
    const cfg = await app.inject({ method: 'GET', url: '/config' });
    expect(cfg.json().newMarkets).toEqual({ today: 1, limit: 5 });
    const list = await app.inject({ method: 'GET', url: '/markets?asset=SOL&direction=down' });
    expect(list.json()).toEqual([
      expect.objectContaining({ pubkey: a.json().pubkey, strike: '143.5' }),
    ]);
  });

  it('401 for a bad signature or a reused code', async () => {
    const { app } = await setup();
    const kp = Keypair.generate();
    const s = await signed(app, kp);
    const forged = await app.inject({
      method: 'POST',
      url: '/markets/request',
      payload: {
        ...body(),
        ...s,
        signature: walletSign(Keypair.generate(), requestMessage(s.nonce)),
      },
    });
    expect(forged.statusCode).toBe(401);
    expect(forged.json().error.code).toBe('BAD_SIGNATURE');
    // The real signature works once…
    const real = await app.inject({
      method: 'POST',
      url: '/markets/request',
      payload: { ...body(), ...s },
    });
    expect(real.statusCode).toBe(200);
    // …and replaying it is refused (the code is single-use).
    clock += 31_000;
    const replay = await app.inject({
      method: 'POST',
      url: '/markets/request',
      payload: { ...body(), ...s },
    });
    expect(replay.statusCode).toBe(401);
  });

  it('400 with the reason for an invalid strike; 429 for a second request within 30 s (E-12)', async () => {
    const { app } = await setup();
    const kp = Keypair.generate();
    const bad = await app.inject({
      method: 'POST',
      url: '/markets/request',
      payload: { ...body({ strike: '149.5' }), ...(await signed(app, kp)) },
    });
    expect(bad.statusCode).toBe(400);
    expect(bad.json().error).toMatchObject({ code: 'STRIKE_TOO_CLOSE', price: '150' });
    const again = await app.inject({
      method: 'POST',
      url: '/markets/request',
      payload: { ...body(), ...(await signed(app, kp)) },
    });
    expect(again.statusCode).toBe(429);
    expect(again.json().error).toMatchObject({ code: 'RATE_LIMITED', retryAfter: 30 });
    clock += 30_000;
    const later = await app.inject({
      method: 'POST',
      url: '/markets/request',
      payload: { ...body({ expiry: nextExpiry('1h', clock / 1000) }), ...(await signed(app, kp)) },
    });
    expect(later.statusCode).toBe(200);
  });

  it('423 when buying is paused; 503 without a keeper; 400 for bad params', async () => {
    const { app } = await setup();
    await db.update(schema.config).set({ buyingPaused: true }).where(eq(schema.config.id, 1));
    const paused = await app.inject({
      method: 'POST',
      url: '/markets/request',
      payload: { ...body(), ...(await signed(app, Keypair.generate())) },
    });
    expect(paused.statusCode).toBe(423);
    const none = server();
    expect((await none.inject({ method: 'GET', url: '/markets' })).statusCode).toBe(503);
    expect((await app.inject({ method: 'GET', url: '/markets?asset=DOGE' })).statusCode).toBe(400);
    expect((await app.inject({ method: 'GET', url: '/auth/nonce?wallet=nope' })).statusCode).toBe(
      400,
    );
  });
});

describe('readEnv: authority key', () => {
  it('is null when unset, and refused on mainnet without ALLOW_MAINNET_KEEPER=yes', () => {
    const base = { DATABASE_URL: 'postgres://x', RPC_URL: 'https://rpc' };
    expect(readEnv(base).authorityKeypair).toBeNull();
    expect(readEnv({ ...base, AUTHORITY_KEYPAIR: '[1,2]' }).authorityKeypair).toBe('[1,2]');
    expect(
      readEnv({ ...base, MARKETS_CLUSTER: 'mainnet-beta', AUTHORITY_KEYPAIR: '[1,2]' })
        .authorityKeypair,
    ).toBeNull();
    expect(
      readEnv({
        ...base,
        MARKETS_CLUSTER: 'mainnet-beta',
        AUTHORITY_KEYPAIR: '[1,2]',
        ALLOW_MAINNET_KEEPER: 'yes',
      }).authorityKeypair,
    ).toBe('[1,2]');
  });
});

describe('kill switch (Feature 15, AC-17)', () => {
  it('admin pause/resume flips /config and the keeper refuses while paused', async () => {
    const { setBuyingPaused, readBuyingPaused } = await import('./admin');
    await applyClusterDefaults(db, 'devnet');
    const keeper = new Keeper({
      db,
      cluster: 'devnet',
      chain: fakeChain(),
      getPrice: async () => toBase('150'),
      sleep: async () => undefined,
    });
    const app = server({ keeper });
    await setBuyingPaused(db, true);
    expect((await readBuyingPaused(db)).paused).toBe(true);
    expect((await app.inject({ method: 'GET', url: '/config' })).json().buyingPaused).toBe(true);
    const kp = Keypair.generate();
    const wallet = kp.publicKey.toBase58();
    const { nonce } = (
      await app.inject({ method: 'GET', url: `/auth/nonce?wallet=${wallet}` })
    ).json();
    const res = await app.inject({
      method: 'POST',
      url: '/markets/request',
      payload: {
        asset: 'SOL',
        direction: 'down',
        strike: '140',
        expiry: nextExpiry('1h', Math.floor(Date.now() / 1000)),
        wallet,
        nonce,
        signature: walletSign(kp, requestMessage(nonce)),
      },
    });
    expect(res.statusCode).toBe(423);
    await setBuyingPaused(db, false);
    expect((await app.inject({ method: 'GET', url: '/config' })).json().buyingPaused).toBe(false);
  });
});

describe('GET /exposure (Feature 26)', () => {
  const market = (n: number, asset: 'SOL' | 'ETH', direction: 'down' | 'up', outcome?: 'yes') => ({
    pubkey: `Mkt${String(n).repeat(40)}`.slice(0, 44),
    marketId: BigInt(n),
    asset,
    direction,
    strike: String(60 + n),
    endTs: new Date(Date.UTC(2026, 11, 9, 12, 0)),
    seedUsdc: '500',
    status: outcome ? ('resolved' as const) : ('live' as const),
    outcome: outcome ?? null,
    createTx: `create${n}`,
  });
  const cover = (n: number, marketId: number, tokens: string, isInternal = false) => ({
    wallet: 'Wallet1111111111111111111111111111111111111',
    marketId,
    tokens,
    costUsdc: '1',
    feeUsdc: '0.02',
    buyTx: `buy${n}`,
    isInternal,
  });

  it('sums open cover per asset and direction, skips settled and internal, and gives room', async () => {
    const [a, b, c] = await db
      .insert(schema.markets)
      .values([market(1, 'SOL', 'down'), market(2, 'ETH', 'up'), market(3, 'SOL', 'down', 'yes')])
      .returning({ id: schema.markets.id });
    await db.insert(schema.covers).values([
      cover(1, a!.id, '1500'),
      cover(2, a!.id, '300', true), // Cushn's own wallet: not counted
      cover(3, b!.id, '250'),
      cover(4, c!.id, '900'), // settled market: no longer open
    ]);
    const res = await server().inject({
      method: 'GET',
      url: '/exposure?asset=SOL&direction=down',
    });
    expect(res.statusCode).toBe(200);
    const body = res.json();
    expect(body.capSide).toBe(2000);
    expect(body.capTotal).toBe(5000);
    expect(body.totalRaw).toBe('1750000000');
    expect(body.sides).toEqual(
      expect.arrayContaining([
        { asset: 'SOL', direction: 'down', openRaw: '1500000000' },
        { asset: 'ETH', direction: 'up', openRaw: '250000000' },
      ]),
    );
    // SOL down: 2,000 side limit − 1,500 open = 500 left (total room 3,250 is larger).
    expect(body.roomTokens).toBe(500);
  });

  it('the total limit can be the tighter one, and room never goes below 0', async () => {
    await db.update(schema.config).set({ capOpenTotal: 1600 }).where(eq(schema.config.id, 1));
    const [a] = await db
      .insert(schema.markets)
      .values([market(1, 'SOL', 'down')])
      .returning({ id: schema.markets.id });
    await db.insert(schema.covers).values([cover(1, a!.id, '1700')]);
    const up = (
      await server().inject({ method: 'GET', url: '/exposure?asset=SOL&direction=up' })
    ).json();
    expect(up.roomTokens).toBe(0);
  });

  it('lists open cover per untouched market for the hedge plan (Feature 28)', async () => {
    const touched = { ...market(2, 'SOL', 'down'), status: 'touched' as const };
    const [a, b] = await db
      .insert(schema.markets)
      .values([market(1, 'SOL', 'down'), touched])
      .returning({ id: schema.markets.id });
    await db
      .insert(schema.covers)
      .values([
        cover(1, a!.id, '100'),
        cover(2, a!.id, '20'),
        cover(3, a!.id, '50', true),
        cover(4, b!.id, '80'),
      ]);
    const body = (await server().inject({ method: 'GET', url: '/exposure' })).json();
    // Touched market: already owed, not hedged. Internal cover: not counted.
    expect(body.markets).toEqual([
      { asset: 'SOL', direction: 'down', strikeRaw: '61000000', openRaw: '120000000' },
    ]);
  });
});

describe('GET /lp-markets (Feature 27)', () => {
  it('lists open markets and ones ended in the last 14 days, newest first', async () => {
    const base = {
      asset: 'SOL' as const,
      direction: 'down' as const,
      seedUsdc: '500',
    };
    const NOW = Date.UTC(2026, 11, 7, 12, 0);
    await db.insert(schema.markets).values([
      {
        ...base,
        pubkey: 'Open1111111111111111111111111111111111111111',
        marketId: 1n,
        strike: '61',
        endTs: new Date(NOW + 3_600_000),
        status: 'live',
        createTx: 'c1',
      },
      {
        ...base,
        pubkey: 'Recent11111111111111111111111111111111111111',
        marketId: 2n,
        strike: '62',
        endTs: new Date(NOW - 86_400_000),
        status: 'resolved',
        outcome: 'no',
        createTx: 'c2',
      },
      {
        ...base,
        pubkey: 'Old111111111111111111111111111111111111111111',
        marketId: 3n,
        strike: '63',
        endTs: new Date(NOW - 20 * 86_400_000),
        status: 'resolved',
        outcome: 'yes',
        createTx: 'c3',
      },
    ]);
    const res = await server({ nowMs: () => NOW }).inject({ method: 'GET', url: '/lp-markets' });
    expect(res.statusCode).toBe(200);
    expect(res.json().map((m: { pubkey: string }) => m.pubkey)).toEqual([
      'Open1111111111111111111111111111111111111111',
      'Recent11111111111111111111111111111111111111',
    ]);
    expect(res.json()[1]).toMatchObject({ strike: '62', outcome: 'no', status: 'resolved' });
  });
});
