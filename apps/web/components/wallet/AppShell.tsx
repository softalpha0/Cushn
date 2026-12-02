'use client';

import { useWallet } from '@solana/wallet-adapter-react';
import Link from 'next/link';
import { usePathname } from 'next/navigation';
import { type ReactNode, useEffect, useRef } from 'react';
import { Wordmark } from '@/components/Wordmark';
import { AppNav, type NavKey } from '@/components/ui/AppNav';
import { Button } from '@/components/ui/Button';
import { t } from '@/lib/copy';
import { WalletButton } from './WalletButton';
import { useConnectSheet } from './WalletProviders';

const NAV_FOR_PATH: [string, NavKey][] = [
  ['/positions', 'positions'],
  ['/cover', 'positions'],
  ['/covers', 'covers'],
  ['/stats', 'stats'],
];

/** Whole path segments only: "/cover/new" → positions, but "/covers" must not match "/cover". */
export function activeNav(pathname: string): NavKey {
  return (
    NAV_FOR_PATH.find(
      ([prefix]) => pathname === prefix || pathname.startsWith(`${prefix}/`),
    )?.[1] ?? 'more'
  );
}

/**
 * App frame (DESIGN Part C §0): header (wordmark · nav on ≥ 768 px · wallet), devnet note,
 * content, bottom tab bar on phones. Wallet-only routes open S-02 when no wallet is connected
 * and stay on the same route after connecting (PRODUCT Part B §3).
 */
export function AppShell({ children }: { children: ReactNode }) {
  const { connected, connecting, wallet } = useWallet();
  const openConnect = useConnectSheet();
  const pathname = usePathname();
  const nav = activeNav(pathname);
  const prompted = useRef(false);

  // No wallet remembered and nothing connecting: ask once to connect.
  useEffect(() => {
    if (!connected && !connecting && !wallet && !prompted.current) {
      prompted.current = true;
      openConnect();
    }
  }, [connected, connecting, wallet, openConnect]);

  return (
    <div className="mx-auto flex min-h-dvh max-w-page flex-col px-4 pb-24 lg:px-6 lg:pb-8 xl:max-w-wide xl:px-8">
      <header className="flex h-16 items-center justify-between gap-4">
        <Link
          href={connected ? '/positions' : '/'}
          aria-label={t('footer.home')}
          className="inline-flex min-h-11 items-center rounded-sm"
        >
          <Wordmark />
        </Link>
        <div className="hidden flex-1 justify-center lg:flex">
          <AppNav active={nav} />
        </div>
        <WalletButton />
      </header>
      <p className="text-small text-faint">{t('network.devnetNote')}</p>
      <main className="flex-1 py-4">
        {connected ? (
          children
        ) : (
          <div className="grid gap-3 py-8">
            <p className="text-muted">{t('connect.body')}</p>
            <div>
              <Button
                loading={connecting}
                loadingLabel={t('connect.waiting')}
                onClick={openConnect}
              >
                {t('landing.cta')}
              </Button>
            </div>
          </div>
        )}
      </main>
      <div className="lg:hidden">
        <AppNav active={nav} />
      </div>
    </div>
  );
}
