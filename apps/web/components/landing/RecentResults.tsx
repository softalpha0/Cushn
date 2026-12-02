'use client';

import { useQuery } from '@tanstack/react-query';
import { toBase } from 'core';
import Link from 'next/link';
import { t } from '@/lib/copy';
import { formatPrice, formatTime } from '@/lib/format';
import { useNow } from '@/lib/useNow';
import { fetchStats } from '@/lib/worker';

/** Latest resolutions (C-14 rows → S-09 proof), shared by the landing page and /stats. */
export function RecentResults({ limit = 5 }: { limit?: number }) {
  const q = useQuery({ queryKey: ['stats'], queryFn: fetchStats, refetchInterval: 30_000 });
  const now = useNow(30_000);
  const rows = q.data?.recent.slice(0, limit) ?? [];
  if (!q.data || now === null) return null;
  if (rows.length === 0) return <p className="mt-3 text-muted">{t('landing.noResolutions')}</p>;
  return (
    <ul className="mt-3 grid gap-2">
      {rows.map((r) => (
        <li key={r.pubkey}>
          <Link
            href={`/proof/${r.pubkey}`}
            prefetch={false}
            className="flex min-h-11 items-center justify-between gap-3 rounded-md border border-border bg-surface px-4 py-3 text-small"
          >
            <span>
              {t('cover.title', {
                asset: r.asset,
                dir: t(r.direction === 'down' ? 'cover.below' : 'cover.above'),
                strike: formatPrice(r.asset, toBase(r.strike)),
              })}
              <span className="block text-muted">{formatTime(r.endTs, { now })}</span>
            </span>
            <span className={r.outcome === 'yes' ? 'text-safe' : 'text-muted'}>
              {t(r.outcome === 'yes' ? 'stats.resultYes' : 'stats.resultNo')}
            </span>
          </Link>
        </li>
      ))}
    </ul>
  );
}
