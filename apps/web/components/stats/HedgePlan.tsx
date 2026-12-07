'use client';

import { useQuery } from '@tanstack/react-query';
import { hedgePlan, type HedgeLine } from 'core';
import { t } from '@/lib/copy';
import { formatUsd } from '@/lib/format';
import { usePrices } from '@/lib/prices';
import { fetchExposure } from '@/lib/worker';

/** Asset amount from 6-dp base units: 2 decimals for SOL / ETH, 4 for BTC. */
function formatUnits(asset: string, raw: bigint): string {
  const dp = asset === 'BTC' ? 4 : 2;
  const step = 10n ** BigInt(6 - dp);
  const r = (raw + step / 2n) / step;
  const s = r.toString().padStart(dp + 1, '0');
  return `${s.slice(0, -dp)}.${s.slice(-dp)}`;
}

function sizeText(l: HedgeLine): string {
  if (l.side === 'none') return t('stats.hedgeNone');
  return t(l.side === 'short' ? 'stats.hedgeShort' : 'stats.hedgeLong', {
    units: formatUnits(l.asset, l.netUnitsRaw),
    asset: l.asset,
    usd: formatUsd(l.netRaw),
  });
}

/**
 * Feature 28 (F-26): the hedge Cushn would hold against its open cover, per asset, from the live
 * price. Plan only on devnet: no orders are placed. Shown on S-10 Stats under the limits.
 */
export function HedgePlan() {
  const exposure = useQuery({
    queryKey: ['exposure'],
    queryFn: () => fetchExposure(),
    refetchInterval: 30_000,
  });
  const prices = usePrices();
  const markets = exposure.data?.markets;
  if (!markets) return null;
  const priceMap: Record<string, bigint> = {};
  for (const [k, v] of Object.entries(prices.data ?? {})) priceMap[k] = BigInt(v);
  const lines = hedgePlan(
    markets.map((m) => ({
      asset: m.asset,
      direction: m.direction,
      strikeRaw: BigInt(m.strikeRaw),
      openRaw: BigInt(m.openRaw),
    })),
    priceMap,
  );
  return (
    <section className="grid gap-3" aria-labelledby="hedge-title">
      <h2 id="hedge-title" className="font-heading text-h2 font-bold">
        {t('stats.hedgeTitle')}
      </h2>
      <p className="text-small text-muted">{t('stats.hedgeIntro')}</p>
      {lines.length === 0 ? (
        <p className="text-small text-muted">
          {prices.data || markets.length === 0 ? t('stats.hedgeEmpty') : t('stats.hedgeLoading')}
        </p>
      ) : (
        <ul className="grid gap-2 md:grid-cols-2 md:gap-4">
          {lines.map((l) => (
            <li
              key={l.asset}
              className="grid gap-1 rounded-md border border-border bg-surface p-3 md:p-4"
            >
              <span className="text-label text-muted">
                {t('stats.hedgeOpen', {
                  asset: l.asset,
                  down: formatUsd(l.downOpenRaw),
                  up: formatUsd(l.upOpenRaw),
                })}
              </span>
              <span className="figure text-body font-semibold">{sizeText(l)}</span>
              {l.side !== 'none' && (
                <span className="text-small text-muted">
                  {t('stats.hedgeCost', { asset: l.asset, cost: formatUsd(l.costIf5pctRaw) })}
                </span>
              )}
            </li>
          ))}
        </ul>
      )}
      <p className="text-small text-warn">{t('stats.hedgeDevnet')}</p>
    </section>
  );
}
