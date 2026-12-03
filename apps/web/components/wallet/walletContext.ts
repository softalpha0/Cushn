'use client';

import { createContext, useContext } from 'react';

/**
 * The small slice of wallet state the header button and landing CTA need. Kept apart from the
 * wallet adapter so the landing page can render without loading the Solana libraries (Lighthouse,
 * TDD §16 "Lighthouse mobile ≥ 90"). Provided by <WalletLayer> (full) or <LandingWallet> (light).
 */
export interface WalletLite {
  connected: boolean;
  /** Opens S-02. On the landing page this first loads the wallet libraries. */
  openConnect: () => void;
}

export const WalletLiteContext = createContext<WalletLite | null>(null);

export function useWalletLite(): WalletLite {
  const value = useContext(WalletLiteContext);
  if (!value) throw new Error('useWalletLite must be used inside <WalletLayer> or <LandingWallet>');
  return value;
}

/** Opens S-02. After connecting from the landing page the trader goes to /positions (UF-01). */
export function useConnectSheet(): () => void {
  return useWalletLite().openConnect;
}
