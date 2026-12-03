'use client';

import { useSyncExternalStore } from 'react';
import { t } from '@/lib/copy';
import { shouldOfferSolflare, solflareBrowseUrl } from '@/lib/solflare';

const noop = () => () => {};

/** F-18 / S-01: "Open in Solflare" on mobile browsers outside a wallet (same tab, A-26). */
export function OpenInSolflare() {
  const href = useSyncExternalStore(
    noop,
    () =>
      shouldOfferSolflare(window as never)
        ? solflareBrowseUrl(window.location.href, window.location.origin)
        : null,
    () => null,
  );
  if (!href) return null;
  return (
    <a
      href={href}
      className="inline-flex h-12 w-full items-center justify-center rounded-pill bg-surface-2 px-6 text-body font-semibold md:w-auto md:self-start"
    >
      {t('landing.openInSolflare')}
    </a>
  );
}
