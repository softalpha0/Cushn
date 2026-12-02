/**
 * Where cover markets live (TDD §19.1-19.2). Devnet until Feature 19.
 * Only NEXT_PUBLIC_* values reach the browser; none may contain an API key (TDD §9.3).
 */
export const MARKETS_CLUSTER = (process.env.NEXT_PUBLIC_MARKETS_CLUSTER ?? 'devnet') as
  'devnet' | 'mainnet-beta';
export const MARKETS_RPC_URL =
  process.env.NEXT_PUBLIC_MARKETS_RPC_URL || 'https://api.devnet.solana.com';

export function explorerAddressUrl(address: string): string {
  const suffix = MARKETS_CLUSTER === 'mainnet-beta' ? '' : `?cluster=${MARKETS_CLUSTER}`;
  return `https://explorer.solana.com/address/${address}${suffix}`;
}

/** Official Phantom download page (checked Dec 2: phantom.com/download returns 200). */
export const PHANTOM_DOWNLOAD_URL = 'https://phantom.com/download';
