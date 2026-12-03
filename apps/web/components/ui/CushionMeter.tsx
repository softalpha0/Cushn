import type { Asset, Side } from 'core';
import { t } from '@/lib/copy';
import { formatPct, formatPrice, formatUsd } from '@/lib/format';

/**
 * C-07 CushionMeter, the signature element (DESIGN Part D).
 *   Liq ▼  Strike ▼ ████ covered zone ████ ● Now
 * States: normal · near (< 2% from strike: one pulse) · touched (zone fills to strike, warn marker) · no-data.
 * Long and short are mirrored automatically: the window spans every marker ± 2%.
 */
export interface CushionMeterProps {
  asset: Asset;
  side: Side;
  /** Current price (6-dp base units); null = no data. */
  price: bigint | null;
  strike: bigint;
  liq?: bigint;
  status?: 'live' | 'touched' | 'ended';
  /** Replaces the accessible label and the second caption line (landing demo: "Example: …"). */
  exampleLabel?: string;
}

const NEAR_BPS = 200n; // 2%

export function CushionMeter({
  asset,
  side,
  price,
  strike,
  liq,
  status = 'live',
  exampleLabel,
}: CushionMeterProps) {
  const fmt = (v: bigint) => formatPrice(asset, v);

  if (price === null) {
    return (
      <figure className="rounded-md border border-border bg-surface p-4">
        <div role="img" aria-label={t('meter.noData')} className="h-2 rounded-pill bg-surface-2" />
        <figcaption className="mt-3 text-small text-muted">{t('meter.noData')}</figcaption>
      </figure>
    );
  }

  const values = [price, strike, ...(liq ? [liq] : [])].map(Number);
  const lo = Math.min(...values) * 0.98;
  const hi = Math.max(...values) * 1.02;
  const pos = (v: bigint) => `${(((Number(v) - lo) / (hi - lo)) * 100).toFixed(2)}%`;

  const gap = price > strike ? price - strike : strike - price;
  const touched = status === 'touched' || (side === 'long' ? price <= strike : price >= strike);
  // An ended (expired or redeemed) cover pays nothing more: no covered zone, no "until cover pays".
  const ended = status === 'ended' && !touched;
  const near = !touched && !ended && gap * 10_000n < price * NEAR_BPS;
  const pct = formatPct(Number(gap) / Number(price));
  const caption = t('builder.meterCaption', { amount: formatUsd(gap), pct });
  const a11y = [
    t('meter.a11y', { asset, price: fmt(price), strike: fmt(strike), pct }),
    liq ? t('meter.a11yLiq', { liq: fmt(liq) }) : '',
  ]
    .filter(Boolean)
    .join(' ');

  // Covered zone: between the strike and the current price (or filled to the strike once touched).
  const [zoneFrom, zoneTo] = touched
    ? [strike, strike]
    : side === 'long'
      ? [strike, price]
      : [price, strike];

  return (
    <figure className="rounded-md border border-border bg-surface p-4">
      <div role="img" aria-label={exampleLabel ? `${exampleLabel}. ${caption}` : a11y}>
        <div
          aria-hidden="true"
          data-testid="meter-labels"
          // Labels follow the markers left to right: long = liq · strike · now; short = now · strike · liq.
          className={`figure flex justify-between gap-2 text-small text-muted max-[340px]:hidden ${side === 'short' ? 'flex-row-reverse' : ''}`}
        >
          {liq && (
            <span className="text-danger">
              {t('meter.liq')} {fmt(liq)}
            </span>
          )}
          <span className={touched ? 'text-warn' : 'text-accent'}>
            {t('meter.strike')} {fmt(strike)}
          </span>
          <span className="text-text">
            {t('meter.now')} {fmt(price)}
          </span>
        </div>
        <div aria-hidden="true" className="relative mt-3 h-2 rounded-pill bg-surface-2">
          {!touched && !ended && (
            <div
              data-testid="covered-zone"
              className="absolute inset-y-0 rounded-pill bg-accent transition-[left,right] duration-[var(--dur-base)]"
              style={{ left: pos(zoneFrom), right: `calc(100% - ${pos(zoneTo)})` }}
            />
          )}
          {liq && (
            <span className="absolute -top-1 h-4 w-0.5 bg-danger" style={{ left: pos(liq) }} />
          )}
          <span
            data-testid="strike-marker"
            className={`absolute -top-1 h-4 w-0.5 ${touched ? 'w-1 bg-warn' : 'bg-accent'} ${near ? 'animate-pulse-once' : ''}`}
            style={{ left: pos(strike) }}
          />
          <span
            className="absolute -top-1 size-4 -translate-x-1/2 rounded-pill border-2 border-bg bg-text transition-[left] duration-[var(--dur-base)]"
            style={{ left: pos(price) }}
          />
        </div>
      </div>
      <figcaption className="mt-3 text-small text-muted">
        {!touched && !ended && <span className="text-text">{caption}</span>}
        {exampleLabel && <span className="block">{exampleLabel}</span>}
      </figcaption>
    </figure>
  );
}
