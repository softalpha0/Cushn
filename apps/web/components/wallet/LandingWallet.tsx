'use client';

import { type ReactNode, useCallback, useEffect, useMemo, useState } from 'react';
import type { WalletLayer as WalletLayerType } from './WalletLayer';
import { WalletLiteContext } from './walletContext';

/** wallet-adapter's default storage key for the last connected wallet. */
const REMEMBERED_WALLET_KEY = 'walletName';

/**
 * S-01 wallet context without the up-front cost. First-time visitors see "Connect" (they aren't
 * connected anyway) and the wallet libraries load only when they tap it. A returning visitor
 * with a remembered wallet gets the full layer straight away, so autoConnect shows their address.
 */
export function LandingWallet({ children }: { children: ReactNode }) {
  const [Layer, setLayer] = useState<typeof WalletLayerType | null>(null);
  const [openOnMount, setOpenOnMount] = useState(false);

  const fetchLayer = useCallback(() => {
    void import('./WalletLayer').then((m) => setLayer(() => m.WalletLayer));
  }, []);

  useEffect(() => {
    let remembered = false;
    try {
      remembered = Boolean(localStorage.getItem(REMEMBERED_WALLET_KEY));
    } catch {
      // storage blocked: treat as a first visit
    }
    if (remembered) fetchLayer();
  }, [fetchLayer]);

  const lite = useMemo(
    () => ({
      connected: false,
      openConnect: () => {
        setOpenOnMount(true);
        fetchLayer();
      },
    }),
    [fetchLayer],
  );

  if (Layer) return <Layer openOnMount={openOnMount}>{children}</Layer>;
  return <WalletLiteContext.Provider value={lite}>{children}</WalletLiteContext.Provider>;
}
