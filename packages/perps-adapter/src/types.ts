import type { Asset, Side } from 'core';

/** Venues behind the adapter (BR-01, TDD D-10: Phoenix first, Jupiter second). */
export type Venue = 'phoenix' | 'jupiter';

/**
 * One open perp position, normalised across venues (TDD §8 perps-adapter).
 * Money and prices are bigint in 6-decimal base units, as in `core`.
 */
export interface PerpPosition {
  /** Stable id, e.g. "phoenix:3:SOL". */
  id: string;
  venue: Venue;
  asset: Asset;
  side: Side;
  /** Position size in the asset, as a decimal string (e.g. "10.5"). */
  size: string;
  /** Notional value at the mark price. */
  sizeUsd: bigint;
  entryPrice: bigint;
  markPrice: bigint;
  /** Collateral backing this position (isolated: its own subaccount; cross: the whole account). */
  marginUsd: bigint;
  /** Notional ÷ margin, 1 decimal. */
  leverage: number;
  /** Liquidation price, or null if none applies (e.g. cross-margin). */
  liquidationPrice: bigint | null;
  /**
   * 'venue': computed with the venue's own margin maths (Phoenix Rise SDK).
   * 'estimate': Cushn's estimate, entry × (1 ∓ collateral ÷ size) — used for Jupiter, which doesn't
   * publish its formula (TDD Q-6, Q-7). The UI labels estimates.
   */
  liquidationSource: 'venue' | 'estimate' | null;
  marginMode: 'isolated' | 'cross';
  /**
   * True only if there's a single, meaningful liquidation price to cover against.
   * Phoenix cross positions are false (account-level liquidation, BR-01 → manual cover).
   */
  coverable: boolean;
}

export interface VenueResult {
  venue: Venue;
  status: 'ok' | 'error';
  positions: PerpPosition[];
  /** Short developer-facing reason (logged; never shown raw to users). */
  error?: string;
}

/** Decimal string or number (USD) → 6-dp base units, without float drift past 6 decimals. */
export function usdToBase(value: string | number): bigint {
  const text = typeof value === 'number' ? value.toFixed(6) : value.trim();
  const match = /^(-)?(\d+)(?:\.(\d+))?$/.exec(text);
  if (!match) throw new Error(`Not a decimal number: "${value}"`);
  const [, sign, whole = '0', frac = ''] = match;
  const six = (frac + '000000').slice(0, 6);
  const roundUp = (frac[6] ?? '0') >= '5' ? 1n : 0n;
  const v = BigInt(whole) * 1_000_000n + BigInt(six) + roundUp;
  return sign ? -v : v;
}
