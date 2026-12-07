import { ASSETS, COVER_LENGTHS, type Asset } from 'core';
import { schema } from 'db';
import { asc, desc, eq, isNotNull, sql } from 'drizzle-orm';
import Fastify, { type FastifyInstance, type FastifyReply } from 'fastify';
import type { Alerts } from './alerts';
import { NonceStore, RateLimiter, isWallet, requestMessage, verifySignature } from './auth';
import { Keeper, KeeperError, formatStrike, parseMarketRequest } from './keeper';
import { MAX_AGE_SECS } from './prices-pyth';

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
  /** Resolver status for /config (E-15 "results are late"). */
  resolverStatus?: () => { resolvingLate: boolean };
  /** Market keeper (Feature 8). Without it, market routes answer 503. */
  keeper?: Keeper;
  /** Injectable clock for tests. */
  nowMs?: () => number;
  /** Telegram alerts (Feature 20). Without it, alert routes answer 503 / enabled: false. */
  alerts?: Alerts;
  /** The resolver's live price source, for the proof rule when there is no touch proof. */
  priceSource?: 'pyth' | 'pyth-history' | 'pyth-onchain';
}

/** numeric(18,6) text → 6-dp base units ("1.964851" → 1964851n). */
function toBase6(v: string): bigint {
  const [w = '0', f = ''] = v.split('.');
  return BigInt(w) * 1_000_000n + BigInt((f + '000000').slice(0, 6));
}

export interface CoverView {
  market: {
    pubkey: string;
    asset: string;
    direction: string;
    strike: string;
    endTs: number;
    status: string;
    outcome: string | null;
  };
  /** S-08 status: live · touched · resolving · ready · redeemed · expired */
  status: 'live' | 'touched' | 'resolving' | 'ready' | 'redeemed' | 'expired';
  tokensRaw: string;
  costRaw: string;
  feeRaw: string;
  buys: { tx: string; tokensRaw: string; costRaw: string; at: number }[];
}

