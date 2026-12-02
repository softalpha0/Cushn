'use client';

import { useWallet } from '@solana/wallet-adapter-react';
import { t } from '@/lib/copy';
import { AddressChip } from './AddressChip';
import { useConnectSheet } from './WalletProviders';

/** Header right side: "Connect" when disconnected, the address chip when connected. */
export function WalletButton() {
  const { connected } = useWallet();
  const openConnect = useConnectSheet();
  if (connected) return <AddressChip />;
  return (
    <button
      type="button"
      onClick={openConnect}
      className="h-11 rounded-pill bg-surface-2 px-4 text-body font-semibold text-text active:scale-[0.98]"
    >
      {t('nav.connect')}
    </button>
  );
}
