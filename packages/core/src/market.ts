/** Assets, sides and market direction (PRODUCT.md Part C §1, BR-01, BR-03). */
export type Asset = 'SOL' | 'ETH' | 'BTC';
export type Side = 'long' | 'short';
/** Down market: pays if price touches at or below the strike (covers longs). Up: the mirror (covers shorts). */
export type Direction = 'down' | 'up';

export const ASSETS: readonly Asset[] = ['SOL', 'ETH', 'BTC'];

/** BR-03 strike grid: SOL every $0.50, ETH every $5, BTC every $50 (base units). */
export const STRIKE_STEP: Record<Asset, bigint> = {
  SOL: 500_000n,
  ETH: 5_000_000n,
  BTC: 50_000_000n,
};

export function marketDirection(side: Side): Direction {
  return side === 'long' ? 'down' : 'up';
}
