'use client';

import { useWallet } from '@solana/wallet-adapter-react';
import { t } from '@/lib/copy';
import { formatAddress } from '@/lib/format';

/** 🧪 Temporary (Feature 5): replaced by the real positions list in Feature 6. */
export function PositionsPlaceholder() {
  const { publicKey } = useWallet();
  return (
    <section>
      <h1 className="font-heading text-h1 font-bold">{t('positions.title')}</h1>
      {publicKey && (
        <p className="figure mt-1 text-small text-muted">{formatAddress(publicKey.toBase58())}</p>
      )}
      <p className="mt-4 rounded-md border border-dashed border-border-strong p-4 text-muted">
        {t('positions.soon')}
      </p>
    </section>
  );
}
