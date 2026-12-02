import { type Asset, type Direction, STRIKE_STEP, type Side, marketDirection } from './market';
import { ceilTo, floorTo } from './units';

/** BR-03: a strike must be at least 0.5% away from the current price. */
export const MIN_DISTANCE_BPS = 50n;

/** True if the strike is too close to (or already past) the current price for its direction. */
export function isTooClose(strike: bigint, price: bigint, direction: Direction): boolean {
  if (direction === 'down') return strike * 10_000n > price * (10_000n - MIN_DISTANCE_BPS);
  return strike * 10_000n < price * (10_000n + MIN_DISTANCE_BPS);
}

export interface StrikeSuggestion {
  strike: bigint;
  direction: Direction;
  /** True if the strike had to move away from the price to respect the 0.5% rule. */
  adjustedForPrice: boolean;
}

/**
 * BR-03: long → nearest grid level at or above the liquidation price (round up);
 * short → nearest at or below (round down). Then pushed one grid step at a time away
 * from the current price until it's at least 0.5% away.
 */
export function suggestStrike(p: {
  asset: Asset;
  side: Side;
  liq: bigint;
  price: bigint;
}): StrikeSuggestion {
  if (p.liq <= 0n || p.price <= 0n) throw new Error('Prices must be > 0');
  const step = STRIKE_STEP[p.asset];
  const direction = marketDirection(p.side);
  let strike = p.side === 'long' ? ceilTo(p.liq, step) : floorTo(p.liq, step);
  let adjustedForPrice = false;
  while (isTooClose(strike, p.price, direction)) {
    strike = direction === 'down' ? strike - step : strike + step;
    adjustedForPrice = true;
    if (strike <= 0n) throw new Error('No valid strike: price too close to zero');
  }
  return { strike, direction, adjustedForPrice };
}

/** Move one grid step. Returns null if the move is not allowed (too close to price, or ≤ 0). */
export function stepStrike(p: {
  asset: Asset;
  side: Side;
  strike: bigint;
  price: bigint;
  move: 'up' | 'down';
}): bigint | null {
  const step = STRIKE_STEP[p.asset];
  const next = p.move === 'up' ? p.strike + step : p.strike - step;
  if (next <= 0n) return null;
  if (isTooClose(next, p.price, marketDirection(p.side))) return null;
  return next;
}

/**
 * BR-03: "Existing markets are preferred when they're within one grid step."
 * Returns the nearest existing strike within one step of `strike` that is still allowed,
 * or `strike` itself. Ties go to the strike that pays earlier (higher for long, lower for short).
 */
export function preferExistingStrike(p: {
  asset: Asset;
  side: Side;
  strike: bigint;
  price: bigint;
  existing: readonly bigint[];
}): bigint {
  const step = STRIKE_STEP[p.asset];
  const direction = marketDirection(p.side);
  const candidates = p.existing.filter((s) => {
    const d = s > p.strike ? s - p.strike : p.strike - s;
    return d <= step && !isTooClose(s, p.price, direction);
  });
  if (candidates.length === 0 || candidates.includes(p.strike)) return p.strike;
  candidates.sort((a, b) => {
    const da = a > p.strike ? a - p.strike : p.strike - a;
    const db = b > p.strike ? b - p.strike : p.strike - b;
    if (da !== db) return da < db ? -1 : 1;
    const earlierFirst = p.side === 'long' ? b - a : a - b; // long: higher pays earlier
    return earlierFirst > 0n ? 1 : earlierFirst < 0n ? -1 : 0;
  });
  return candidates[0] ?? p.strike;
}
