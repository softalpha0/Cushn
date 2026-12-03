'use client';

import { WalletReadyState } from '@solana/wallet-adapter-base';
import { type Wallet, useWallet } from '@solana/wallet-adapter-react';
import { LoaderCircle } from 'lucide-react';
import { useEffect, useState } from 'react';
import { BottomSheet } from '@/components/ui/BottomSheet';
import { t } from '@/lib/copy';
import { phantomBrowseUrl, shouldOfferSolflare, solflareBrowseUrl } from '@/lib/solflare';
import { PHANTOM_DOWNLOAD_URL } from './config';

/** The Mobile Wallet Adapter registers itself under this name on Android. */
const MOBILE_WALLET_NAME = 'Mobile Wallet Adapter';

/** True if the user cancelled or rejected in their wallet (E-01). */
export function isRejection(err: unknown): boolean {
  const text =
    `${(err as { name?: string })?.name ?? ''} ${(err as Error)?.message ?? ''}`.toLowerCase();
  return /reject|cancel|declin|denied|closed/.test(text);
}

/**
 * S-02 Connect wallet (DESIGN Part C). Installed wallets first; others under "Other wallets".
 * Rejecting in the wallet keeps the sheet open and shows E-01 (nothing was sent).
 */
export function ConnectSheet({
  open,
  onClose,
  onConnected,
}: {
  open: boolean;
  onClose: () => void;
  onConnected: () => void;
}) {
  const { wallets, wallet, select, connect, connected, connecting } = useWallet();
  // Which wallet the trader tapped. The parent remounts this sheet (new `key`) each time it
  // opens, so this always starts empty.
  const [pending, setPending] = useState<string | null>(null);

  // After select(), the adapter updates `wallet`; then we ask it to connect.
  // Errors are reported once, by the provider's onError (WalletProviders), not here.
  useEffect(() => {
    if (!pending || !wallet || wallet.adapter.name !== pending || connected || connecting) return;
    connect().catch(() => setPending(null));
  }, [pending, wallet, connected, connecting, connect]);

  // Success: the sheet is open and a wallet is now connected (also covers one-tap connect).
  useEffect(() => {
    if (open && connected) onConnected();
  }, [open, connected, onConnected]);

  const installed = wallets.filter((w) => w.readyState === WalletReadyState.Installed);
  const others = wallets.filter(
    (w) =>
      w.readyState === WalletReadyState.Loadable || w.readyState === WalletReadyState.NotDetected,
  );

  // Phone browser with no wallet (e.g. Safari or Chrome on iPhone): wallets can't connect here,
  // so offer to reopen this page inside Phantom's or Solflare's own browser (DESIGN S-02).
  const openIn =
    open &&
    installed.length === 0 &&
    typeof window !== 'undefined' &&
    shouldOfferSolflare(window as never)
      ? {
          phantom: phantomBrowseUrl(window.location.href, window.location.origin),
          solflare: solflareBrowseUrl(window.location.href, window.location.origin),
        }
      : null;

  const label = (w: Wallet) =>
    w.adapter.name === MOBILE_WALLET_NAME ? t('connect.mobileWallet') : w.adapter.name;

  const row = (w: Wallet, notInstalled = false) => {
    const busy =
      pending === w.adapter.name || (connecting && wallet?.adapter.name === w.adapter.name);
    if (notInstalled) {
      return (
        <a
          key={w.adapter.name}
          href={w.adapter.url}
          className="flex min-h-12 items-center gap-3 rounded-md border border-border px-4 text-muted"
        >
          {/* eslint-disable-next-line @next/next/no-img-element -- wallet icons are data URIs from the wallet itself */}
          <img src={w.adapter.icon} alt="" className="size-6 rounded-sm" />
          {t('connect.notInstalled', { wallet: w.adapter.name })}
        </a>
      );
    }
    return (
      <button
        key={w.adapter.name}
        type="button"
        disabled={pending !== null || connecting}
        onClick={() => {
          setPending(w.adapter.name);
          select(w.adapter.name);
        }}
        className="flex min-h-12 w-full items-center gap-3 rounded-md border border-border-strong bg-surface-2 px-4 text-left text-body font-semibold disabled:cursor-wait disabled:opacity-70"
      >
        {/* eslint-disable-next-line @next/next/no-img-element -- wallet icons are data URIs from the wallet itself */}
        <img src={w.adapter.icon} alt="" className="size-6 rounded-sm" />
        <span className="flex-1">{label(w)}</span>
        {busy && (
          <span className="inline-flex items-center gap-2 text-small font-normal text-muted">
            <LoaderCircle aria-hidden="true" className="size-4 animate-spin" />
            {t('connect.waiting')}
          </span>
        )}
      </button>
    );
  };

  return (
    <BottomSheet
      open={open}
      onClose={onClose}
      title={t('connect.title')}
      dismissible={pending === null && !connecting}
    >
      {/* Contents only while open: the wallet list differs between server and browser (hydration). */}
      {open && (
        <>
          <p className="text-muted">{t('connect.body')}</p>
          <p className="mt-1 text-small text-faint">{t('network.devnetNote')}</p>
          <div className="mt-4 grid gap-2">
            {installed.map((w) => row(w))}
            {installed.length === 0 && <p className="text-muted">{t('connect.noWallets')}</p>}
          </div>
          {openIn && (
            <>
              <p className="mt-4 text-small text-muted">{t('connect.openInWallet')}</p>
              <div className="mt-2 grid gap-2">
                <a
                  href={openIn.phantom}
                  className="flex min-h-12 items-center justify-center rounded-pill bg-accent px-6 text-body font-semibold text-accent-ink"
                >
                  {t('connect.openInPhantom')}
                </a>
                <a
                  href={openIn.solflare}
                  className="flex min-h-12 items-center justify-center rounded-pill bg-surface-2 px-6 text-body font-semibold"
                >
                  {t('connect.openInSolflare')}
                </a>
              </div>
            </>
          )}
          {others.length > 0 && (
            <>
              <h3 className="mt-4 text-label text-muted">{t('connect.otherWallets')}</h3>
              <div className="mt-2 grid gap-2">
                {others.map((w) => row(w, w.readyState === WalletReadyState.NotDetected))}
              </div>
            </>
          )}
          <a
            href={PHANTOM_DOWNLOAD_URL}
            className="mt-4 inline-flex min-h-11 items-center text-small text-info underline-offset-4 hover:underline"
          >
            {t('connect.newToWallets')} <span aria-hidden="true">&nbsp;↗</span>
          </a>
        </>
      )}
    </BottomSheet>
  );
}
