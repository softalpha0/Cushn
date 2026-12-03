'use client';

import Link from 'next/link';
import { useState } from 'react';
import { useQuery } from '@tanstack/react-query';
import { Banner } from '@/components/ui/Banner';
import { Button } from '@/components/ui/Button';
import { t } from '@/lib/copy';
import { priceOf, usePrices } from '@/lib/prices';
import { useNow } from '@/lib/useNow';
import { type CoverView, fetchConfig } from '@/lib/worker';
import { CoverCard } from './CoverCard';
import { RedeemButton } from './RedeemButton';
import { useCovers } from './useCovers';

/** S-07 My covers: Ready to redeem · Touched · Active · Past (collapsed, last 20). */
export function CoversScreen() {
  const { data, isLoading, isError, refetch } = useCovers();
  const now = useNow(1_000);
  const prices = usePrices();
  const [showPast, setShowPast] = useState(false);
  const config = useQuery({
    queryKey: ['worker-config'],
    queryFn: fetchConfig,
    refetchInterval: 30_000,
  });

  const by = (statuses: CoverView['status'][]) =>
    (data ?? []).filter((c) => statuses.includes(c.status));
  const sections: {
    key: 'covers.sectionReady' | 'covers.sectionTouched' | 'covers.sectionActive';
    items: CoverView[];
  }[] = [
    { key: 'covers.sectionReady', items: by(['ready']) },
    { key: 'covers.sectionTouched', items: by(['touched']) },
    { key: 'covers.sectionActive', items: by(['live', 'resolving']) },
  ];
  const past = by(['redeemed', 'expired']).slice(0, 20);

  return (
    <div className="grid gap-6">
      <h1 className="font-heading text-h1 font-bold">{t('covers.title')}</h1>
      {config.data?.resolvingLate && (
        <Banner variant="resolvingLate">{t('banner.resolvingLate')}</Banner>
      )}

      {isLoading && (
        <div className="grid gap-3" aria-hidden="true">
          {[0, 1, 2].map((i) => (
            <div key={i} className="h-28 animate-pulse rounded-md bg-surface" />
          ))}
        </div>
      )}

      {isError && !data && (
        <div className="grid gap-3">
          <p className="text-muted">{t('error.coversUnavailable')}</p>
          <Button variant="secondary" onClick={() => void refetch()}>
            {t('common.retry')}
          </Button>
        </div>
      )}

      {data && data.length === 0 && (
        <div className="grid gap-3 rounded-md border border-border bg-surface p-4">
          <p>{t('covers.empty')}</p>
          <Link href="/positions" className="text-accent underline">
            {t('covers.goToPositions')}
          </Link>
        </div>
      )}

      {data &&
        now !== null &&
        sections.map(
          (s) =>
            s.items.length > 0 && (
              <section key={s.key} className="grid gap-3">
                <h2 className="font-heading text-h2 font-bold">
                  {t(s.key)} <span className="text-muted">({s.items.length})</span>
                </h2>
                {s.items.map((c) => (
                  <div key={c.market.pubkey} className="grid gap-2">
                    <CoverCard cover={c} now={now} price={priceOf(prices.data, c.market.asset)} />
                    {c.status === 'ready' && (
                      <RedeemButton market={c.market.pubkey} amountRaw={BigInt(c.tokensRaw)} />
                    )}
                  </div>
                ))}
              </section>
            ),
        )}

      {data && now !== null && past.length > 0 && (
        <section className="grid gap-3">
          <h2 className="font-heading text-h2 font-bold">
            {t('covers.sectionPast')} <span className="text-muted">({past.length})</span>
          </h2>
          {showPast ? (
            past.map((c) => <CoverCard key={c.market.pubkey} cover={c} now={now} />)
          ) : (
            <Button variant="secondary" onClick={() => setShowPast(true)}>
              {t('covers.showPast')}
            </Button>
          )}
        </section>
      )}
    </div>
  );
}
