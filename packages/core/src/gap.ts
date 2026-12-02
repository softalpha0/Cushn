import type { Side } from './market';

/** BR-15: warn if the gap is over 3%, or if the strike is beyond the liquidation price. */
export const GAP_WARN_BPS = 300;

export interface BasisGap {
  /** |strike − liq| / liq in basis points (1 bps = 0.01%), rounded half up. */
  gapBps: number;
  /** Long: strike below liq. Short: strike above liq. You could be liquidated before cover pays. */
  beyondLiq: boolean;
  /** Show the warning and require an extra tap (BR-15). */
  warn: boolean;
}

export function basisGap(p: { strike: bigint; liq: bigint; side: Side }): BasisGap {
  if (p.liq <= 0n || p.strike <= 0n) throw new Error('Prices must be > 0');
  const diff = p.strike > p.liq ? p.strike - p.liq : p.liq - p.strike;
  const gapBps = Number((diff * 10_000n + p.liq / 2n) / p.liq);
  const beyondLiq = p.side === 'long' ? p.strike < p.liq : p.strike > p.liq;
  return { gapBps, beyondLiq, warn: beyondLiq || gapBps > GAP_WARN_BPS };
}

/** Distance from the current price to a level, as basis points of the price ("4.5% away"). */
export function distanceBps(price: bigint, level: bigint): number {
  if (price <= 0n) throw new Error('Price must be > 0');
  const diff = price > level ? price - level : level - price;
  return Number((diff * 10_000n + price / 2n) / price);
}
