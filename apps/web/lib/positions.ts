import type { PerpPosition } from 'perps-adapter';

/** JSON shape of GET /api/positions (bigint money sent as base-unit strings). */
export interface PositionJson extends Omit<
  PerpPosition,
  'sizeUsd' | 'entryPrice' | 'markPrice' | 'marginUsd' | 'liquidationPrice'
> {
  sizeUsd: string;
  entryPrice: string;
  markPrice: string;
  marginUsd: string;
  liquidationPrice: string | null;
}

export interface PositionsResponse {
  wallet: string;
  updatedAt: number;
  venues: { venue: 'phoenix' | 'jupiter'; status: 'ok' | 'error' }[];
  positions: PositionJson[];
}

export type ClientPosition = PerpPosition;

export function toJson(p: PerpPosition): PositionJson {
  return {
    ...p,
    sizeUsd: p.sizeUsd.toString(),
    entryPrice: p.entryPrice.toString(),
    markPrice: p.markPrice.toString(),
    marginUsd: p.marginUsd.toString(),
    liquidationPrice: p.liquidationPrice === null ? null : p.liquidationPrice.toString(),
  };
}

export function fromJson(p: PositionJson): ClientPosition {
  return {
    ...p,
    sizeUsd: BigInt(p.sizeUsd),
    entryPrice: BigInt(p.entryPrice),
    markPrice: BigInt(p.markPrice),
    marginUsd: BigInt(p.marginUsd),
    liquidationPrice: p.liquidationPrice === null ? null : BigInt(p.liquidationPrice),
  };
}

/**
 * S-03 sort: positions you can cover first, then closest to liquidation first
 * (DESIGN Part C S-03). Covered status arrives with Feature 11.
 */
export function sortPositions(list: ClientPosition[]): ClientPosition[] {
  const distance = (p: ClientPosition) => {
    if (p.liquidationPrice === null || p.markPrice === 0n) return Number.POSITIVE_INFINITY;
    const d =
      p.markPrice > p.liquidationPrice
        ? p.markPrice - p.liquidationPrice
        : p.liquidationPrice - p.markPrice;
    return Number((d * 1_000_000n) / p.markPrice);
  };
  return [...list].sort((a, b) => {
    if (a.coverable !== b.coverable) return a.coverable ? -1 : 1;
    return distance(a) - distance(b);
  });
}
