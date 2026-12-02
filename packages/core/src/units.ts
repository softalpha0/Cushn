/**
 * Units. All money and prices are bigint in 6-decimal base units (HACKATHON.md §8):
 *   1 USDC = 1_000_000n, and a price of $143.20 = 143_200_000n.
 * No floats ever touch money in this package.
 */
export const SCALE = 1_000_000n;

/** Parse "143.20" (dollars) into base units. Throws on anything that isn't a plain decimal. */
export function toBase(text: string): bigint {
  const match = /^(\d+)(?:\.(\d{1,6}))?$/.exec(text.trim());
  if (!match) throw new Error(`Not a valid amount: "${text}"`);
  const [, whole = '0', frac = ''] = match;
  return BigInt(whole) * SCALE + BigInt(frac.padEnd(6, '0'));
}

/** a × num / den, rounded half up. All inputs ≥ 0. */
export function mulDivRound(a: bigint, num: bigint, den: bigint): bigint {
  if (den <= 0n) throw new Error('Division by zero or negative');
  return (a * num + den / 2n) / den;
}

/** Round up to the next multiple of `step` (step > 0, value ≥ 0). */
export function ceilTo(value: bigint, step: bigint): bigint {
  return ((value + step - 1n) / step) * step;
}

/** Round down to a multiple of `step`. */
export function floorTo(value: bigint, step: bigint): bigint {
  return (value / step) * step;
}
