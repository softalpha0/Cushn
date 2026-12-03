'use client';

import { type WalletError, WalletReadyState } from '@solana/wallet-adapter-base';
import { ConnectionProvider, WalletProvider, useWallet } from '@solana/wallet-adapter-react';
import { usePathname, useRouter } from 'next/navigation';
import { type ReactNode, useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { useToast } from '@/components/ui/Toast';
import { t } from '@/lib/copy';
import { ConnectSheet, isRejection } from './ConnectSheet';
import { MARKETS_RPC_URL } from './config';
import { WalletLiteContext } from './walletContext';

const isMobile = () =>
  typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

function ConnectHost({
  open,
  setOpen,
  openOnMount,
  children,
}: {
  open: boolean;
  setOpen: (v: boolean) => void;
  openOnMount: boolean;
  children: ReactNode;
}) {
  const { wallets, select, connected } = useWallet();
  const [session, setSession] = useState(0); // new key per opening = fresh sheet state
  const router = useRouter();
  const pathname = usePathname();

  const openSheet = useCallback(() => {
    // Inside a wallet's own browser (one injected wallet on a phone): connect in one tap (DESIGN S-02).
    const installed = wallets.filter((w) => w.readyState === WalletReadyState.Installed);
    const only = installed[0];
    if (isMobile() && installed.length === 1 && only) select(only.adapter.name); // autoConnect connects it
    setSession((n) => n + 1);
    setOpen(true);
  }, [wallets, select, setOpen]);

  // The landing page loads this layer when "Connect" is tapped: open the sheet once it's here.
  const opened = useRef(false);
  useEffect(() => {
    if (openOnMount && !opened.current) {
      opened.current = true;
      openSheet();
    }
  }, [openOnMount, openSheet]);

  const onConnected = useCallback(() => {
    setOpen(false);
    if (pathname === '/') router.push('/positions');
  }, [pathname, router, setOpen]);

  const lite = useMemo(() => ({ connected, openConnect: openSheet }), [connected, openSheet]);

  return (
    <WalletLiteContext.Provider value={lite}>
      {children}
      <ConnectSheet
        key={session}
        open={open}
        onClose={() => setOpen(false)}
        onConnected={onConnected}
      />
    </WalletLiteContext.Provider>
  );
}

/**
 * Wallet + network context. Wallets that follow the Wallet Standard (Phantom, Solflare,
 * Backpack) are found automatically; the Mobile Wallet Adapter is added on Android by the
 * library. `autoConnect` reconnects the last wallet after a refresh.
 * Wraps the app routes ((app)/layout); the landing page loads it on demand (<LandingWallet>),
 * so first-time visitors don't download the Solana libraries before they tap Connect.
 */
export function WalletLayer({
  openOnMount = false,
  children,
}: {
  openOnMount?: boolean;
  children: ReactNode;
}) {
  const toast = useToast();
  const [open, setOpen] = useState(false);
  const openRef = useRef(open);
  useEffect(() => {
    openRef.current = open;
  }, [open]);
  const wallets = useMemo(() => [], []);

  // One place for wallet errors. Only while the sheet is open: a silent reconnect that fails on
  // page load shouldn't pop up an error the trader didn't cause.
  const onError = useCallback(
    (err: WalletError) => {
      if (!openRef.current) return;
      toast(isRejection(err) ? t('error.E-01') : t('error.generic'), 'error');
    },
    [toast],
  );

  return (
    <ConnectionProvider endpoint={MARKETS_RPC_URL}>
      <WalletProvider wallets={wallets} autoConnect onError={onError}>
        <ConnectHost open={open} setOpen={setOpen} openOnMount={openOnMount}>
          {children}
        </ConnectHost>
      </WalletProvider>
    </ConnectionProvider>
  );
}
