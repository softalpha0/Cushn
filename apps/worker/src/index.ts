import { createDb, runMigrations } from 'db';
import { readEnv } from './env';
import { loadKeypair, pmAmmChain, solanaIndexerChain } from './chain';
import { Indexer } from './indexer';
import { Keeper, applyClusterDefaults } from './keeper';
import { phoenixOraclePrice } from './prices';
import { buildServer, rpcGetSlot } from './server';

/**
 * Worker entry point (TDD §10 startup order): config → database (+ migrations) → API.
 * Keeper (Feature 8) runs inside the API; resolver and indexer arrive with later features.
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
  const chain = env.authorityKeypair
    ? pmAmmChain({
        cluster: env.cluster,
        rpcUrl: env.rpcUrl,
        authority: loadKeypair(env.authorityKeypair),
      })
    : null;
  let log:
    { info: (o: object, m: string) => void; error: (o: object, m: string) => void } | undefined;
  const keeper = new Keeper({
    db,
    cluster: env.cluster,
    chain,
    getPrice: phoenixOraclePrice,
    log: { info: (o, m) => log?.info(o, m), error: (o, m) => log?.error(o, m) },
  });
  const app = buildServer({
    db,
    cluster: env.cluster,
    allowedOrigins: env.allowedOrigins,
    getSlot: rpcGetSlot(env.rpcUrl),
    logger: true,
    keeper,
  });
  log = app.log;
  app.log.info(
    {
      cluster: env.cluster,
      migrationsApplied: applied,
      clusterDefaultsApplied: defaultsApplied,
      keeper: chain ? { authority: chain.authority } : 'disabled (no AUTHORITY_KEYPAIR)',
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
