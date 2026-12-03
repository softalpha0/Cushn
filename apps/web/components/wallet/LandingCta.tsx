'use client';

import Link from 'next/link';
import { Button } from '@/components/ui/Button';
import { t } from '@/lib/copy';
import { useWalletLite } from './walletContext';

/** S-01 primary action: "Connect wallet", or "Go to your positions" once connected. */
export function LandingCta() {
  const { connected, openConnect } = useWalletLite();
  if (connected) {
    return (
      <Link
        href="/positions"
        className="inline-flex h-12 w-full items-center justify-center rounded-pill bg-accent px-6 text-body font-semibold text-accent-ink active:bg-accent-press md:w-auto md:self-start"
      >
        {t('landing.goToPositions')}
      </Link>
    );
  }
  return (
    <div className="w-full md:w-auto md:self-start">
      <Button fullWidth onClick={openConnect}>
        {t('landing.cta')}
      </Button>
    </div>
  );
}
