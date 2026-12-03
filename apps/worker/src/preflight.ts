import { Connection, PublicKey } from '@solana/web3.js';
import { createDb } from 'db';
import { readBuyingPaused, readLimits, type Limits } from './admin';
import { errorText } from './cli-error';
import { readEnv, type WorkerEnv } from './env';
import { MIN_LAMPORTS } from './keeper';

/**
 * Readiness check (Feature 19), read-only: no transactions, nothing spent, nothing changed.
 *   pnpm --filter worker preflight
 * Run it with the settings the worker will use (apps/worker/.env, or the same values as Render).
 * Prints one line per check: OK, WARN (works, but look at it) or FAIL (fix before going live).
 */

export type Level = 'OK' | 'WARN' | 'FAIL';
export interface Check {
  level: Level;
  name: string;
  detail: string;
}

export interface PreflightDeps {
  cluster: WorkerEnv['cluster'];
  /** The value of ALLOW_MAINNET_KEEPER. */
  allowMainnetKeeper: string | undefined;
  /** AUTHORITY_KEYPAIR is set at all (even if mainnet isn't allowed yet). */
  authoritySet: boolean;
  rpcSlot: () => Promise<number>;
  /** One getSignaturesForAddress call: proves the RPC keeps transaction history (bug 9). */
  rpcHistory: () => Promise<number>;
  pythSlot: () => Promise<number>;
  limits: () => Promise<Limits & { defaultsFor: string | null }>;
  paused: () => Promise<boolean>;
  /** null when no authority is set. */
  balances: (() => Promise<{ address: string; lamports: number; usdcRaw: bigint }>) | null;
}

// The root cause, not Drizzle's "Failed query: …" wrapper (bug 4).
const errText = (e: unknown) => {
  let err: unknown = e;
  while (err instanceof Error && err.cause) err = err.cause;
  return (err instanceof Error ? err.message : String(err)).slice(0, 160);
};

export async function runPreflight(d: PreflightDeps): Promise<Check[]> {
  const out: Check[] = [];
  const add = (level: Level, name: string, detail: string) => out.push({ level, name, detail });
  const mainnet = d.cluster === 'mainnet-beta';

  add('OK', 'cluster', d.cluster);

  try {
    add('OK', 'markets RPC', `answers (slot ${await d.rpcSlot()})`);
  } catch (e) {
    add('FAIL', 'markets RPC', `RPC_URL does not answer: ${errText(e)}`);
  }
  try {
    await d.rpcHistory();
    add('OK', 'transaction history', 'RPC_URL serves getSignaturesForAddress (indexer works)');
  } catch (e) {
    add(
      'FAIL',
      'transaction history',
      `RPC_URL can't serve history, so the indexer won't see buys: ${errText(e)}`,
    );
  }
  try {
    add('OK', 'Pyth RPC', `answers (slot ${await d.pythSlot()})`);
  } catch (e) {
    add('FAIL', 'Pyth RPC', `PYTH_RPC_URL does not answer, so markets can't settle: ${errText(e)}`);
  }

  let limits: (Limits & { defaultsFor: string | null }) | null = null;
  try {
    limits = await d.limits();
    add('OK', 'database', 'reachable');
  } catch (e) {
    add('FAIL', 'database', `DATABASE_URL not reachable: ${errText(e)}`);
  }
  if (limits) {
    if (limits.defaultsFor && limits.defaultsFor !== d.cluster)
      add(
        'FAIL',
        'database cluster',
        `this database was set up for ${limits.defaultsFor}; use a separate database for ${d.cluster}`,
      );
    else
      add(
        'OK',
        'database cluster',
        limits.defaultsFor ?? 'not set yet (set on first worker start)',
      );
    add(
      mainnet && limits.defaultsFor !== 'mainnet-beta' ? 'WARN' : 'OK',
      'limits',
      `seed $${limits.seedUsdc} · ${limits.maxNewMarketsPerDay} markets/day · cover cap $${limits.capShort} (≤ 24 h) / $${limits.capLong} (7–30 d) · $${limits.capWalletMkt} per wallet per market` +
        (mainnet ? ' (check these are the decided mainnet numbers: admin limits)' : ''),
    );
  }

  try {
    const paused = await d.paused();
    add(
      paused ? 'WARN' : 'OK',
      'kill switch',
      paused ? 'buying is PAUSED' : 'buying is on (admin pause works the same on every cluster)',
    );
  } catch {
    /* database failure already reported */
  }

  if (!d.authoritySet)
    add(mainnet ? 'FAIL' : 'WARN', 'keeper', 'AUTHORITY_KEYPAIR not set: no new markets');
  else if (mainnet && d.allowMainnetKeeper !== 'yes')
    add('FAIL', 'keeper', 'ALLOW_MAINNET_KEEPER is not "yes": the keeper stays off on mainnet');
  else add('OK', 'keeper', 'enabled');

  if (d.balances) {
    try {
      const b = await d.balances();
      const sol = b.lamports / 1e9;
      const usdc = Number(b.usdcRaw) / 1e6;
      add(
        b.lamports < MIN_LAMPORTS ? 'FAIL' : 'OK',
        'keeper SOL',
        `${sol.toFixed(4)} SOL at ${b.address} (needs ≥ ${MIN_LAMPORTS / 1e9})`,
      );
      if (limits) {
        const seed = Number(limits.seedUsdc);
        const markets = Math.floor(usdc / seed);
        add(
          markets < 1 ? 'FAIL' : 'OK',
          'keeper USDC',
          `$${usdc.toFixed(2)}: enough to seed ${markets} market${markets === 1 ? '' : 's'} at $${seed}`,
        );
      }
    } catch (e) {
      add('FAIL', 'keeper balance', `could not read: ${errText(e)}`);
    }
  }
  return out;
}

