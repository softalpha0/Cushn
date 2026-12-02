import { errorText } from './cli-error';
import { createDb, schema } from 'db';
import { eq } from 'drizzle-orm';
import { readEnv } from './env';

/**
 * Admin CLI (TDD D-7: no HTTP admin endpoint). Kill switch (F-16, BR-16):
 *   pnpm --filter worker admin pause    → new cover is paused (redeem and viewing still work)
 *   pnpm --filter worker admin resume   → buying is back
 *   pnpm --filter worker admin status
 * Runs with the worker's DATABASE_URL (apps/worker/.env), so only someone with the database
 * secret can use it. The app picks the change up within ~30 s.
 */
// eslint-disable-next-line @typescript-eslint/no-explicit-any -- drizzle instances differ by driver
export async function setBuyingPaused(db: any, paused: boolean): Promise<void> {
  await db
    .update(schema.config)
    .set({ buyingPaused: paused, updatedAt: new Date() })
    .where(eq(schema.config.id, 1));
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- drizzle instances differ by driver
export async function readBuyingPaused(db: any): Promise<{ paused: boolean; updatedAt: Date }> {
  const [row] = (await db.select().from(schema.config).where(eq(schema.config.id, 1))) as {
    buyingPaused: boolean;
    updatedAt: Date;
  }[];
  if (!row) throw new Error('Config row missing');
  return { paused: row.buyingPaused, updatedAt: row.updatedAt };
}

async function main() {
  const cmd = process.argv[2];
  if (cmd !== 'pause' && cmd !== 'resume' && cmd !== 'status') {
    console.error('Usage: pnpm --filter worker admin pause | resume | status');
    process.exit(2);
  }
  const env = readEnv();
  const { db, pool } = createDb(env.databaseUrl);
  try {
    if (cmd !== 'status') await setBuyingPaused(db, cmd === 'pause');
    const s = await readBuyingPaused(db);
    console.log(
      `[${env.cluster}] buying is ${s.paused ? 'PAUSED (redeem still works)' : 'ON'} · last change ${s.updatedAt.toISOString()}`,
    );
  } finally {
    await pool.end();
  }
}

// Only run the CLI when executed directly (not when imported by tests).
if (process.argv[1]?.endsWith('admin.ts')) {
  main().catch((e) => {
    console.error('admin failed:', errorText(e));
    process.exit(1);
  });
}
