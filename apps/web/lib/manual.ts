import { ASSETS, type Asset, type Side, toBase } from 'core';

/**
 * S-11 manual cover validation (PRODUCT V-10, V-11; DESIGN S-11).
 * Spaces are trimmed and commas accepted as thousands separators (A-37); letters, signs and
 * more than 6 decimals are rejected.
 */
export interface ManualInput {
  asset: Asset | '';
  side: Side | '';
  liq: string;
  margin: string;
}

export type ManualError =
  | { field: 'asset'; key: 'manual.errorAsset' }
  | { field: 'side'; key: 'manual.errorSide' }
  | { field: 'liq' | 'margin'; key: 'manual.errorNumber' }
  | { field: 'liq'; key: 'manual.errorLiqSide' | 'manual.errorLiqRange' | 'manual.errorNoPrice' }
  | { field: 'margin'; key: 'manual.errorMargin' };

export interface ManualValues {
  asset: Asset;
  side: Side;
  liq: bigint;
  margin: bigint;
}

const ONE = 1_000_000n;

/** "1,234.5 " → 1234500000n; null for anything that isn't a plain positive amount. */
export function parseAmount(text: string): bigint | null {
  const clean = text.replace(/[\s,]/g, '');
  if (!clean) return null;
  try {
    return toBase(clean);
  } catch {
    return null;
  }
}

/** Returns the field errors (in form order), or the parsed values when everything is valid. */
export function validateManual(
  input: ManualInput,
  price: bigint | null,
): { errors: ManualError[]; values: ManualValues | null } {
  const errors: ManualError[] = [];
  if (!ASSETS.includes(input.asset as Asset))
    errors.push({ field: 'asset', key: 'manual.errorAsset' });
  if (input.side !== 'long' && input.side !== 'short')
    errors.push({ field: 'side', key: 'manual.errorSide' });

  const liq = parseAmount(input.liq);
  if (liq === null || liq <= 0n) errors.push({ field: 'liq', key: 'manual.errorNumber' });
  else if (input.side === 'long' || input.side === 'short') {
    if (price === null || price <= 0n) errors.push({ field: 'liq', key: 'manual.errorNoPrice' });
    else if (input.side === 'long' ? liq >= price : liq <= price)
      errors.push({ field: 'liq', key: 'manual.errorLiqSide' });
    else if ((liq > price ? liq - price : price - liq) * 2n > price)
      errors.push({ field: 'liq', key: 'manual.errorLiqRange' });
  }

  const margin = parseAmount(input.margin);
  if (margin === null) errors.push({ field: 'margin', key: 'manual.errorNumber' });
  else if (margin < ONE || margin > 10_000n * ONE)
    errors.push({ field: 'margin', key: 'manual.errorMargin' });

  if (errors.length || liq === null || margin === null) return { errors, values: null };
  return {
    errors,
    values: { asset: input.asset as Asset, side: input.side as Side, liq, margin },
  };
}
