import { errorText } from './cli-error';
import { createDb, runMigrations } from 'db';
import { loadKeypair, solanaIndexerChain } from './chain';
import { readEnv } from './env';
import { Indexer } from './indexer';

/**
 * Re-index every Cushn market from the chain (the nightly job, run by hand):
 *   pnpm --filter worker reindex
 * Safe to run any time: buys already recorded are skipped (unique buy_tx).
 */
async function main() {
  const env = readEnv();
  const { db, pool } = createDb(env.databaseUrl);
  const client = await pool.connect();
  try {
    await runMigrations(client);
  } finally {
    client.release();
  }
  const internal = new Set(env.internalWallets);
  if (env.authorityKeypair) internal.add(loadKeypair(env.authorityKeypair).publicKey.toBase58());
  const indexer = new Indexer({
    db,
    chain: solanaIndexerChain({ cluster: env.cluster, rpcUrl: env.rpcUrl }),
    internalWallets: internal,
    log: {
      info: (o, m) => console.log(m, JSON.stringify(o)),
      error: (o, m) => console.error(m, JSON.stringify(o)),
    },
  });
  const r = await indexer.run(true);
  console.log(`Re-indexed ${r.markets} markets, ${r.buys} new covers recorded.`);
  await pool.end();
}

main().catch((e) => {
  console.error('reindex failed:', errorText(e));
  process.exit(1);
});
