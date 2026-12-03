'use client';

import dynamic from 'next/dynamic';
import { t } from '@/lib/copy';
import { useWalletLite } from './walletContext';

// Only shown once connected, which needs the wallet layer: load it with that layer, not before.
const AddressChip = dynamic(() => import('./AddressChip').then((m) => m.AddressChip), {
  ssr: false,
  loading: () => <div aria-hidden="true" className="h-11 w-36 rounded-pill bg-surface-2" />,
});

/** Header right side: "Connect" when disconnected, the address chip when connected. */
export function WalletButton() {
  const { connected, openConnect } = useWalletLite();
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
