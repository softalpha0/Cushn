import { distanceBps } from 'core';
import { Button } from '@/components/ui/Button';
import { t } from '@/lib/copy';
import { formatPct, formatPrice, formatUsd } from '@/lib/format';
import type { ClientPosition } from '@/lib/positions';

/**
 * C-03 PositionCard (DESIGN Part D): asset · side · leverage · venue; entry, size;
 * liquidation price + distance (warn < 5%); covered status; the way into cover.
 */
const WARN_BPS = 500;

export function PositionCard({ position: p }: { position: ClientPosition }) {
  const venue = t(p.venue === 'phoenix' ? 'positions.venuePhoenix' : 'positions.venueJupiter');
  const title =
    p.marginMode === 'cross'
      ? t('positions.cardTitleCross', { asset: p.asset, side: p.side })
      : t('positions.cardTitle', { asset: p.asset, side: p.side, leverage: String(p.leverage) });
  const dist = p.liquidationPrice !== null ? distanceBps(p.markPrice, p.liquidationPrice) : null;

  return (
    <article className="rounded-md border border-border bg-surface p-4">
      <div className="flex items-baseline justify-between gap-2">
        <h3 className="font-heading text-h2 font-semibold">{title}</h3>
        <span className="text-label text-muted">{venue}</span>
      </div>
      <dl className="mt-3 grid grid-cols-2 gap-x-4 gap-y-1 text-small">
        <div className="flex gap-2">
          <dt className="text-muted">{t('positions.entry')}</dt>
          <dd className="figure">{formatPrice(p.asset, p.entryPrice)}</dd>
        </div>
        <div className="flex gap-2">
          <dt className="text-muted">{t('positions.size')}</dt>
          <dd className="figure">{formatUsd(p.sizeUsd)}</dd>
        </div>
        {p.liquidationPrice !== null && dist !== null && (
          <div className="col-span-2 flex flex-wrap gap-2">
            <dt className="text-muted">{t('positions.liq')}</dt>
            <dd className="figure">
              {formatPrice(p.asset, p.liquidationPrice)}
              {p.liquidationSource === 'estimate' && (
                <span className="font-sans text-faint"> ({t('positions.liqEstimate')})</span>
              )}
              {' · '}
              <span className={dist < WARN_BPS ? 'text-warn' : ''}>
                {t('positions.away', { pct: formatPct(dist / 10_000) })}
              </span>
            </dd>
          </div>
        )}
      </dl>
      {p.coverable ? (
        <>
          <p className="mt-3 text-small text-muted">{t('positions.notCovered')}</p>
          <div className="mt-3">
            {/* 🧪 Disabled until the cover builder (Feature 9). */}
            <Button
              fullWidth
              aria-label={t('positions.coverThisA11y', { asset: p.asset, side: p.side })}
              disabledReason={t('positions.coverSoon')}
            >
              {t('positions.coverThis')}
            </Button>
          </div>
        </>
      ) : (
        <p className="mt-3 text-small text-muted">{t('positions.crossNotSupported')}</p>
      )}
    </article>
  );
}
