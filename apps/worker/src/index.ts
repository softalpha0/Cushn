import { createDb, runMigrations } from 'db';
import { Alerts, telegramApi } from './alerts';
import { loadKeypair, pmAmmChain, pmAmmResolverChain, solanaIndexerChain } from './chain';
import { readEnv } from './env';
import { Indexer } from './indexer';
import { Keeper, applyClusterDefaults } from './keeper';
import { phoenixOraclePrice } from './prices';
import { HermesFeed, PythOnChainFeed, pythPriceAccounts } from './prices-pyth';
import { Resolver } from './resolver';
import { buildServer, rpcGetSlot } from './server';

type Log = { info: (o: object, m: string) => void; error: (o: object, m: string) => void };

/**
 * Worker entry point (TDD §10 startup order): config → database (+ migrations) → API, then the
 * keeper (in the API), indexer (Feature 11) and resolver (Feature 12) timers and price stream.
 */
async function main() {
  const env = readEnv();
  const { db, pool } = createDb(env.databaseUrl);
  // Migrations need one dedicated connection: a pool may send BEGIN, the SQL and COMMIT over
  // different connections, which would break the transaction.
  const client = await pool.connect();
  let applied: string[];
  try {
    applied = await runMigrations(client);
  } finally {
    client.release();
  }
  const defaultsApplied = await applyClusterDefaults(db, env.cluster);

  let log: Log | undefined;
  const logProxy: Log = {
    info: (o, m) => log?.info(o, m),
    error: (o, m) => log?.error(o, m),
  };

  const authority = env.authorityKeypair ? loadKeypair(env.authorityKeypair) : null;
  const chain = authority
    ? pmAmmChain({ cluster: env.cluster, rpcUrl: env.rpcUrl, authority })
    : null;
  const keeper = new Keeper({
    db,
    cluster: env.cluster,
    chain,
    getPrice: phoenixOraclePrice,
    log: logProxy,
  });

  const feed = env.pythApiKey
    ? new HermesFeed(env.pythHermesUrl, env.pythApiKey, ['SOL', 'ETH', 'BTC'], logProxy)
    : new PythOnChainFeed(
        env.pythRpcUrl,
        {
          SOL: pythPriceAccounts('SOL'),
          ETH: pythPriceAccounts('ETH'),
          BTC: pythPriceAccounts('BTC'),
        },
        logProxy,
      );
  // Telegram alerts (Feature 20): on only when TELEGRAM_BOT_TOKEN is set.
  const alerts = new Alerts({
    db,
    telegram: env.telegramBotToken ? telegramApi(env.telegramBotToken) : null,
    appUrl: env.appUrl,
    log: logProxy,
  });
  const resolver = new Resolver({
    db,
    onAlert: (e) => void alerts.notify(e).catch(() => undefined),
    chain: authority
      ? pmAmmResolverChain({ cluster: env.cluster, rpcUrl: env.rpcUrl, authority })
      : null,
    feed,
    cluster: env.cluster,
    log: logProxy,
  });

  const app = buildServer({
    db,
    cluster: env.cluster,
    allowedOrigins: env.allowedOrigins,
    getSlot: rpcGetSlot(env.rpcUrl),
    logger: true,
    keeper,
    lastPythTs: () => resolver.status().lastPriceTs,
    resolverStatus: () => resolver.status(),
    priceSource: feed.source,
    alerts,
  });
  log = app.log;
  app.log.info(
    {
      cluster: env.cluster,
      migrationsApplied: applied,
      clusterDefaultsApplied: defaultsApplied,
      keeper: chain ? { authority: chain.authority } : 'disabled (no AUTHORITY_KEYPAIR)',
      resolverPrices: feed.source,
      telegramAlerts: alerts.enabled ? 'on' : 'off (no TELEGRAM_BOT_TOKEN)',
    },
    'worker starting',
  ); // never log secrets

  // Indexer (DP-6): new buys every 5 s; full re-read of every market once a day (nightly job).
  // The authority wallet is always internal (D-6), plus any INTERNAL_WALLETS.
  const internal = new Set(env.internalWallets);
  if (chain) internal.add(chain.authority);
  const indexer = new Indexer({
    db,
    chain: solanaIndexerChain({ cluster: env.cluster, rpcUrl: env.rpcUrl }),
    internalWallets: internal,
    log: app.log,
  });
  const indexTimer = setInterval(() => void indexer.run().catch(() => undefined), 5_000);
  const nightlyTimer = setInterval(
    () => void indexer.run(true).catch(() => undefined),
    24 * 60 * 60 * 1000,
  );
  void indexer.run();

  // Resolver (DP-5): live prices for touches; settles ended markets every 10 s.
  await resolver.start();
  const resolveTimer = setInterval(() => void resolver.tick().catch(() => undefined), 10_000);

  // Telegram bot (Feature 20): long-polls for /start <code> and /stop.
  void alerts.run();

  // Housekeeping every 60 s (TDD §10): authority balance check (low → refuse new markets, log error).
  const housekeeping = async () => {
    try {
      await keeper.checkBalances();
    } catch (err) {
      app.log.error(
        { error: err instanceof Error ? err.message : String(err) },
        'balance check failed',
      );
    }
  };
  void housekeeping();
  const timer = setInterval(() => void housekeeping(), 60_000);

  const shutdown = async (signal: string) => {
    app.log.info({ signal }, 'shutting down');
    clearInterval(timer);
    clearInterval(indexTimer);
    clearInterval(nightlyTimer);
    clearInterval(resolveTimer);
    resolver.stop();
    alerts.stop();
    await app.close();
    await pool.end();
    process.exit(0);
  };
  process.on('SIGTERM', () => void shutdown('SIGTERM'));
  process.on('SIGINT', () => void shutdown('SIGINT'));

  await app.listen({ port: env.port, host: '0.0.0.0' });
}

main().catch((err) => {
  console.error(
    JSON.stringify({
      level: 'fatal',
      msg: 'worker failed to start',
      error: err instanceof Error ? err.message : String(err),
    }),
  );
  process.exit(1);
});