/** S-08 status table from the market and the cover row. */
export function coverStatus(
  market: { status: string; outcome: string | null },
  endTs: number,
  nowSecs: number,
  coverRow: string,
): CoverView['status'] {
  if (coverRow === 'redeemed') return 'redeemed';
  if (market.outcome === 'yes') return 'ready';
  if (market.outcome === 'no') return 'expired';
  if (market.status === 'touched') return 'touched';
  return endTs > nowSecs ? 'live' : 'resolving';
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

  // GET /exposure (Feature 26): open cover (USDC paid if every open cover hits) per asset and
  // direction and in total, against Cushn's limits, so one crash can't take more than it can pay.
  // ?asset=SOL&direction=down adds roomTokens: the most cover that side can still take. Public.
  app.get<{ Querystring: { asset?: string; direction?: string } }>(
    '/exposure',
    async (req, reply) => {
      const [cfg] = await deps.db.select().from(schema.config).where(eq(schema.config.id, 1));
      if (!cfg)
        return reply
          .code(503)
          .send({ error: { code: 'NO_CONFIG', message: 'Config row missing' } });
      const rows = (await deps.db
        .select({
          asset: schema.markets.asset,
          direction: schema.markets.direction,
          tokens: sql<string>`coalesce(sum(${schema.covers.tokens}), 0)`,
        })
        .from(schema.covers)
        .innerJoin(schema.markets, eq(schema.covers.marketId, schema.markets.id))
        .where(sql`${schema.markets.outcome} is null and ${schema.covers.isInternal} = false`)
        .groupBy(schema.markets.asset, schema.markets.direction)) as {
        asset: string;
        direction: string;
        tokens: string;
      }[];
      const sides = rows.map((r) => ({
        asset: r.asset,
        direction: r.direction,
        openRaw: toBase6(String(r.tokens)),
      }));
      const totalRaw = sides.reduce((a, s) => a + s.openRaw, 0n);
      const capSideRaw = BigInt(cfg.capOpenSide) * 1_000_000n;
      const capTotalRaw = BigInt(cfg.capOpenTotal) * 1_000_000n;
      const { asset, direction } = req.query;
      let roomTokens: number | undefined;
      if (asset && direction) {
        const side = sides.find((s) => s.asset === asset && s.direction === direction);
        const room = [capSideRaw - (side?.openRaw ?? 0n), capTotalRaw - totalRaw].reduce((a, b) =>
          a < b ? a : b,
        );
        roomTokens = room > 0n ? Number(room / 1_000_000n) : 0;
      }
      // Feature 28: open cover per market that hasn't touched yet, for the hedge plan on /stats.
      const perMarket = (await deps.db
        .select({
          asset: schema.markets.asset,
          direction: schema.markets.direction,
          strike: schema.markets.strike,
          tokens: sql<string>`coalesce(sum(${schema.covers.tokens}), 0)`,
        })
        .from(schema.covers)
        .innerJoin(schema.markets, eq(schema.covers.marketId, schema.markets.id))
        .where(
          sql`${schema.markets.outcome} is null and ${schema.markets.status} <> 'touched' and ${schema.covers.isInternal} = false`,
        )
        .groupBy(
          schema.markets.id,
          schema.markets.asset,
          schema.markets.direction,
          schema.markets.strike,
        )) as { asset: string; direction: string; strike: string; tokens: string }[];
      return reply.header('cache-control', 'no-store').send({
        capSide: cfg.capOpenSide,
        capTotal: cfg.capOpenTotal,
        totalRaw: totalRaw.toString(),
        sides: sides.map((s) => ({ ...s, openRaw: s.openRaw.toString() })),
        markets: perMarket.map((m) => ({
          asset: m.asset,
          direction: m.direction,
          strikeRaw: toBase6(String(m.strike)).toString(),
          openRaw: toBase6(String(m.tokens)).toString(),
        })),
        ...(roomTokens !== undefined ? { roomTokens } : {}),
      });
    },
  );

  // GET /lp-markets (Feature 27): Cushn markets an outside depositor may hold a position in:
  // still open, or ended in the last 14 days, newest first (max 100). Public.
  app.get('/lp-markets', async (_req, reply) => {
    const since = new Date(now() - 14 * 86_400_000);
    const rows = (await deps.db
      .select()
      .from(schema.markets)
      .where(sql`${schema.markets.outcome} is null or ${schema.markets.endTs} > ${since}`)
      .orderBy(desc(schema.markets.endTs))
      .limit(100)) as (typeof schema.markets.$inferSelect)[];
    return reply.header('cache-control', 'public, max-age=15').send(
      rows.map((m) => ({
        pubkey: m.pubkey,
        asset: m.asset,
        direction: m.direction,
        strike: formatStrike(toBase6(m.strike)),
        endTs: Math.floor(m.endTs.getTime() / 1000),
        status: m.status,
        outcome: m.outcome,
      })),
    );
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
      resolvingLate: deps.resolverStatus?.().resolvingLate ?? false,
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

  // GET /covers?wallet= (TDD §12): a wallet's covers, one entry per market, newest first.
  // Public on-chain data, so no auth; the list only contains that wallet's buys.
  app.get<{ Querystring: { wallet?: string } }>('/covers', async (req, reply) => {
    const wait = getLimit.hit(req.ip);
    if (wait) return limited(reply, wait);
    const wallet = req.query.wallet;
    if (!isWallet(wallet)) return sendError(reply, 400, 'BAD_WALLET', 'Not a Solana address');
    const rows = (await deps.db
      .select({ cover: schema.covers, market: schema.markets })
      .from(schema.covers)
      .innerJoin(schema.markets, eq(schema.covers.marketId, schema.markets.id))
      .where(eq(schema.covers.wallet, wallet))) as {
      cover: typeof schema.covers.$inferSelect;
      market: typeof schema.markets.$inferSelect;
    }[];
    const nowSecs = Math.floor(now() / 1000);
    const byMarket = new Map<string, CoverView>();
    for (const { cover, market } of rows) {
      const endTs = Math.floor(market.endTs.getTime() / 1000);
      let v = byMarket.get(market.pubkey);
      if (!v) {
        v = {
          market: {
            pubkey: market.pubkey,
            asset: market.asset,
            direction: market.direction,
            strike: formatStrike(toBase6(market.strike)),
            endTs,
            status: market.status,
            outcome: market.outcome,
          },
          status: coverStatus(market, endTs, nowSecs, cover.status),
          tokensRaw: '0',
          costRaw: '0',
          feeRaw: '0',
          buys: [],
        };
        byMarket.set(market.pubkey, v);
      }
      // Any redeemed row means the wallet redeemed this market (redeem burns all its tokens).
      if (cover.status === 'redeemed') v.status = 'redeemed';
      v.tokensRaw = (BigInt(v.tokensRaw) + toBase6(cover.tokens)).toString();
      v.costRaw = (BigInt(v.costRaw) + toBase6(cover.costUsdc)).toString();
      v.feeRaw = (BigInt(v.feeRaw) + toBase6(cover.feeUsdc)).toString();
      v.buys.push({
        tx: cover.buyTx,
        tokensRaw: toBase6(cover.tokens).toString(),
        costRaw: toBase6(cover.costUsdc).toString(),
        at: Math.floor(cover.createdAt.getTime() / 1000),
      });
    }
    const list = [...byMarket.values()].sort(
      (a, b) => Math.max(...b.buys.map((x) => x.at)) - Math.max(...a.buys.map((x) => x.at)),
    );
    return reply.header('cache-control', 'no-store').send(list);
  });

  // GET /proof/:pubkey (TDD §12, S-09): the rule, the touch proof and the resolution. Public.
  app.get<{ Params: { pubkey: string } }>('/proof/:pubkey', async (req, reply) => {
    const wait = getLimit.hit(req.ip);
    if (wait) return limited(reply, wait);
    const [row] = (await deps.db
      .select({ market: schema.markets, proof: schema.touchProofs })
      .from(schema.markets)
      .leftJoin(schema.touchProofs, eq(schema.touchProofs.marketId, schema.markets.id))
      .where(eq(schema.markets.pubkey, req.params.pubkey))) as {
      market: typeof schema.markets.$inferSelect;
      proof: typeof schema.touchProofs.$inferSelect | null;
    }[];
    if (!row) return sendError(reply, 404, 'NOT_FOUND', 'No Cushn market at that address');
    const { market: m, proof: p } = row;
    // With a touch proof, the rule follows the proof's own source; without one (a NO result),
    // it follows the source this worker resolves with.
    const ruleSource: 'pyth' | 'pyth-onchain' | 'manual-devnet-test' = p
      ? p.pythFeedId.startsWith('pyth-onchain:')
        ? 'pyth-onchain'
        : p.pythFeedId === 'manual-devnet-test'
          ? 'manual-devnet-test'
          : 'pyth'
      : deps.priceSource === 'pyth-onchain'
        ? 'pyth-onchain'
        : 'pyth';
    return reply.header('cache-control', 'public, max-age=5').send({
      market: {
        pubkey: m.pubkey,
        asset: m.asset,
        direction: m.direction,
        strike: formatStrike(toBase6(m.strike)),
        startTs: Math.floor(m.createdAt.getTime() / 1000),
        endTs: Math.floor(m.endTs.getTime() / 1000),
        status: m.status,
        outcome: m.outcome,
        createTx: m.createTx,
        resolveTx: m.resolveTx,
      },
      rule: {
        maxConfBps: 50,
        maxAgeSecs: MAX_AGE_SECS[ruleSource === 'pyth-onchain' ? 'pyth-onchain' : 'pyth'],
        feedSource: ruleSource,
      },
      touched: p !== null,
      proof: p
        ? {
            feedId: p.pythFeedId,
            price: p.price,
            conf: p.conf,
            publishTime: Math.floor(p.publishTime.getTime() / 1000),
            rawUpdateHex: Buffer.from(p.rawUpdate).toString('hex'),
          }
        : null,
    });
  });

  // GET /stats (TDD §12, F-09, S-10): real traders only (D-6), plus recent resolutions. Public.
  app.get('/stats', async (req, reply) => {
    const wait = getLimit.hit(req.ip);
    if (wait) return limited(reply, wait);
    const [row] = (await deps.db.select().from(schema.stats)) as {
      users: number | null;
      covers: number | null;
      volumeUsdc: string | null;
      feesUsdc: string | null;
      payoutsUsdc: string | null;
    }[];
    const recent = (await deps.db
      .select({ market: schema.markets, proofAt: schema.touchProofs.publishTime })
      .from(schema.markets)
      .leftJoin(schema.touchProofs, eq(schema.touchProofs.marketId, schema.markets.id))
      .where(isNotNull(schema.markets.outcome))
      .orderBy(desc(schema.markets.endTs))
      .limit(10)) as { market: typeof schema.markets.$inferSelect; proofAt: Date | null }[];
    // Reserves (Feature 23, F-21): the same sums as the evidence export's "Cushn's money" line,
    // plus what real traders' covers in unsettled markets could still pay ($1 per token, D-6).
    const [seed] = (await deps.db
      .select({
        total: sql<string>`coalesce(sum(${schema.markets.seedUsdc}), 0)`,
        count: sql<number>`count(*)`,
        back: sql<string>`coalesce(sum(${schema.markets.reclaimedUsdc}) filter (where ${schema.markets.reclaimTx} is not null), 0)`,
        backCount: sql<number>`count(*) filter (where ${schema.markets.reclaimTx} is not null)`,
      })
      .from(schema.markets)) as { total: string; count: number; back: string; backCount: number }[];
    const [risk] = (await deps.db
      .select({
        tokens: sql<string>`coalesce(sum(${schema.covers.tokens}), 0)`,
        markets: sql<number>`count(distinct ${schema.covers.marketId})`,
      })
      .from(schema.covers)
      .innerJoin(schema.markets, eq(schema.covers.marketId, schema.markets.id))
      .where(sql`${schema.markets.outcome} is null and ${schema.covers.isInternal} = false`)) as {
      tokens: string;
      markets: number;
    }[];
    // Live markets (Feature 25, F-23): still open to new cover (not touched, ≥ 60 s left, BR-14),
    // soonest end first, with what real traders hold in each (Cushn's wallets excluded, D-6).
    const openAfter = new Date(now() + 60_000);
    const live = (await deps.db
      .select({
        market: schema.markets,
        covers: sql<number>`count(${schema.covers.id}) filter (where ${schema.covers.isInternal} = false)`,
        tokens: sql<string>`coalesce(sum(${schema.covers.tokens}) filter (where ${schema.covers.isInternal} = false), 0)`,
      })
      .from(schema.markets)
      .leftJoin(schema.covers, eq(schema.covers.marketId, schema.markets.id))
      .where(
        sql`${schema.markets.status} = 'live' and ${schema.markets.outcome} is null and ${schema.markets.endTs} > ${openAfter}`,
      )
      .groupBy(schema.markets.id)
      .orderBy(asc(schema.markets.endTs))
      .limit(10)) as {
      market: typeof schema.markets.$inferSelect;
      covers: number;
      tokens: string;
    }[];
    return reply.header('cache-control', 'public, max-age=15').send({
      users: Number(row?.users ?? 0),
      covers: Number(row?.covers ?? 0),
      volumeRaw: toBase6(row?.volumeUsdc ?? '0').toString(),
      feesRaw: toBase6(row?.feesUsdc ?? '0').toString(),
      payoutsRaw: toBase6(row?.payoutsUsdc ?? '0').toString(),
      recent: recent.map(({ market: m }) => ({
        pubkey: m.pubkey,
        asset: m.asset,
        direction: m.direction,
        strike: formatStrike(toBase6(m.strike)),
        endTs: Math.floor(m.endTs.getTime() / 1000),
        outcome: m.outcome,
      })),
      live: live.map(({ market: m, covers, tokens }) => ({
        pubkey: m.pubkey,
        asset: m.asset,
        direction: m.direction,
        strike: formatStrike(toBase6(m.strike)),
        endTs: Math.floor(m.endTs.getTime() / 1000),
        covers: Number(covers),
        tokensRaw: toBase6(String(tokens)).toString(),
      })),
      reserves: {
        seededRaw: toBase6(String(seed?.total ?? '0')).toString(),
        seededMarkets: Number(seed?.count ?? 0),
        atRiskRaw: toBase6(String(risk?.tokens ?? '0')).toString(),
        atRiskMarkets: Number(risk?.markets ?? 0),
        reclaimedRaw: toBase6(String(seed?.back ?? '0')).toString(),
        reclaimedMarkets: Number(seed?.backCount ?? 0),
      },
      updatedAt: Math.floor(now() / 1000),
    });
  });

  // Telegram alerts (Feature 20, DESIGN S-12). Linking and unlinking are signed like
  // /markets/request, so nobody can link or unlink someone else's wallet (TDD §15).
  app.get<{ Querystring: { wallet?: string } }>('/alerts/status', async (req, reply) => {
    const wait = getLimit.hit(req.ip);
    if (wait) return limited(reply, wait);
    if (!isWallet(req.query.wallet))
      return sendError(reply, 400, 'BAD_WALLET', 'Not a Solana address');
    const enabled = deps.alerts?.enabled ?? false;
    const linked = enabled ? await deps.alerts!.isLinked(req.query.wallet) : false;
    return reply.header('cache-control', 'no-store').send({ enabled, linked });
  });

  /** Signature + rate-limit gate shared by the signed alert routes. Returns the wallet or null. */
  const signedWallet = (req: { ip: string; body: unknown }, reply: FastifyReply) => {
    const ipWait = postIpLimit.hit(req.ip);
    if (ipWait) return (void limited(reply, ipWait), null);
    const body = (req.body && typeof req.body === 'object' ? req.body : {}) as Record<
      string,
      unknown
    >;
    const { wallet, nonce, signature } = body;
    if (!isWallet(wallet))
      return (void sendError(reply, 400, 'BAD_WALLET', 'Not a Solana address'), null);
    if (
      typeof nonce !== 'string' ||
      typeof signature !== 'string' ||
      !verifySignature(wallet, requestMessage(nonce), signature) ||
      !nonces.consume(wallet, nonce)
    )
      return (
        void sendError(reply, 401, 'BAD_SIGNATURE', 'Signature or code is invalid or expired'),
        null
      );
    const walletWait = walletLimit.hit(`alerts:${wallet}`);
    if (walletWait) return (void limited(reply, walletWait), null);
    return wallet;
  };

  app.post<{ Body: Record<string, unknown> }>('/alerts/link-code', async (req, reply) => {
    if (!deps.alerts?.enabled)
      return sendError(reply, 503, 'ALERTS_UNAVAILABLE', 'Telegram alerts are not available');
    const wallet = signedWallet(req, reply);
    if (!wallet) return reply;
    try {
      return reply
        .header('cache-control', 'no-store')
        .send({ deepLink: await deps.alerts.deepLink(wallet) });
    } catch (err) {
      req.log.error(
        { error: err instanceof Error ? err.message : String(err) },
        'link code failed',
      );
      return sendError(reply, 503, 'ALERTS_UNAVAILABLE', 'Telegram alerts are not available');
    }
  });

  app.post<{ Body: Record<string, unknown> }>('/alerts/unlink', async (req, reply) => {
    if (!deps.alerts?.enabled)
      return sendError(reply, 503, 'ALERTS_UNAVAILABLE', 'Telegram alerts are not available');
    const wallet = signedWallet(req, reply);
    if (!wallet) return reply;
    await deps.alerts.unlink(wallet);
    return reply.send({ linked: false });
  });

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
        const { cause, ...extra } = err.extra; // internal detail stays in the logs
        if (err.httpStatus >= 500)
          req.log.warn({ code: err.code, reason: err.message, cause }, 'market request refused');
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
