'use client';

import { useQuery } from '@tanstack/react-query';
import { t } from '@/lib/copy';
import { formatUsd } from '@/lib/format';
import { fetchExposure } from '@/lib/worker';

/**
 * Feature 26: Cushn's limits on open cover (USDC paid if every open cover hits), per asset and
 * direction and in total, with how full each one is. Shown on S-10 Stats.
 */
export function ExposureLimits() {
  const q = useQuery({
    queryKey: ['exposure'],
    queryFn: () => fetchExposure(),
    refetchInterval: 30_000,
  });
  const d = q.data;
  if (!d?.sides) return null;
  const rows = [
    ...d.sides.map((s) => ({
      key: `${s.asset}-${s.direction}`,
      label: t('stats.limitsSide', {
        asset: s.asset,
        dir: t(s.direction === 'down' ? 'builder.dirDown' : 'builder.dirUp'),
      }),
      open: BigInt(s.openRaw),
      cap: BigInt(d.capSide) * 1_000_000n,
    })),
    {
      key: 'total',
      label: t('stats.limitsTotal'),
      open: BigInt(d.totalRaw),
      cap: BigInt(d.capTotal) * 1_000_000n,
    },
  ];
  return (
    <section className="grid gap-3" aria-labelledby="limits-title">
      <h2 id="limits-title" className="font-heading text-h2 font-bold">
        {t('stats.limitsTitle')}
      </h2>
      <ul className="grid gap-2 md:grid-cols-2 md:gap-4">
        {rows.map((r) => {
          const pct = r.cap > 0n ? Number((r.open * 100n) / r.cap) : 0;
          return (
            <li
              key={r.key}
              className="grid gap-2 rounded-md border border-border bg-surface p-3 md:p-4"
            >
              <div className="flex items-baseline justify-between gap-2">
                <span className="text-label text-muted">{r.label}</span>
                <span className="figure text-small">
                  {t('stats.limitsOf', { open: formatUsd(r.open), cap: formatUsd(r.cap) })}
                </span>
              </div>
              <div
                role="meter"
                aria-label={r.label}
                aria-valuemin={0}
                aria-valuemax={100}
                aria-valuenow={Math.min(pct, 100)}
                className="h-2 overflow-hidden rounded-pill bg-surface-2"
              >
                <div
                  className={`h-full rounded-pill ${pct >= 90 ? 'bg-warn' : 'bg-accent'}`}
                  style={{ width: `${Math.min(pct, 100)}%` }}
                />
              </div>
            </li>
          );
        })}
      </ul>
      <p className="text-small text-muted">{t('stats.limitsNote')}</p>
    </section>
  );
}
