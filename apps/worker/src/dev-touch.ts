import { errorText } from './cli-error';
import { createDb } from 'db';
import { schema } from 'db';
import { and, eq } from 'drizzle-orm';
import { readEnv } from './env';

/**
 * DEVNET TEST TOOL ONLY: mark a live market as touched, so a winning cover can be tested end to
 * end (resolve YES → redeem) without waiting for a real price move.
 *   pnpm --filter worker dev-touch <market-address>
 * The proof is labelled "manual devnet test" on the proof page. Refuses to run on mainnet.
 */
async function main() {
  const env = readEnv();
  if (env.cluster !== 'devnet')
    throw new Error('dev-touch only runs on devnet (MARKETS_CLUSTER=devnet)');
  const pubkey = process.argv[2];
  if (!pubkey) throw new Error('Usage: pnpm --filter worker dev-touch <market-address>');
  const { db, pool } = createDb(env.databaseUrl);
  try {
    const [m] = await db.select().from(schema.markets).where(eq(schema.markets.pubkey, pubkey));
    if (!m) throw new Error('No Cushn market with that address');
    if (m.status !== 'live') throw new Error(`Market is ${m.status}, not live`);
    if (m.endTs.getTime() <= Date.now()) throw new Error('Market has already ended');
    await db
      .insert(schema.touchProofs)
      .values({
        marketId: m.id,
        pythFeedId: 'manual-devnet-test',
        price: m.strike,
        conf: '0',
        publishTime: new Date(),
        rawUpdate: Buffer.from('manual devnet test: not a real price touch'),
      })
      .onConflictDoNothing();
    await db
      .update(schema.markets)
      .set({ status: 'touched' })
      .where(and(eq(schema.markets.id, m.id), eq(schema.markets.status, 'live')));
    console.log(
      `Marked ${pubkey} as touched (manual devnet test). It resolves YES after its end time.`,
    );
  } finally {
    await pool.end();
  }
}

main().catch((e) => {
  console.error('dev-touch failed:', errorText(e));
  process.exit(1);
});
