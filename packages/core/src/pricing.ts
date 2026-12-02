import type { Direction } from './market';

/**
 * Starting YES price for a new touch market (decision Dec 2, option A).
 *
 * Chance that price touches the strike before the end, from the reflection principle for a
 * driftless random walk in log-price:  P(touch) = 2 · N(−|ln(K/S)| / (σ · √T)),
 * with σ = yearly volatility and T = years to the end. Clamped to pm-AMM's 1%–99% range.
 *
 * This is a probability, not money, so floats are fine here (money stays bigint elsewhere).
 */
export const MIN_PRICE_BPS = 100;
export const MAX_PRICE_BPS = 9_900;
const SECS_PER_YEAR = 365 * 86_400;

/** Standard normal CDF (Abramowitz & Stegun 7.1.26, error < 1.5e-7). */
export function normCdf(x: number): number {
  const t = 1 / (1 + 0.3275911 * (Math.abs(x) / Math.SQRT2));
  const poly =
    t *
    (0.254829592 + t * (-0.284496736 + t * (1.421413741 + t * (-1.453152027 + t * 1.061405429))));
  const erf = 1 - poly * Math.exp(-(x * x) / 2);
  return x >= 0 ? (1 + erf) / 2 : (1 - erf) / 2;
}

export function touchProbability(p: {
  price: bigint;
  strike: bigint;
  direction: Direction;
  secsToEnd: number;
  /** Yearly volatility in basis points (8000 = 80%). */
  volBps: number;
}): number {
  if (p.price <= 0n || p.strike <= 0n) throw new Error('Prices must be > 0');
  if (!(p.secsToEnd > 0)) throw new Error('secsToEnd must be > 0');
  if (!(p.volBps > 0)) throw new Error('volBps must be > 0');
  const alreadyTouched = p.direction === 'down' ? p.strike >= p.price : p.strike <= p.price;
  if (alreadyTouched) return 1;
  const distance = Math.abs(Math.log(Number(p.strike) / Number(p.price)));
  const spread = (p.volBps / 10_000) * Math.sqrt(p.secsToEnd / SECS_PER_YEAR);
  return Math.min(1, 2 * normCdf(-distance / spread));
}

/** touchProbability in basis points, clamped to pm-AMM's allowed 100..9900. */
export function initialPriceBps(p: Parameters<typeof touchProbability>[0]): number {
  const bps = Math.round(touchProbability(p) * 10_000);
  return Math.min(MAX_PRICE_BPS, Math.max(MIN_PRICE_BPS, bps));
}
