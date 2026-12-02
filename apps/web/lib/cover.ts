import {
  ASSETS,
  type Asset,
  COVER_LENGTHS,
  type CoverLength,
  type Side,
  nextExpiry,
  toBase,
} from 'core';

/** Base units → plain decimal for URLs and the worker API: 143500000n → "143.5". */
export function toDecimal(v: bigint): string {
  const whole = v / 1_000_000n;
  const frac = (v % 1_000_000n).toString().padStart(6, '0').replace(/0+$/, '');
  return frac ? `${whole}.${frac}` : `${whole}`;
}

/** What the builder needs about the position (from a position card, or manual cover later). */
export interface CoverTarget {
  asset: Asset;
  side: Side;
  liq: bigint;
  margin: bigint;
  leverage: number | null;
  venue: 'phoenix' | 'jupiter' | 'manual';
}

/** /cover/new?asset=SOL&side=long&liq=143.2&margin=100&lev=10&venue=phoenix */
export function coverHref(t: CoverTarget): string {
  const q = new URLSearchParams({
    asset: t.asset,
    side: t.side,
    liq: toDecimal(t.liq),
    margin: toDecimal(t.margin),
    venue: t.venue,
  });
  if (t.leverage !== null) q.set('lev', String(t.leverage));
  return `/cover/new?${q.toString()}`;
}

export function parseCoverTarget(q: URLSearchParams): CoverTarget | null {
  try {
    const asset = q.get('asset') as Asset;
    const side = q.get('side') as Side;
    if (!ASSETS.includes(asset) || (side !== 'long' && side !== 'short')) return null;
    const liq = toBase(q.get('liq') ?? '');
    const margin = toBase(q.get('margin') ?? '');
    if (liq <= 0n || margin <= 0n) return null;
    const lev = Number(q.get('lev'));
    const venue = (q.get('venue') ?? 'manual') as CoverTarget['venue'];
    return {
      asset,
      side,
      liq,
      margin,
      leverage: Number.isFinite(lev) && lev > 0 ? lev : null,
      venue: ['phoenix', 'jupiter'].includes(venue) ? venue : 'manual',
    };
  } catch {
    return null;
  }
}

/** Which cover length (if any) maps to this end time right now (to select an open market). */
export function lengthForExpiry(endTs: number, now: number): CoverLength | null {
  return COVER_LENGTHS.find((l) => nextExpiry(l, now) === endTs) ?? null;
}
