import { t } from '@/lib/copy';
import { formatPct, formatPrice, formatUsd, usdToBase } from '@/lib/format';

/**
 * Static example of the cushion meter (C-07) for the landing hero.
 * 🧪 Mock: fixed example numbers from DESIGN.md Part D (SOL $150.00, strike $143.50, liq $143.20).
 * Replaced by the live C-07 component (Feature 4) fed with real prices.
 */
const EXAMPLE = { price: '150.00', strike: '143.50', liq: '143.20' } as const;

export function DemoMeter() {
  const price = usdToBase(EXAMPLE.price);
  const strike = usdToBase(EXAMPLE.strike);
  const liq = usdToBase(EXAMPLE.liq);

  // Scale (Part D C-07): window from min(strike, liq) − 2% to price + 2%, long side.
  const lo = Number(liq < strike ? liq : strike) * 0.98;
  const hi = Number(price) * 1.02;
  const pos = (v: bigint) => `${(((Number(v) - lo) / (hi - lo)) * 100).toFixed(2)}%`;

  const gap = price - strike;
  const caption = t('builder.meterCaption', {
    amount: formatUsd(gap),
    pct: formatPct(Number(gap) / Number(price)),
  });
  const label = t('landing.demoMeterLabel', {
    price: formatPrice('SOL', price),
    strike: formatPrice('SOL', strike),
  });

  return (
    <figure className="rounded-md border border-border bg-surface p-4">
      <div role="img" aria-label={`${label}. ${caption}`}>
        <div aria-hidden="true" className="figure flex justify-between text-small text-muted">
          <span>
            {t('meter.liq')} {formatPrice('SOL', liq)}
          </span>
          <span>
            {t('meter.strike')} {formatPrice('SOL', strike)}
          </span>
          <span className="text-text">
            {t('meter.now')} {formatPrice('SOL', price)}
          </span>
        </div>
        <div aria-hidden="true" className="relative mt-3 h-2 rounded-pill bg-surface-2">
          {/* covered zone: strike → current price */}
          <div
            className="absolute inset-y-0 rounded-pill bg-accent"
            style={{ left: pos(strike), right: `calc(100% - ${pos(price)})` }}
          />
          <span className="absolute -top-1 h-4 w-0.5 bg-danger" style={{ left: pos(liq) }} />
          <span className="absolute -top-1 h-4 w-0.5 bg-accent" style={{ left: pos(strike) }} />
          <span
            className="absolute -top-1 size-4 -translate-x-1/2 rounded-pill border-2 border-bg bg-text"
            style={{ left: pos(price) }}
          />
        </div>
      </div>
      <figcaption className="mt-3 text-small text-muted">
        <span className="text-text">{caption}</span>
        <span className="block">{label}</span>
      </figcaption>
    </figure>
  );
}
