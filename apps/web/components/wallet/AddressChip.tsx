'use client';

import { useWallet } from '@solana/wallet-adapter-react';
import { ArrowUpRight, ChevronDown, Copy, LogOut } from 'lucide-react';
import { useRouter } from 'next/navigation';
import { useEffect, useId, useRef, useState } from 'react';
import { useToast } from '@/components/ui/Toast';
import { t } from '@/lib/copy';
import { formatAddress } from '@/lib/format';
import { explorerAddressUrl } from './config';

/**
 * C-22 AddressChip + wallet menu (DESIGN Part C §0): Copy address · View on explorer · Disconnect.
 * Menu closes with Esc or a tap outside; explorer opens in the same tab (wallet in-app browsers, §9.2).
 */
export function AddressChip() {
  const { publicKey, disconnect } = useWallet();
  const toast = useToast();
  const router = useRouter();
  const [open, setOpen] = useState(false);
  const menuId = useId();
  const wrap = useRef<HTMLDivElement>(null);
  const button = useRef<HTMLButtonElement>(null);

  useEffect(() => {
    if (!open) return;
    const onDown = (e: MouseEvent) => {
      if (!wrap.current?.contains(e.target as Node)) setOpen(false);
    };
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        setOpen(false);
        button.current?.focus();
      }
    };
    document.addEventListener('mousedown', onDown);
    document.addEventListener('keydown', onKey);
    return () => {
      document.removeEventListener('mousedown', onDown);
      document.removeEventListener('keydown', onKey);
    };
  }, [open]);

  if (!publicKey) return null;
  const address = publicKey.toBase58();

  const item =
    'flex min-h-11 w-full items-center gap-2 rounded-sm px-3 text-left text-body hover:bg-surface-2 focus-visible:bg-surface-2';

  return (
    <div ref={wrap} className="relative">
      <button
        ref={button}
        type="button"
        aria-label={`${t('nav.walletMenu')}: ${address}`}
        aria-haspopup="menu"
        aria-expanded={open}
        aria-controls={menuId}
        onClick={() => setOpen((v) => !v)}
        className="figure inline-flex h-11 items-center gap-1 rounded-pill bg-surface-2 px-4 text-body"
      >
        {formatAddress(address)}
        <ChevronDown aria-hidden="true" className="size-4 text-muted" strokeWidth={1.5} />
      </button>
      {open && (
        <div
          id={menuId}
          role="menu"
          className="absolute right-0 z-[var(--z-overlay)] mt-2 w-60 rounded-md border border-border bg-surface p-1 shadow-modal"
        >
          <button
            role="menuitem"
            type="button"
            className={item}
            onClick={async () => {
              await navigator.clipboard?.writeText(address).catch(() => undefined);
              toast(t('toast.copied'), 'info');
              setOpen(false);
            }}
          >
            <Copy aria-hidden="true" className="size-5 text-muted" strokeWidth={1.5} />
            {t('common.copy')}
          </button>
          <a role="menuitem" href={explorerAddressUrl(address)} className={item}>
            <ArrowUpRight aria-hidden="true" className="size-5 text-muted" strokeWidth={1.5} />
            {t('common.viewExplorer')}
          </a>
          <button
            role="menuitem"
            type="button"
            className={`${item} text-danger`}
            onClick={async () => {
              setOpen(false);
              await disconnect().catch(() => undefined);
              toast(t('toast.disconnected'), 'info');
              router.push('/');
            }}
          >
            <LogOut aria-hidden="true" className="size-5" strokeWidth={1.5} />
            {t('nav.disconnect')}
          </button>
        </div>
      )}
    </div>
  );
}