export function formatChecks(checks: Check[]): string {
  const lines = checks.map((c) => `${c.level.padEnd(4)}  ${c.name.padEnd(20)} ${c.detail}`);
  const fails = checks.filter((c) => c.level === 'FAIL').length;
  const warns = checks.filter((c) => c.level === 'WARN').length;
  lines.push(
    '',
    fails
      ? `NOT READY: ${fails} to fix${warns ? `, ${warns} to look at` : ''}`
      : warns
        ? `READY, ${warns} to look at`
        : 'READY',
  );
  return lines.join('\n');
}

async function rpcCall(url: string, method: string, params: unknown[] = []) {
  const res = await fetch(url, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({ jsonrpc: '2.0', id: 1, method, params }),
  });
  const body = (await res.json()) as { result?: unknown; error?: { message: string } };
  if (body.error) throw new Error(body.error.message);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  return body.result;
}

async function main() {
  // Loaded here, not at the top: the Anchor SDK can't be imported by tests.
  const { CushnPmAmm, PM_AMM_PROGRAM_ID, clusterConfig } = await import('pm-amm-client');
  const { loadKeypair } = await import('./chain');
  const env = readEnv();
  const { db, pool } = createDb(env.databaseUrl);
  // Read the keypair for its address and balances only, even if mainnet isn't switched on yet.
  const raw = process.env.AUTHORITY_KEYPAIR?.trim();
  try {
    const checks = await runPreflight({
      cluster: env.cluster,
      allowMainnetKeeper: process.env.ALLOW_MAINNET_KEEPER,
      authoritySet: Boolean(raw),
      rpcSlot: async () => Number(await rpcCall(env.rpcUrl, 'getSlot')),
      rpcHistory: async () =>
        (
          (await new Connection(env.rpcUrl).getSignaturesForAddress(PM_AMM_PROGRAM_ID, {
            limit: 1,
          })) as unknown[]
        ).length,
      pythSlot: async () => Number(await rpcCall(env.pythRpcUrl, 'getSlot')),
      limits: () => readLimits(db),
      paused: async () => (await readBuyingPaused(db)).paused,
      balances: raw
        ? async () => {
            const kp = loadKeypair(raw);
            const amm = new CushnPmAmm(clusterConfig(env.cluster, env.rpcUrl), kp);
            const b = await amm.authorityBalances();
            return { address: new PublicKey(kp.publicKey).toBase58(), ...b };
          }
        : null,
    });
    console.log(formatChecks(checks));
    if (checks.some((c) => c.level === 'FAIL')) process.exitCode = 1;
  } finally {
    await pool.end();
  }
}

if (process.argv[1]?.endsWith('preflight.ts')) {
  main().catch((e) => {
    console.error('preflight failed:', errorText(e));
    process.exit(1);
  });
}
