import { ASSETS, COVER_LENGTHS, type Asset } from 'core';
import { schema } from 'db';
import { eq, sql } from 'drizzle-orm';
import Fastify, { type FastifyInstance, type FastifyReply } from 'fastify';
import { NonceStore, RateLimiter, isWallet, requestMessage, verifySignature } from './auth';
import { Keeper, KeeperError, parseMarketRequest } from './keeper';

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
  /** Market keeper (Feature 8). Without it, market routes answer 503. */
  keeper?: Keeper;
  /** Injectable clock for tests. */
  nowMs?: () => number;
}

/** TDD §12 error shape. */
function sendError(
  reply: FastifyReply,
  status: number,
  code: string,
  message: string,
  extra: Record<string, unknown> = {},
) {
  return reply.code(status).send({ error: { code, message, ...extra } });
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
    // Render sits behind a proxy: use X-Forwarded-For for the client IP (rate limits).
    trustProxy: true,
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
      keeper: deps.keeper?.status() ?? null,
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
      newMarkets: deps.keeper ? await deps.keeper.newMarketsToday() : null,
    });
  });

  // Rate limits (TDD §12): GETs 60/min per IP; POSTs 10/min per IP and 1 per 30 s per wallet.
  const now = deps.nowMs ?? Date.now;
  const getLimit = new RateLimiter(60, 60_000, now);
  const postIpLimit = new RateLimiter(10, 60_000, now);
  const walletLimit = new RateLimiter(1, 30_000, now);
  const nonces = new NonceStore(now);
  const limited = (reply: FastifyReply, retryAfter: number) =>
    sendError(reply, 429, 'RATE_LIMITED', `Too many requests. Try again in ${retryAfter}s.`, {
      retryAfter,
    });

  app.get<{ Querystring: { wallet?: string } }>('/auth/nonce', async (req, reply) => {
    const wait = getLimit.hit(req.ip);
    if (wait) return limited(reply, wait);
    if (!isWallet(req.query.wallet))
      return sendError(reply, 400, 'BAD_WALLET', 'Not a Solana address');
    return reply.header('cache-control', 'no-store').send(nonces.issue(req.query.wallet));
  });

  app.get<{ Querystring: { asset?: string; direction?: string } }>(
    '/markets',
    async (req, reply) => {
      const wait = getLimit.hit(req.ip);
      if (wait) return limited(reply, wait);
      const { asset, direction } = req.query;
      if (asset !== undefined && !ASSETS.includes(asset as Asset))
        return sendError(reply, 400, 'BAD_REQUEST', 'asset must be SOL, ETH or BTC');
      if (direction !== undefined && direction !== 'down' && direction !== 'up')
        return sendError(reply, 400, 'BAD_REQUEST', 'direction must be down or up');
      if (!deps.keeper)
        return sendError(reply, 503, 'KEEPER_UNAVAILABLE', 'Markets are not available');
      const markets = await deps.keeper.listLive({
        asset: asset as Asset | undefined,
        direction: direction as 'down' | 'up' | undefined,
      });
      return reply.header('cache-control', 'no-store').send(markets);
    },
  );

  app.post<{ Body: Record<string, unknown> }>('/markets/request', async (req, reply) => {
    const ipWait = postIpLimit.hit(req.ip);
    if (ipWait) return limited(reply, ipWait);
    const body = req.body && typeof req.body === 'object' ? req.body : {};
    const { wallet, nonce, signature } = body;
    if (!isWallet(wallet)) return sendError(reply, 400, 'BAD_WALLET', 'Not a Solana address');
    if (typeof nonce !== 'string' || typeof signature !== 'string')
      return sendError(reply, 401, 'BAD_SIGNATURE', 'Signed nonce required');
    // Check the signature first, so nobody can use up another wallet's rate limit.
    if (
      !verifySignature(wallet, requestMessage(nonce), signature) ||
      !nonces.consume(wallet, nonce)
    )
      return sendError(reply, 401, 'BAD_SIGNATURE', 'Signature or code is invalid or expired');
    const walletWait = walletLimit.hit(wallet);
    if (walletWait) return limited(reply, walletWait);
    if (!deps.keeper)
      return sendError(reply, 503, 'KEEPER_UNAVAILABLE', 'Markets are not available');
    try {
      const result = await deps.keeper.request(parseMarketRequest(body));
      return reply.code(result.status === 'ready' ? 200 : 202).send(result);
    } catch (err) {
      if (err instanceof KeeperError) {
        const { cause: _cause, ...extra } = err.extra; // internal detail stays in the logs
        return sendError(reply, err.httpStatus, err.code, err.message, extra);
      }
      req.log.error(
        { error: err instanceof Error ? err.message : String(err) },
        'market request failed',
      );
      return sendError(reply, 503, 'KEEPER_UNAVAILABLE', "Couldn't open that market right now");
    }
  });

  return app;
}
