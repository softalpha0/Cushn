/**
 * The one formatter module (DESIGN.md Part B §4). Components never format numbers by hand.
 * Money and prices are bigint in 6-decimal base units (USDC base units; price × 1e6),
 * so no floating-point rounding errors reach the screen.
 */

export type Asset = 'SOL' | 'ETH' | 'BTC';

const BASE_DECIMALS = 6;
const BASE = 10n ** BigInt(BASE_DECIMALS);

/** Round a 6-dp base-unit value to `dp` decimals (half up) and return "1234.56"-style text. */
function toFixedBase(value: bigint, dp: number): string {
  const negative = value < 0n;
  let abs = negative ? -value : value;
  const drop = BASE_DECIMALS - dp;
  if (drop > 0) {
    const unit = 10n ** BigInt(drop);
    abs = (abs + unit / 2n) / unit; // half-up rounding
  }
  const scale = 10n ** BigInt(dp);
  const whole = abs / scale;
  const frac = abs % scale;
  const text = dp > 0 ? `${whole}.${frac.toString().padStart(dp, '0')}` : `${whole}`;
  return negative ? `-${text}` : text;
}

/** Add thousands separators to the whole part of "1234567.89". */
function groupThousands(text: string): string {
  const [whole = '', frac] = text.split('.');
  const sign = whole.startsWith('-') ? '-' : '';
  const digits = sign ? whole.slice(1) : whole;
  const grouped = digits.replace(/\B(?=(\d{3})+(?!\d))/g, ',');
  return frac === undefined ? `${sign}${grouped}` : `${sign}${grouped}.${frac}`;
}

function withDollar(text: string): string {
  return text.startsWith('-') ? `-$${text.slice(1)}` : `$${text}`;
}

/** USD / USDC amount: `$6.12`, `$1,920.00`; positive values below $0.01 → `<$0.01`. */
export function formatUsd(baseUnits: bigint): string {
  if (baseUnits > 0n && baseUnits < BASE / 100n) return '<$0.01';
  return withDollar(groupThousands(toFixedBase(baseUnits, 2)));
}

/** Asset price or strike: SOL and ETH with 2 decimals, BTC with 0 (`$143.50`, `$3,105.00`, `$81,400`). */
export function formatPrice(asset: Asset, priceBase: bigint): string {
  const dp = asset === 'BTC' ? 0 : 2;
  return withDollar(groupThousands(toFixedBase(priceBase, dp)));
}

/** Whole numbers with separators (counts like traders, covers). */
export function formatCount(n: number): string {
  if (!Number.isInteger(n)) throw new Error(`formatCount expects an integer, got ${n}`);
  return groupThousands(String(n));
}

/** Percentage from a ratio (0.045 → `4.5%`), 1 decimal; positive values below 0.1% → `<0.1%`. */
export function formatPct(ratio: number): string {
  if (!Number.isFinite(ratio)) throw new Error(`formatPct expects a finite number, got ${ratio}`);
  const pct = ratio * 100;
  if (pct > 0 && pct < 0.1) return '<0.1%';
  return `${pct.toFixed(1)}%`;
}

/** Convert human dollars (e.g. "143.50") to 6-dp base units without floats. */
export function usdToBase(text: string): bigint {
  const match = /^(-)?(\d+)(?:\.(\d{1,6}))?$/.exec(text.trim());
  if (!match) throw new Error(`Not a valid amount: "${text}"`);
  const [, sign, whole = '0', frac = ''] = match;
  const value = BigInt(whole) * BASE + BigInt(frac.padEnd(BASE_DECIMALS, '0'));
  return sign ? -value : value;
}
