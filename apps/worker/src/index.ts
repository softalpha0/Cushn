import { createDb, runMigrations } from 'db';
import { readEnv } from './env';
import { buildServer, rpcGetSlot } from './server';

/**
 * Worker entry point (TDD §10 startup order): config → database (+ migrations) → API.
 * Timers and streams (keeper, resolver, indexer) are added by later features.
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
  const app = buildServer({
    db,
    cluster: env.cluster,
    allowedOrigins: env.allowedOrigins,
    getSlot: rpcGetSlot(env.rpcUrl),
    logger: true,
  });
  app.log.info({ cluster: env.cluster, migrationsApplied: applied }, 'worker starting'); // never log secrets

  const shutdown = async (signal: string) => {
    app.log.info({ signal }, 'shutting down');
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
