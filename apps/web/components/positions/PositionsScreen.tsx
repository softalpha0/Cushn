'use client';

import Link from 'next/link';
import { useWallet } from '@solana/wallet-adapter-react';
import { useQuery } from '@tanstack/react-query';
import { RefreshCw } from 'lucide-react';
import { TestMoneyCard } from '@/components/faucet/TestMoney';
import { Button } from '@/components/ui/Button';
import { t } from '@/lib/copy';
import { formatAddress } from '@/lib/format';
import { type PositionsResponse, fromJson, sortPositions } from '@/lib/positions';
import { useNow } from '@/lib/useNow';
import { PositionCard } from './PositionCard';

const STALE_SECS = 60;

async function fetchPositions(wallet: string): Promise<PositionsResponse> {
  const res = await fetch(`/api/positions?wallet=${encodeURIComponent(wallet)}`, {
    cache: 'no-store',
  });
  if (!res.ok) throw new Error(`positions → ${res.status}`);
  return res.json();
}

function ago(seconds: number): string {
  if (seconds < 60) return `${seconds}s ago`;
  return `${Math.floor(seconds / 60)} min ago`;
}

function SkeletonCard() {
  return (
    <div
      aria-hidden="true"
      className="h-40 animate-pulse rounded-md border border-border bg-surface-2"
    />
  );
}

/** S-03 Positions (DESIGN Part C). Data: GET /api/positions, refreshed every 15 s (TDD §9.2). */
export function PositionsScreen() {
  const { publicKey } = useWallet();
  const wallet = publicKey?.toBase58() ?? '';
  const now = useNow(10_000);
  const query = useQuery({
    queryKey: ['positions', wallet],
    queryFn: () => fetchPositions(wallet),
    enabled: wallet !== '',
    refetchInterval: 15_000,
  });

  const data = query.data;
  const positions = data ? sortPositions(data.positions.map(fromJson)) : [];
  const failedVenues = data?.venues.filter((v) => v.status === 'error') ?? [];
  const stale = data && now !== null ? Math.max(0, now - Math.floor(data.updatedAt / 1000)) : 0;

  return (
    <section>
      <div className="flex items-center justify-between gap-2">
        <div>
          <h1 className="font-heading text-h1 font-bold">{t('positions.title')}</h1>
          {wallet && <p className="figure text-small text-muted">{formatAddress(wallet)}</p>}
        </div>
        <Button
          variant="secondary"
          size="sm"
          onClick={() => query.refetch()}
          loading={query.isFetching}
          aria-label={t('common.refresh')}
        >
          <RefreshCw aria-hidden="true" className="size-4" strokeWidth={1.5} />
          {t('common.refresh')}
        </Button>
      </div>

      <div className="mt-4 empty:hidden">
        <TestMoneyCard />
      </div>

      {data && stale > STALE_SECS && (
        <p className="mt-2 text-small text-muted">
          {t('positions.updatedAgo', { ago: ago(stale) })}
        </p>
      )}

      <div className="mt-4 grid gap-3">
        {query.isPending && (
          <>
            <SkeletonCard />
            <SkeletonCard />
          </>
        )}

        {query.isError && !data && (
          <div role="alert" className="rounded-md border border-border bg-surface p-4">
            <p>{t('error.positionsUnavailable')}</p>
            <div className="mt-3">
              <Button variant="secondary" size="sm" onClick={() => query.refetch()}>
                {t('common.retry')}
              </Button>
            </div>
          </div>
        )}

        {failedVenues.map((v) => (
          <p key={v.venue} role="status" className="text-small text-warn">
            {t('positions.venueError', {
              venue: t(v.venue === 'phoenix' ? 'positions.venuePhoenix' : 'positions.venueJupiter'),
            })}
          </p>
        ))}

        {data && positions.length === 0 && failedVenues.length < 2 && (
          <div className="rounded-md border border-border bg-surface p-4">
            <p>{t('positions.empty')}</p>
            <div className="mt-3 flex flex-wrap gap-2">
              <a
                href="https://phoenix.trade"
                className="inline-flex min-h-11 items-center rounded-pill bg-surface-2 px-4 font-semibold"
              >
                {t('positions.openPhoenix')}
              </a>
              <a
                href="https://jup.ag/perps"
                className="inline-flex min-h-11 items-center rounded-pill bg-surface-2 px-4 font-semibold"
              >
                {t('positions.openJupiter')}
              </a>
            </div>
          </div>
        )}

        {positions.map((p) => (
          <PositionCard key={p.id} position={p} />
        ))}
      </div>

      <Link
        href="/cover/manual"
        className="mt-4 inline-flex min-h-11 items-center font-semibold text-accent underline underline-offset-4"
      >
        {t('positions.coverManually')}
      </Link>
    </section>
  );
}
