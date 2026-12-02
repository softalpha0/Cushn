'use client';

import { useQuery } from '@tanstack/react-query';
import { RecentResults } from '@/components/landing/RecentResults';
import { t } from '@/lib/copy';
import { formatCount, formatTime, formatUsd } from '@/lib/format';
import { useNow } from '@/lib/useNow';
import { fetchStats } from '@/lib/worker';

/** S-10 Stats: five tiles (C-13), a note that Cushn's wallets are excluded, recent results. */
export function StatsScreen() {
  const q = useQuery({ queryKey: ['stats'], queryFn: fetchStats, refetchInterval: 30_000 });
  const now = useNow(30_000);
  const d = q.data;
  const tiles = [
    { label: t('stats.users'), value: d ? formatCount(d.users) : null },
    { label: t('stats.covers'), value: d ? formatCount(d.covers) : null },
    { label: t('stats.volume'), value: d ? formatUsd(BigInt(d.volumeRaw)) : null },
    { label: t('stats.fees'), value: d ? formatUsd(BigInt(d.feesRaw)) : null },
    { label: t('stats.paid'), value: d ? formatUsd(BigInt(d.payoutsRaw)) : null },
  ];
  return (
    <div className="grid gap-6">
      <h1 className="font-heading text-h1 font-bold">{t('stats.title')}</h1>
      {q.isError && !d && <p className="text-muted">{t('error.statsUnavailable')}</p>}
      <dl className="grid grid-cols-2 gap-2 md:grid-cols-3 xl:grid-cols-5 md:gap-4">
        {tiles.map((tile) => (
          <div key={tile.label} className="rounded-md border border-border bg-surface p-3 md:p-4">
            <dt className="text-label text-muted">{tile.label}</dt>
            <dd className="figure mt-1 text-figure-lg font-semibold">
              {tile.value ?? (
                <span className="inline-block h-6 w-16 animate-pulse rounded-sm bg-surface-2 align-middle" />
              )}
            </dd>
          </div>
        ))}
      </dl>
      <p className="text-small text-muted">
        {t('stats.excludesCushn')}
        {d && d.covers === 0 && <span className="block">{t('stats.empty')}</span>}
        {d && now !== null && (
          <span className="block">
            {t('stats.stale', { ago: formatTime(d.updatedAt, { now }) })}
          </span>
        )}
      </p>
      <section>
        <h2 className="font-heading text-h2 font-bold">{t('stats.recentTitle')}</h2>
        <RecentResults limit={10} />
      </section>
    </div>
  );
}
