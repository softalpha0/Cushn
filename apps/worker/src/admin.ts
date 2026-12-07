import { errorText } from './cli-error';
import { createDb, schema } from 'db';
import { eq } from 'drizzle-orm';
import { readEnv } from './env';

/**
 * Admin CLI (TDD D-7: no HTTP admin endpoint). Kill switch (F-16, BR-16):
 *   pnpm --filter worker admin pause    → new cover is paused (redeem and viewing still work)
 *   pnpm --filter worker admin resume   → buying is back
 *   pnpm --filter worker admin status
 * Limits (Feature 19: mainnet seed and caps are settings, not code; BR-06, BR-07):
 *   pnpm --filter worker admin limits                         → show them
 *   pnpm --filter worker admin limits seed=100 cap-short=25   → change some of them
 *   pnpm --filter worker admin limits cap-open-side=2000 cap-open-total=5000 (Feature 26)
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

/** The limits a person may change, by their command-line name. */
export const LIMIT_KEYS = {
  seed: 'seedUsdc',
  'markets-per-day': 'maxNewMarketsPerDay',
  'cap-short': 'capShort',
  'cap-long': 'capLong',
  'cap-wallet': 'capWalletMkt',
  'max-long-open': 'maxOpenLongExpiry',
  'cap-open-side': 'capOpenSide',
  'cap-open-total': 'capOpenTotal',
} as const;
export type Limits = {
  [K in (typeof LIMIT_KEYS)[keyof typeof LIMIT_KEYS]]: K extends 'seedUsdc' ? string : number;
};

/** Parses `seed=100 cap-short=25 …`. Throws on unknown names or values that aren't positive. */
export function parseLimitArgs(args: string[]): Partial<Limits> {
  const out: Record<string, string | number> = {};
  for (const a of args) {
    const [name, value, extra] = a.split('=');
    const key = LIMIT_KEYS[name as keyof typeof LIMIT_KEYS];
    if (!key || value === undefined || extra !== undefined)
      throw new Error(
        `Unknown limit "${a}". Use: ${Object.keys(LIMIT_KEYS).join(', ')} (name=value)`,
      );
    if (key === 'seedUsdc') {
      if (!/^\d+(\.\d{1,6})?$/.test(value) || Number(value) <= 0)
        throw new Error(`seed must be a positive USDC amount (got "${value}")`);
      out[key] = value;
    } else {
      if (!/^\d+$/.test(value) || Number(value) <= 0)
        throw new Error(`${name} must be a whole number above 0 (got "${value}")`);
      out[key] = Number(value);
    }
  }
  return out as Partial<Limits>;
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- drizzle instances differ by driver
export async function readLimits(db: any): Promise<Limits & { defaultsFor: string | null }> {
  const [row] = (await db
    .select()
    .from(schema.config)
    .where(eq(schema.config.id, 1))) as (Limits & {
    defaultsFor: string | null;
  })[];
  if (!row) throw new Error('Config row missing');
  return {
    seedUsdc: String(Number(row.seedUsdc)),
    maxNewMarketsPerDay: row.maxNewMarketsPerDay,
    capShort: row.capShort,
    capLong: row.capLong,
    capWalletMkt: row.capWalletMkt,
    maxOpenLongExpiry: row.maxOpenLongExpiry,
    capOpenSide: row.capOpenSide,
    capOpenTotal: row.capOpenTotal,
    defaultsFor: row.defaultsFor,
  };
}

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- drizzle instances differ by driver
export async function setLimits(db: any, change: Partial<Limits>): Promise<void> {
  if (Object.keys(change).length === 0) return;
  await db
    .update(schema.config)
    .set({ ...change, updatedAt: new Date() })
    .where(eq(schema.config.id, 1));
}

export function formatLimits(cluster: string, l: Limits): string {
  return [
    `[${cluster}] limits (the keeper and API pick changes up within ~30 s):`,
    `  seed=${l.seedUsdc}            USDC put into each new market`,
    `  markets-per-day=${l.maxNewMarketsPerDay}     new markets Cushn may open per day`,
    `  cap-short=${l.capShort}          max cover per purchase (USDC if hit), lengths up to 24 h`,
    `  cap-long=${l.capLong}           max cover per purchase, 7 and 30 day lengths`,
    `  cap-wallet=${l.capWalletMkt}         max cover per wallet per market`,
    `  max-long-open=${l.maxOpenLongExpiry}       max open 7/30 day markets`,
    `  cap-open-side=${l.capOpenSide}      max open cover per asset and direction (USDC if all hit)`,
    `  cap-open-total=${l.capOpenTotal}     max open cover across all markets (USDC if all hit)`,
  ].join('\n');
}

async function main() {
  const cmd = process.argv[2];
  if (cmd !== 'pause' && cmd !== 'resume' && cmd !== 'status' && cmd !== 'limits') {
    console.error(
      'Usage: pnpm --filter worker admin pause | resume | status | limits [name=value …]',
    );
    process.exit(2);
  }
  const env = readEnv();
  const { db, pool } = createDb(env.databaseUrl);
  try {
    if (cmd === 'limits') {
      await setLimits(db, parseLimitArgs(process.argv.slice(3)));
      console.log(formatLimits(env.cluster, await readLimits(db)));
      return;
    }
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
