import type { Asset, Direction } from 'core';

/** Browser calls to the worker API (TDD §12). The worker URL is public; no secrets here. */
export const WORKER_URL = process.env.NEXT_PUBLIC_WORKER_URL ?? 'http://localhost:4000';

export interface WorkerConfig {
  buyingPaused: boolean;
  caps: { short: number; long: number; walletMarket: number };
  lengths: string[];
  cluster: string;
  newMarkets: { today: number; limit: number } | null;
  /** E-15: a market ended more than 5 minutes ago and isn't settled yet. */
  resolvingLate?: boolean;
}

export interface MarketView {
  pubkey: string;
  asset: Asset;
  direction: Direction;
  strike: string;
  endTs: number;
  status: string;
  seedUsdc: string;
}

export interface WorkerErrorBody {
  error: { code: string; message: string; retryAfter?: number; [k: string]: unknown };
}

export class WorkerError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
    readonly retryAfter?: number,
  ) {
    super(message);
  }
}

async function call<T>(path: string, init?: RequestInit): Promise<T> {
  const res = await fetch(`${WORKER_URL}${path}`, init);
  const body = (await res.json().catch(() => null)) as T | WorkerErrorBody | null;
  if (!res.ok) {
    const e = (body as WorkerErrorBody | null)?.error;
    throw new WorkerError(
      res.status,
      e?.code ?? 'HTTP_ERROR',
      e?.message ?? `HTTP ${res.status}`,
      e?.retryAfter,
    );
  }
  return body as T;
}

export const fetchConfig = () => call<WorkerConfig>('/config');

/** Feature 26: open cover against Cushn's limits (USDC paid if every open cover hits). */
export interface Exposure {
  capSide: number;
  capTotal: number;
  totalRaw: string;
  sides: { asset: Asset; direction: Direction; openRaw: string }[];
  /** With asset + direction: the most cover that side can still take, in whole USDC. */
  roomTokens?: number;
  /** Feature 28: open cover per untouched market, for the hedge plan. */
  markets?: { asset: Asset; direction: Direction; strikeRaw: string; openRaw: string }[];
}
export const fetchExposure = (asset?: Asset, direction?: Direction) =>
  call<Exposure>(
    asset && direction ? `/exposure?asset=${asset}&direction=${direction}` : '/exposure',
  );
export const fetchMarkets = (asset: Asset, direction: Direction) =>
  call<MarketView[]>(`/markets?asset=${asset}&direction=${direction}`);

function toBase64(bytes: Uint8Array): string {
  let s = '';
  for (const b of bytes) s += String.fromCharCode(b);
  return btoa(s);
}

/** Signed get-or-create (TDD §15): nonce → wallet signs "Cushn request: <nonce>" → POST. */
export async function requestMarket(p: {
  wallet: string;
  signMessage: (m: Uint8Array) => Promise<Uint8Array>;
  asset: Asset;
  direction: Direction;
  strike: string;
  expiry: number;
}): Promise<{ status: 'ready' | 'creating'; pubkey: string }> {
  const { nonce } = await call<{ nonce: string }>(`/auth/nonce?wallet=${p.wallet}`);
  const signature = await p.signMessage(new TextEncoder().encode(`Cushn request: ${nonce}`));
  return call('/markets/request', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify({
      asset: p.asset,
      direction: p.direction,
      strike: p.strike,
      expiry: p.expiry,
      wallet: p.wallet,
      nonce,
      signature: toBase64(signature),
    }),
  });
}

/** Nonce → wallet signs "Cushn request: <nonce>" → the signed fields for a POST (TDD §15). */
async function signedFields(wallet: string, signMessage: (m: Uint8Array) => Promise<Uint8Array>) {
  const { nonce } = await call<{ nonce: string }>(`/auth/nonce?wallet=${wallet}`);
  const signature = await signMessage(new TextEncoder().encode(`Cushn request: ${nonce}`));
  return { wallet, nonce, signature: toBase64(signature) };
}
const postJson = <T>(path: string, body: object) =>
  call<T>(path, {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(body),
  });

/** Telegram alerts (Feature 20, S-12). */
export const fetchAlertStatus = (wallet: string) =>
  call<{ enabled: boolean; linked: boolean }>(`/alerts/status?wallet=${wallet}`);
export async function telegramLink(
  wallet: string,
  signMessage: (m: Uint8Array) => Promise<Uint8Array>,
): Promise<string> {
  const r = await postJson<{ deepLink: string }>(
    '/alerts/link-code',
    await signedFields(wallet, signMessage),
  );
  return r.deepLink;
}
export async function telegramUnlink(
  wallet: string,
  signMessage: (m: Uint8Array) => Promise<Uint8Array>,
): Promise<void> {
  await postJson('/alerts/unlink', await signedFields(wallet, signMessage));
}

/** GET /covers?wallet= (one entry per market; raw 6-dp amounts as strings). */
export interface CoverView {
  market: {
    pubkey: string;
    asset: Asset;
    direction: Direction;
    strike: string;
    endTs: number;
    status: string;
    outcome: 'yes' | 'no' | null;
  };
  status: 'live' | 'touched' | 'resolving' | 'ready' | 'redeemed' | 'expired';
  tokensRaw: string;
  costRaw: string;
  feeRaw: string;
  buys: { tx: string; tokensRaw: string; costRaw: string; at: number }[];
}
export const fetchCovers = (wallet: string) => call<CoverView[]>(`/covers?wallet=${wallet}`);

/** GET /proof/:pubkey (S-09). */
export interface ProofView {
  market: {
    pubkey: string;
    asset: Asset;
    direction: Direction;
    strike: string;
    startTs: number;
    endTs: number;
    status: string;
    outcome: 'yes' | 'no' | null;
    createTx: string;
    resolveTx: string | null;
  };
  rule: {
    maxConfBps: number;
    maxAgeSecs: number;
    feedSource: 'pyth' | 'pyth-onchain' | 'manual-devnet-test';
  };
  touched: boolean;
  proof: {
    feedId: string;
    price: string;
    conf: string;
    publishTime: number;
    rawUpdateHex: string;
  } | null;
}
export const fetchProof = (pubkey: string) => call<ProofView>(`/proof/${pubkey}`);

/** GET /stats (S-10, S-01): real traders only (D-6). */
export interface StatsView {
  users: number;
  covers: number;
  volumeRaw: string;
  feesRaw: string;
  payoutsRaw: string;
  recent: {
    pubkey: string;
    asset: Asset;
    direction: Direction;
    strike: string;
    endTs: number;
    outcome: 'yes' | 'no';
  }[];
  /** Feature 23 (F-21): Cushn's money. Optional so an older worker doesn't break the page. */
  reserves?: {
    seededRaw: string;
    seededMarkets: number;
    atRiskRaw: string;
    atRiskMarkets: number;
    reclaimedRaw: string;
    reclaimedMarkets: number;
  };
  /** Feature 25 (F-23): markets open to new cover now, soonest end first. Optional for older workers. */
  live?: {
    pubkey: string;
    asset: Asset;
    direction: Direction;
    strike: string;
    endTs: number;
    covers: number;
    tokensRaw: string;
  }[];
  updatedAt: number;
}
export const fetchStats = () => call<StatsView>('/stats');
