'use client';

import { type WalletError, WalletReadyState } from '@solana/wallet-adapter-base';
import { ConnectionProvider, WalletProvider, useWallet } from '@solana/wallet-adapter-react';
import { usePathname, useRouter } from 'next/navigation';
import {
  type ReactNode,
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useRef,
  useState,
} from 'react';
import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { ToastProvider, useToast } from '@/components/ui/Toast';
import { t } from '@/lib/copy';
import { ConnectSheet, isRejection } from './ConnectSheet';
import { MARKETS_RPC_URL } from './config';

/** Opens S-02. After connecting from the landing page the trader goes to /positions (UF-01). */
const ConnectContext = createContext<(() => void) | null>(null);

export function useConnectSheet() {
  const open = useContext(ConnectContext);
  if (!open) throw new Error('useConnectSheet must be used inside <WalletProviders>');
  return open;
}

const isMobile = () =>
  typeof navigator !== 'undefined' && /Android|iPhone|iPad|iPod/i.test(navigator.userAgent);

function ConnectHost({
  open,
  setOpen,
  children,
}: {
  open: boolean;
  setOpen: (v: boolean) => void;
  children: ReactNode;
}) {
  const { wallets, select } = useWallet();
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

  const onConnected = useCallback(() => {
    setOpen(false);
    if (pathname === '/') router.push('/positions');
  }, [pathname, router, setOpen]);

  return (
    <ConnectContext.Provider value={openSheet}>
      {children}
      <ConnectSheet
        key={session}
        open={open}
        onClose={() => setOpen(false)}
        onConnected={onConnected}
      />
    </ConnectContext.Provider>
  );
}

function WalletLayer({ children }: { children: ReactNode }) {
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
        <ConnectHost open={open} setOpen={setOpen}>
          {children}
        </ConnectHost>
      </WalletProvider>
    </ConnectionProvider>
  );
}

/**
 * Wallet + network context for the whole app. Wallets that follow the Wallet Standard
 * (Phantom, Solflare, Backpack) are found automatically; the Mobile Wallet Adapter is added on
 * Android by the library. `autoConnect` reconnects the last wallet after a refresh.
 */
export function WalletProviders({ children }: { children: ReactNode }) {
  // One query cache per browser tab (TDD §9.2: TanStack Query for server state).
  const [queryClient] = useState(
    () =>
      new QueryClient({ defaultOptions: { queries: { retry: 2, refetchOnWindowFocus: true } } }),
  );
  return (
    <QueryClientProvider client={queryClient}>
      <ToastProvider>
        <WalletLayer>{children}</WalletLayer>
      </ToastProvider>
    </QueryClientProvider>
  );
}
