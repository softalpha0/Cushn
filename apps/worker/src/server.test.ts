import { PGlite } from '@electric-sql/pglite';
import { runMigrations, schema } from 'db';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { beforeEach, describe, expect, it } from 'vitest';
import { readEnv } from './env';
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
