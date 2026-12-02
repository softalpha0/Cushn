'use client';

import { useQuery } from '@tanstack/react-query';
import { t } from '@/lib/copy';
import { formatCount, formatUsd } from '@/lib/format';
import { fetchStats } from '@/lib/worker';

/**
 * Live stats (C-13) on the landing page, from the worker's GET /stats (Feature 14).
 * Real traders only (D-6). Loading: skeleton tiles; error: zeros are not shown as real numbers.
 */
export function StatTiles() {
  const q = useQuery({ queryKey: ['stats'], queryFn: fetchStats, refetchInterval: 30_000 });
  const tiles = [
    { label: t('landing.statsUsers'), value: q.data ? formatCount(q.data.users) : null },
    { label: t('landing.statsCovers'), value: q.data ? formatCount(q.data.covers) : null },
    { label: t('landing.statsPaid'), value: q.data ? formatUsd(BigInt(q.data.payoutsRaw)) : null },
  ];
  return (
    <dl className="grid grid-cols-3 gap-2 md:gap-4">
      {tiles.map((tile) => (
        <div key={tile.label} className="rounded-md border border-border bg-surface p-3 md:p-4">
          <dt className="text-label text-muted">{tile.label}</dt>
          <dd className="figure mt-1 text-h2 font-semibold md:text-figure-lg">
            {tile.value ?? (
              <span
                aria-label="…"
                className="inline-block h-6 w-12 animate-pulse rounded-sm bg-surface-2 align-middle"
              />
            )}
          </dd>
        </div>
      ))}
    </dl>
  );
}
