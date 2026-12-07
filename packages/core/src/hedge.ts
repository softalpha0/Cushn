/**
 * Hedge plan (Feature 28, F-26). Cushn's pool holds USDC, but what it owes depends on the price
 * of the asset: a "falls to" cover pays when the price drops, a "rises to" cover pays when it
 * climbs. So the hedge is on the asset, not the stablecoin:
 *
 *   - "falls to" cover paying P if price drops from S to K  →  short P × S / (S − K) of notional.
 *     If price touches K the short has gained notional × (S − K) / S = P, which pays the trader.
 *   - "rises to" cover  →  long P × S / (K − S), the mirror image.
 *
 * Shorts and longs on the same asset cancel, so only the net is hedged. The catch: if price moves
 * the other way the hedge loses money, so the plan also shows what a 5% move the wrong way costs.
 * Devnet shows the plan only; no orders are placed (BUILD row 28).
 *
 * All values are bigint in 6-dp base units (units.ts).
 */
import { SCALE, mulDivRound } from './units';

export interface HedgeMarket {
  asset: string;
  direction: 'up' | 'down';
  /** Strike in base units. */
  strikeRaw: bigint;
  /** USDC paid if this market's open cover hits, base units. */
  openRaw: bigint;
}

export interface HedgeLine {
  asset: string;
  /** Price the plan used, base units. */
  priceRaw: bigint;
  /** Paid if every open "falls to" cover hits. */
  downOpenRaw: bigint;
  /** Paid if every open "rises to" cover hits. */
  upOpenRaw: bigint;
  /** Short notional the "falls to" covers need on their own (USDC). */
  shortRaw: bigint;
  /** Long notional the "rises to" covers need on their own (USDC). */
  longRaw: bigint;
  /** Net hedge: 'short', 'long' or 'none' (they cancel). */
  side: 'short' | 'long' | 'none';
  /** Size of the net hedge in USDC notional. */
  netRaw: bigint;
  /** Size of the net hedge in units of the asset (6 dp). */
  netUnitsRaw: bigint;
  /** What the net hedge loses if price moves 5% against it. */
  costIf5pctRaw: bigint;
}

/** Distances under 1% are counted as 1%, so a cover right at its strike can't ask for a huge hedge. */
export const HEDGE_MIN_DISTANCE_BPS = 100n;
/** The "wrong way" move the plan prices, in basis points (5%). */
export const WRONG_WAY_BPS = 500n;

/** Notional (USDC) that earns `openRaw` if price moves from `priceRaw` to `strikeRaw`. */
export function hedgeNotional(openRaw: bigint, priceRaw: bigint, strikeRaw: bigint): bigint {
  if (openRaw <= 0n || priceRaw <= 0n) return 0n;
  const gap = priceRaw > strikeRaw ? priceRaw - strikeRaw : strikeRaw - priceRaw;
  const minGap = mulDivRound(priceRaw, HEDGE_MIN_DISTANCE_BPS, 10_000n);
  return mulDivRound(openRaw, priceRaw, gap > minGap ? gap : minGap);
}

/**
 * One line per asset that has open cover and a known price. Markets on the wrong side of the
 * price (already past the strike) are skipped: that cover is already owed, not something to hedge.
 */
export function hedgePlan(markets: HedgeMarket[], prices: Record<string, bigint>): HedgeLine[] {
  const by = new Map<string, HedgeLine>();
  for (const m of markets) {
    const priceRaw = prices[m.asset];
    if (!priceRaw || m.openRaw <= 0n) continue;
    const passed = m.direction === 'down' ? priceRaw <= m.strikeRaw : priceRaw >= m.strikeRaw;
    if (passed) continue;
    const line =
      by.get(m.asset) ??
      ({
        asset: m.asset,
        priceRaw,
        downOpenRaw: 0n,
        upOpenRaw: 0n,
        shortRaw: 0n,
        longRaw: 0n,
        side: 'none',
        netRaw: 0n,
        netUnitsRaw: 0n,
        costIf5pctRaw: 0n,
      } satisfies HedgeLine);
    const n = hedgeNotional(m.openRaw, priceRaw, m.strikeRaw);
    if (m.direction === 'down') {
      line.downOpenRaw += m.openRaw;
      line.shortRaw += n;
    } else {
      line.upOpenRaw += m.openRaw;
      line.longRaw += n;
    }
    by.set(m.asset, line);
  }
  return [...by.values()].map((l) => {
    const diff = l.shortRaw - l.longRaw;
    const netRaw = diff < 0n ? -diff : diff;
    return {
      ...l,
      side: diff > 0n ? 'short' : diff < 0n ? 'long' : 'none',
      netRaw,
      netUnitsRaw: mulDivRound(netRaw, SCALE, l.priceRaw),
      costIf5pctRaw: mulDivRound(netRaw, WRONG_WAY_BPS, 10_000n),
    };
  });
}
