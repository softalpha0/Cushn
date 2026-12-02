import type { Side } from './market';

/**
 * ESTIMATE of the liquidation price from entry and leverage (TDD §2 worked example):
 *   long:  entry × (1 − 1/leverage)      short: entry × (1 + 1/leverage)
 * Ignores maintenance margin and fees (open question Q-7), so it's only used for manual
 * cover and the calculator. A venue's own liquidation price always wins (Feature 6).
 * Leverage accepts up to 2 decimals (e.g. 2.5x).
 */
export const MIN_LEVERAGE = 1.01;
export const MAX_LEVERAGE = 1000;

export function estimateLiquidationPrice(entry: bigint, leverage: number, side: Side): bigint {
  if (entry <= 0n) throw new Error('Entry price must be > 0');
  if (!Number.isFinite(leverage) || leverage < MIN_LEVERAGE || leverage > MAX_LEVERAGE) {
    throw new Error(`Leverage must be between ${MIN_LEVERAGE} and ${MAX_LEVERAGE}`);
  }
  const lev = BigInt(Math.round(leverage * 100)); // leverage in hundredths: 10x → 1000
  const num = side === 'long' ? lev - 100n : lev + 100n;
  return (entry * num + lev / 2n) / lev; // half-up rounding
}
