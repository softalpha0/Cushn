import { COVER_LENGTHS } from 'core';
import { schema } from 'db';
import { eq, sql } from 'drizzle-orm';
import Fastify, { type FastifyInstance } from 'fastify';

/** Minimal surface the server needs from a Drizzle database (pg in production, PGlite in tests). */
export interface WorkerDb {
  execute: (q: ReturnType<typeof sql>) => Promise<unknown>;
  select: (...args: never[]) => unknown;
}

export interface ServerDeps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- drizzle instances differ by driver
  db: any;
  cluster: 'devnet' | 'mainnet-beta';
  allowedOrigins: string[];
  /** Latest slot from the markets RPC (throws if the RPC is down). */
  getSlot: () => Promise<number>;
  /** Last qualifying Pyth publish time (resolver, Feature 12); null until then. */
  lastPythTs?: () => number | null;
  logger?: boolean;
}

const TIMEOUT_MS = 3_000;
const timeout = <T>(p: Promise<T>) =>
  Promise.race([
    p,
    new Promise<T>((_, r) => setTimeout(() => r(new Error('timeout')), TIMEOUT_MS)),
  ]);

/** JSON-RPC getSlot without pulling in web3.js. */
export function rpcGetSlot(rpcUrl: string) {
  return async () => {
    const res = await fetch(rpcUrl, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({
        jsonrpc: '2.0',
        id: 1,
        method: 'getSlot',
        params: [{ commitment: 'confirmed' }],
      }),
    });
    const body = (await res.json()) as { result?: number };
    if (typeof body.result !== 'number') throw new Error('bad getSlot response');
    return body.result;
  };
}

/** API routes for TDD §12 (GET /health, GET /config). More routes arrive with later features. */
export function buildServer(deps: ServerDeps): FastifyInstance {
  const app = Fastify({
    logger: deps.logger
      ? { level: 'info', redact: ['req.headers.authorization', 'req.headers.cookie'] }
      : false,
  });

  // CORS: only the web app's origins may call the API from a browser.
  app.addHook('onRequest', async (req, reply) => {
    const origin = req.headers.origin;
    if (origin && deps.allowedOrigins.includes(origin)) {
      reply.header('access-control-allow-origin', origin);
      reply.header('vary', 'origin');
      reply.header('access-control-allow-methods', 'GET, POST, OPTIONS');
      reply.header('access-control-allow-headers', 'content-type');
    }
    if (req.method === 'OPTIONS') return reply.code(204).send();
  });

  app.get('/health', async (_req, reply) => {
    const [dbCheck, slotCheck] = await Promise.allSettled([
      timeout(deps.db.execute(sql`select 1`)),
      timeout(deps.getSlot()),
    ]);
    const ok = dbCheck.status === 'fulfilled' && slotCheck.status === 'fulfilled';
    return reply.code(ok ? 200 : 503).send({
      ok,
      cluster: deps.cluster,
      db: dbCheck.status === 'fulfilled' ? 'ok' : 'down',
      rpc: slotCheck.status === 'fulfilled' ? 'ok' : 'down',
      lastSlot: slotCheck.status === 'fulfilled' ? slotCheck.value : null,
      lastPythTs: deps.lastPythTs?.() ?? null,
    });
  });

  app.get('/config', async (_req, reply) => {
    const [row] = await deps.db.select().from(schema.config).where(eq(schema.config.id, 1));
    if (!row)
      return reply.code(503).send({ error: { code: 'NO_CONFIG', message: 'Config row missing' } });
    return reply.header('cache-control', 'public, max-age=10').send({
      buyingPaused: row.buyingPaused,
      caps: { short: row.capShort, long: row.capLong, walletMarket: row.capWalletMkt },
      lengths: COVER_LENGTHS,
      cluster: deps.cluster,
    });
  });

  return app;
}
