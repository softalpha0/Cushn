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
  /** Market-authority keypair (JSON or file path). Unset → keeper disabled. Secret: never logged. */
  authorityKeypair: string | null;
  /** Cushn-owned wallets (D-6): their covers are marked internal and left out of stats. */
  internalWallets: Set<string>;
  /** Optional Pyth Hermes key (paid since Dec 2026). Secret: never logged. */
  pythApiKey: string | null;
  pythHermesUrl: string;
  /** Solana mainnet RPC for reading Pyth price accounts (Q-16 B). Pyth prices live on mainnet. */
  pythRpcUrl: string;
  /** Telegram bot token (Feature 20). Unset → alerts off. Secret: never logged. */
  telegramBotToken: string | null;
  /** The web app's public address, for links in alerts (defaults to the first allowed origin). */
  appUrl: string;
}

export function readEnv(env: NodeJS.ProcessEnv = process.env): WorkerEnv {
  const databaseUrl = env.DATABASE_URL;
  if (!databaseUrl) throw new Error('DATABASE_URL is not set');
  const cluster = (env.MARKETS_CLUSTER ?? 'devnet') as WorkerEnv['cluster'];
  if (cluster !== 'devnet' && cluster !== 'mainnet-beta')
    throw new Error(`MARKETS_CLUSTER must be devnet or mainnet-beta`);
  const rpcUrl = env.RPC_URL || (cluster === 'devnet' ? 'https://api.devnet.solana.com' : '');
  if (!rpcUrl) throw new Error('RPC_URL is required on mainnet');
  const allowedOrigins = (env.ALLOWED_ORIGINS ?? 'http://localhost:3000')
    .split(',')
    .map((s) => s.trim())
    .filter(Boolean);
  return {
    port: Number(env.PORT ?? 4000),
    databaseUrl,
    cluster,
    rpcUrl,
    allowedOrigins,
    telegramBotToken: env.TELEGRAM_BOT_TOKEN?.trim() || null,
    appUrl: publicAppUrl(env.PUBLIC_APP_URL, allowedOrigins),
    authorityKeypair: readAuthority(env, cluster),
    pythApiKey: env.PYTH_API_KEY?.trim() || null,
    pythHermesUrl: env.PYTH_HERMES_URL?.trim() || 'https://pyth.dourolabs.app/hermes',
    pythRpcUrl:
      env.PYTH_RPC_URL?.trim() ||
      (cluster === 'mainnet-beta' && env.RPC_URL
        ? env.RPC_URL
        : 'https://api.mainnet-beta.solana.com'),
    internalWallets: new Set(
      (env.INTERNAL_WALLETS ?? '')
        .split(',')
        .map((s) => s.trim())
        .filter(Boolean),
    ),
  };
}

/**
 * Links in Telegram alerts (Feature 20). PUBLIC_APP_URL if set, else the first allowed origin that
 * isn't localhost (bug 10: Render's list starts with localhost, so alerts linked to localhost:3000).
 */
export function publicAppUrl(explicit: string | undefined, origins: string[]): string {
  const pick =
    explicit?.trim() ||
    origins.find((o) => !/^https?:\/\/(localhost|127\.0\.0\.1)(:|\/|$)/.test(o)) ||
    origins[0] ||
    'http://localhost:3000';
  return pick.replace(/\/$/, '');
}

/**
 * Mainnet market creation spends real SOL/USDC, so it also needs ALLOW_MAINNET_KEEPER=yes
 * (project rule: ask before spending real money; switched on for Feature 19 only).
 */
function readAuthority(env: NodeJS.ProcessEnv, cluster: WorkerEnv['cluster']): string | null {
  const value = env.AUTHORITY_KEYPAIR?.trim();
  if (!value) return null;
  if (cluster === 'mainnet-beta' && env.ALLOW_MAINNET_KEEPER !== 'yes') return null;
  return value;
}
