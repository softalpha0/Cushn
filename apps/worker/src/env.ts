/**
 * Worker settings (TDD §19.2). Secrets (DATABASE_URL…) come from the host's environment,
 * never from the repo, and are never logged.
 */
export interface WorkerEnv {
  port: number;
  databaseUrl: string;
  cluster: 'devnet' | 'mainnet-beta';
  rpcUrl: string;
  /** Browser origins allowed to call the API (the web app). */
  allowedOrigins: string[];
}

export function readEnv(env: NodeJS.ProcessEnv = process.env): WorkerEnv {
  const databaseUrl = env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL is not set');
  const cluster = (env.MARKETS_CLUSTER ?? 'devnet') as WorkerEnv['cluster'];
  if (cluster !== 'devnet' && cluster !== 'mainnet-beta')
    throw new Error(`MARKETS_CLUSTER must be devnet or mainnet-beta`);
  const rpcUrl = env.RPC_URL || (cluster === 'devnet' ? 'https://api.devnet.solana.com' : '');
  if (!rpcUrl) throw new Error('RPC_URL is required on mainnet');
  return {
    port: Number(env.PORT ?? 4000),
    databaseUrl,
    cluster,
    rpcUrl,
    allowedOrigins: (env.ALLOWED_ORIGINS ?? 'http://localhost:3000')
      .split(',')
      .map((s) => s.trim())
      .filter(Boolean),
  };
}
