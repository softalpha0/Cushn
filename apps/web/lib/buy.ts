import { Connection, Transaction } from '@solana/web3.js';

/**
 * Buy flow helpers (F-04, S-05/S-06). The server prepares an unsigned transaction; the wallet
 * only signs (signTransaction); we send it to the markets cluster ourselves, because a wallet's
 * own send would use whatever network the wallet is set to.
 */
const RPC = process.env.NEXT_PUBLIC_MARKETS_RPC_URL ?? 'https://api.devnet.solana.com';
let connection: Connection | null = null;
export const marketsConnection = () => (connection ??= new Connection(RPC, 'confirmed'));

export interface BuyQuote {
  usdcInRaw: string;
  feeRaw: string;
  minYesRaw: string;
  tokens: number;
  endTs: number;
  quotedAt: number;
}

export type PrepareResult =
  | { ok: true; quote: BuyQuote; feeLamports: number; tx?: string }
  | { ok: false; code: string; message: string; extra: Record<string, string> };

export async function prepareBuy(p: {
  market: string;
  tokens: number;
  wallet: string;
  shownUsdcInRaw?: string;
  dryRun?: boolean;
}): Promise<PrepareResult> {
  const res = await fetch('/api/buy-tx', {
    method: 'POST',
    headers: { 'content-type': 'application/json' },
    body: JSON.stringify(p),
  });
  const body = (await res.json().catch(() => null)) as
    | { quote: BuyQuote; feeLamports: number; tx?: string }
    | { error: { code: string; message: string; [k: string]: unknown } }
    | null;
  if (!res.ok || !body || 'error' in body) {
    const e = body && 'error' in body ? body.error : { code: 'BUY_UNAVAILABLE', message: '' };
    const { code, message, ...rest } = e;
    return {
      ok: false,
      code,
      message,
      extra: Object.fromEntries(Object.entries(rest).map(([k, v]) => [k, String(v)])),
    };
  }
  return { ok: true, ...body };
}

/** Sign with the wallet and send to the markets cluster. Returns the signature. */
export async function signAndSend(
  txBase64: string,
  signTransaction: (tx: Transaction) => Promise<Transaction>,
): Promise<string> {
  const tx = Transaction.from(Uint8Array.from(atob(txBase64), (c) => c.charCodeAt(0)));
  const signed = await signTransaction(tx);
  return marketsConnection().sendRawTransaction(signed.serialize(), { maxRetries: 3 });
}

export type TxState = 'pending' | 'success' | 'failure' | 'timeout';

/** One status check: confirmed/finalized → success, an error → failure, else still pending. */
export async function checkSignature(signature: string): Promise<TxState> {
  const { value } = await marketsConnection().getSignatureStatuses([signature], {
    searchTransactionHistory: true,
  });
  const st = value[0];
  if (!st) return 'pending';
  if (st.err) return 'failure';
  return st.confirmationStatus === 'confirmed' || st.confirmationStatus === 'finalized'
    ? 'success'
    : 'pending';
}

/** S-06: the pending signature survives a page refresh (session storage). */
const KEY = 'cushn.pendingBuy';
export interface PendingBuy {
  signature: string;
  /** Market address, for "View cover" (S-08). */
  market?: string;
  sentAt: number;
  asset: string;
  strike: string;
  endTs: number;
  payout: string;
}
export function savePending(p: PendingBuy) {
  try {
    sessionStorage.setItem(KEY, JSON.stringify(p));
  } catch {
    /* storage unavailable: refresh won't resume, the buy still goes through */
  }
}
export function loadPending(): PendingBuy | null {
  try {
    const raw = sessionStorage.getItem(KEY);
    return raw ? (JSON.parse(raw) as PendingBuy) : null;
  } catch {
    return null;
  }
}
export function clearPending() {
  try {
    sessionStorage.removeItem(KEY);
  } catch {
    /* ignore */
  }
}

/** F-17 / AC-18: the disclosure is accepted once per wallet, on this device. */
const disclosureKey = (wallet: string) => `cushn.disclosure.v1.${wallet}`;
export function hasAcceptedDisclosure(wallet: string): boolean {
  try {
    return localStorage.getItem(disclosureKey(wallet)) === '1';
  } catch {
    return false;
  }
}
export function acceptDisclosure(wallet: string) {
  try {
    localStorage.setItem(disclosureKey(wallet), '1');
  } catch {
    /* ignore */
  }
}

export const explorerTx = (
  signature: string,
  cluster = process.env.NEXT_PUBLIC_MARKETS_CLUSTER ?? 'devnet',
) =>
  `https://explorer.solana.com/tx/${signature}${cluster === 'mainnet-beta' ? '' : `?cluster=${cluster}`}`;

/** Wall-clock milliseconds (kept out of components so the React purity lint stays happy in handlers). */
export const nowMs = () => Date.now();
