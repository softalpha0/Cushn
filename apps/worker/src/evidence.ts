import { existsSync, mkdirSync, writeFileSync } from 'node:fs';
import { join, resolve } from 'node:path';
import { createDb, schema } from 'db';
import { asc, eq } from 'drizzle-orm';
import { errorText } from './cli-error';
import { readEnv } from './env';

/**
 * Evidence export (Feature 19 "signatures exported to `evidence/`", HACKATHON.md §judging):
 *   pnpm --filter worker evidence
 * Reads the worker's database (no keys, no transactions) and writes
 * evidence/<cluster>-<date>/ with summary.md, markets.csv, covers.csv and stats.json.
 * Every signature links to Solana Explorer so a judge can check it on-chain.
 */

type Cluster = 'devnet' | 'mainnet-beta';

// Same links as pm-amm-client's explorer helpers; kept here so this file doesn't load the
// Anchor SDK (which tests can't import).
const suffix = (c: Cluster) => (c === 'mainnet-beta' ? '' : `?cluster=${c}`);
const explorerTx = (sig: string, c: Cluster) => `https://explorer.solana.com/tx/${sig}${suffix(c)}`;
const explorerAddress = (a: string, c: Cluster) =>
  `https://explorer.solana.com/address/${a}${suffix(c)}`;

export interface EvidenceFiles {
  'summary.md': string;
  'markets.csv': string;
  'covers.csv': string;
  'stats.json': string;
}

