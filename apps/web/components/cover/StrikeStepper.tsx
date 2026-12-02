'use client';

import { type Asset, type Side, stepStrike } from 'core';
import { Minus, Plus } from 'lucide-react';
import { t } from '@/lib/copy';
import { formatPrice } from '@/lib/format';

/**
 * C-08 StrikeStepper (DESIGN Part D): − / + one grid step (BR-03). Can't move within 0.5% of
 * the current price. Tag under the value: open market vs new market.
 */
export function StrikeStepper(p: {
  asset: Asset;
  side: Side;
  value: bigint;
  price: bigint;
  marketExists: boolean;
  onChange: (next: bigint) => void;
}) {
  const down = stepStrike({
    asset: p.asset,
    side: p.side,
    strike: p.value,
    price: p.price,
    move: 'down',
  });
  const up = stepStrike({
    asset: p.asset,
    side: p.side,
    strike: p.value,
    price: p.price,
    move: 'up',
  });
  const fmt = (v: bigint) => formatPrice(p.asset, v);
  const btn =
    'grid size-12 place-items-center rounded-pill bg-surface-2 text-text active:scale-[0.96] disabled:cursor-not-allowed disabled:opacity-60';
  return (
    <div role="group" aria-labelledby="strike-label">
      <p id="strike-label" className="text-label text-muted">
        {t('builder.strikeLabel')}
      </p>
      <div className="mt-2 flex items-center justify-between gap-4">
        <button
          type="button"
          className={btn}
          disabled={down === null}
          aria-label={
            down !== null ? t('builder.strikeDown', { value: fmt(down) }) : t('builder.tooClose')
          }
          onClick={() => down !== null && p.onChange(down)}
        >
          <Minus aria-hidden="true" className="size-5" />
        </button>
        <output aria-live="polite" className="figure text-figure-lg font-semibold">
          {fmt(p.value)}
        </output>
        <button
          type="button"
          className={btn}
          disabled={up === null}
          aria-label={
            up !== null ? t('builder.strikeUp', { value: fmt(up) }) : t('builder.tooClose')
          }
          onClick={() => up !== null && p.onChange(up)}
        >
          <Plus aria-hidden="true" className="size-5" />
        </button>
      </div>
      <p className="mt-2 text-center text-small text-muted">
        {p.marketExists ? t('builder.openMarketTag') : t('builder.newMarketTag')}
        {(down === null || up === null) && <span className="block">{t('builder.tooClose')}</span>}
      </p>
    </div>
  );
}
