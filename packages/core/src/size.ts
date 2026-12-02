import { type CoverLength, isLongLength } from './expiry';
import { SCALE } from './units';

/** BR-04: coverage options. */
export type CoveragePct = 50 | 75 | 100;
export const COVERAGE_OPTIONS: readonly CoveragePct[] = [50, 75, 100];

/**
 * BR-07 per-purchase caps, as settings (defaults from BR-07) because the seed-size
 * decision (TDD Q-3) may change them.
 */
export interface Caps {
  /** Max tokens per purchase for lengths ≤ 24h. */
  short: number;
  /** Max tokens per purchase for 7d / 30d. */
  long: number;
}
export const DEFAULT_CAPS: Caps = { short: 500, long: 200 };

export interface CoverSize {
  /** YES tokens to buy (1 token pays 1 USDC if hit). */
  tokens: number;
  /** Tokens before the cap was applied. */
  uncapped: number;
  capped: boolean;
  cap: number;
}

/** BR-04: tokens = floor(margin_usd × coverage%), then capped by BR-07. */
export function coverSize(
  marginBase: bigint,
  coverage: CoveragePct,
  length: CoverLength,
  caps: Caps = DEFAULT_CAPS,
): CoverSize {
  if (marginBase < 0n) throw new Error('Margin must be ≥ 0');
  if (!COVERAGE_OPTIONS.includes(coverage)) throw new Error('Coverage must be 50, 75 or 100');
  const uncappedBig = (marginBase * BigInt(coverage)) / (100n * SCALE);
  const cap = isLongLength(length) ? caps.long : caps.short;
  const uncapped =
    uncappedBig > BigInt(Number.MAX_SAFE_INTEGER) ? Number.MAX_SAFE_INTEGER : Number(uncappedBig);
  const tokens = Math.min(uncapped, cap);
  return { tokens, uncapped, capped: uncapped > cap, cap };
}