const csvCell = (v: unknown) => {
  const s = v === null || v === undefined ? '' : v instanceof Date ? v.toISOString() : String(v);
  return /[",\n]/.test(s) ? `"${s.replace(/"/g, '""')}"` : s;
};
const csv = (rows: unknown[][]) => rows.map((r) => r.map(csvCell).join(',')).join('\n') + '\n';
const usd = (v: string | number | null) => `$${Number(v ?? 0).toFixed(2)}`;

// eslint-disable-next-line @typescript-eslint/no-explicit-any -- drizzle instances differ by driver
export async function buildEvidence(
  db: any,
  cluster: Cluster,
  now = new Date(),
): Promise<EvidenceFiles> {
  const markets = (await db
    .select()
    .from(schema.markets)
    .orderBy(asc(schema.markets.id))) as (typeof schema.markets.$inferSelect)[];
  // Markets settled through `dev-touch` (devnet test tool): labelled, never passed off as a real touch.
  const manual = new Set(
    (
      (await db
        .select({ marketId: schema.touchProofs.marketId })
        .from(schema.touchProofs)
        .where(eq(schema.touchProofs.pythFeedId, 'manual-devnet-test'))) as { marketId: number }[]
    ).map((r) => Number(r.marketId)),
  );
  const result = (m: typeof schema.markets.$inferSelect) =>
    `${m.outcome ?? m.status}${manual.has(Number(m.id)) ? ' (manual devnet test)' : ''}`;
  const covers = (await db
    .select({ c: schema.covers, m: schema.markets })
    .from(schema.covers)
    .innerJoin(schema.markets, eq(schema.covers.marketId, schema.markets.id))
    .orderBy(asc(schema.covers.id))) as {
    c: typeof schema.covers.$inferSelect;
    m: typeof schema.markets.$inferSelect;
  }[];
  // Public numbers exclude Cushn's own wallets (D-6), same as /stats.
  const [stats] = (await db.select().from(schema.stats)) as {
    users: number | null;
    covers: number | null;
    volumeUsdc: string | null;
    feesUsdc: string | null;
    payoutsUsdc: string | null;
  }[];
  const s = {
    users: Number(stats?.users ?? 0),
    covers: Number(stats?.covers ?? 0),
    volumeUsdc: Number(stats?.volumeUsdc ?? 0).toFixed(6),
    feesUsdc: Number(stats?.feesUsdc ?? 0).toFixed(6),
    payoutsUsdc: Number(stats?.payoutsUsdc ?? 0).toFixed(6),
  };

  const label = (m: typeof schema.markets.$inferSelect) =>
    `${m.asset} ${m.direction === 'down' ? 'below' : 'above'} $${Number(m.strike).toFixed(2)}`;

  const marketsCsv = csv([
    [
      'market',
      'pubkey',
      'end_utc',
      'seed_usdc',
      'status',
      'outcome',
      'touch',
      'create_tx',
      'resolve_tx',
      'reclaimed_usdc',
      'reclaim_tx',
      'create_url',
      'resolve_url',
      'reclaim_url',
    ],
    ...markets.map((m) => [
      label(m),
      m.pubkey,
      m.endTs,
      m.seedUsdc,
      m.status,
      m.outcome,
      manual.has(Number(m.id)) ? 'manual devnet test' : '',
      m.createTx,
      m.resolveTx,
      m.reclaimedUsdc,
      m.reclaimTx,
      explorerTx(m.createTx, cluster),
      m.resolveTx ? explorerTx(m.resolveTx, cluster) : '',
      m.reclaimTx ? explorerTx(m.reclaimTx, cluster) : '',
    ]),
  ]);
  const coversCsv = csv([
    [
      'market',
      'wallet',
      'cover_usdc_if_hit',
      'cost_usdc',
      'fee_usdc',
      'status',
      'internal',
      'bought_utc',
      'buy_tx',
      'redeem_tx',
      'buy_url',
      'redeem_url',
    ],
    ...covers.map(({ c, m }) => [
      label(m),
      c.wallet,
      c.tokens,
      c.costUsdc,
      c.feeUsdc,
      c.status,
      c.isInternal ? 'yes' : 'no',
      c.createdAt,
      c.buyTx,
      c.redeemTx,
      explorerTx(c.buyTx, cluster),
      c.redeemTx ? explorerTx(c.redeemTx, cluster) : '',
    ]),
  ]);

  const resolved = markets.filter((m) => m.resolveTx);
  const redeemed = covers.filter(({ c }) => c.redeemTx);
  const reclaimed = markets.filter((m) => m.reclaimTx);
  const seeded = markets.reduce((a, m) => a + Number(m.seedUsdc), 0);
  const back = reclaimed.reduce((a, m) => a + Number(m.reclaimedUsdc ?? 0), 0);
  const link = (text: string, url: string) => `[${text}](${url})`;
  const short = (sig: string) => `${sig.slice(0, 6)}…${sig.slice(-4)}`;
  const summary = [
    `# Cushn evidence · ${cluster} · ${now.toISOString().slice(0, 10)}`,
    '',
    `Exported ${now.toISOString()} from the worker database by \`pnpm --filter worker evidence\`.`,
    "Every signature below links to Solana Explorer. Totals exclude Cushn's own test wallets (same rule as the public `/stats` page).",
    cluster === 'devnet'
      ? '\n> Devnet: test money only (mUSDC has no value). Markets marked "manual devnet test" were touched with the `dev-touch` test tool, not by a real price move; their proof pages say so.'
      : '',
    '',
    '## Totals',
    '',
    '| Traders | Covers | Volume | Fees | Paid out |',
    '|---|---|---|---|---|',
    `| ${s.users} | ${s.covers} | ${usd(s.volumeUsdc)} | ${usd(s.feesUsdc)} | ${usd(s.payoutsUsdc)} |`,
    '',
    `All rows (including Cushn's own wallets): ${markets.length} markets created, ${resolved.length} resolved, ${covers.length} covers bought, ${redeemed.length} redeemed.`,
    '',
    `Cushn's money: ${usd(seeded)} seeded into ${markets.length} markets; ${usd(back)} claimed back from ${reclaimed.length} resolved markets after settlement.`,
    '',
    '## Markets',
    '',
    '| Market | Ends (UTC) | Result | Created | Resolved | Claimed back |',
    '|---|---|---|---|---|---|',
    ...markets.map(
      (m) =>
        `| ${link(label(m), explorerAddress(m.pubkey, cluster))} | ${m.endTs.toISOString().slice(0, 16).replace('T', ' ')} | ${result(m)} | ${link(short(m.createTx), explorerTx(m.createTx, cluster))} | ${m.resolveTx ? link(short(m.resolveTx), explorerTx(m.resolveTx, cluster)) : '—'} | ${m.reclaimTx ? link(usd(m.reclaimedUsdc), explorerTx(m.reclaimTx, cluster)) : '—'} |`,
    ),
    '',
    '## Covers',
    '',
    '| Market | Wallet | Cover | Paid | Status | Bought | Redeemed |',
    '|---|---|---|---|---|---|---|',
    ...covers.map(
      ({ c, m }) =>
        `| ${label(m)} | ${short(c.wallet)}${c.isInternal ? ' (Cushn)' : ''} | ${usd(c.tokens)} | ${usd(c.costUsdc)} | ${c.status} | ${link(short(c.buyTx), explorerTx(c.buyTx, cluster))} | ${c.redeemTx ? link(short(c.redeemTx), explorerTx(c.redeemTx, cluster)) : '—'} |`,
    ),
    '',
  ].join('\n');

  return {
    'summary.md': summary,
    'markets.csv': marketsCsv,
    'covers.csv': coversCsv,
    'stats.json': JSON.stringify({ cluster, exportedAt: now.toISOString(), ...s }, null, 2) + '\n',
  };
}

/** The repo root (where pnpm-workspace.yaml lives), from the worker's folder. */
function repoRoot(): string {
  for (const dir of [process.cwd(), resolve(process.cwd(), '..'), resolve(process.cwd(), '../..')])
    if (existsSync(join(dir, 'pnpm-workspace.yaml'))) return dir;
  throw new Error('Run this from the Cushn repo (pnpm-workspace.yaml not found)');
}

async function main() {
  const env = readEnv();
  const { db, pool } = createDb(env.databaseUrl);
  try {
    const now = new Date();
    const files = await buildEvidence(db, env.cluster, now);
    const dir = join(repoRoot(), 'evidence', `${env.cluster}-${now.toISOString().slice(0, 10)}`);
    mkdirSync(dir, { recursive: true });
    for (const [name, text] of Object.entries(files)) writeFileSync(join(dir, name), text);
    const s = JSON.parse(files['stats.json']) as { users: number; covers: number };
    console.log(`Wrote ${Object.keys(files).length} files to ${dir}`);
    console.log(
      `  ${s.users} traders · ${s.covers} covers (open summary.md to see every signature)`,
    );
  } finally {
    await pool.end();
  }
}

if (process.argv[1]?.endsWith('evidence.ts')) {
  main().catch((e) => {
    console.error('evidence failed:', errorText(e));
    process.exit(1);
  });
}
