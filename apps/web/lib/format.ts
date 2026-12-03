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

export interface TimeOptions {
  /** "now" in unix seconds, to decide Today / Tomorrow. */
  now: number;
  /** IANA zone; defaults to the device's zone. Tests pass one so results don't depend on the machine. */
  timeZone?: string;
  /** Add the UTC time in brackets (detail views, DESIGN §4). */
  withUtc?: boolean;
}

function dayKey(ts: number, timeZone?: string): string {
  return new Intl.DateTimeFormat('en-CA', {
    timeZone,
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
  }).format(new Date(ts * 1000));
}

/**
 * Device-local time first (DESIGN Part B §4): "Today 5:00 PM", "Tomorrow 1:00 AM",
 * "Mon 7 Dec, 1:00 AM"; with `withUtc`: "Today 5:00 PM (16:00 UTC)". 12/24 h follows the device.
 */
export function formatTime(ts: number, opts: TimeOptions): string {
  const date = new Date(ts * 1000);
  const time = new Intl.DateTimeFormat(undefined, {
    timeZone: opts.timeZone,
    hour: 'numeric',
    minute: '2-digit',
  }).format(date);
  const today = dayKey(opts.now, opts.timeZone);
  const tomorrow = dayKey(opts.now + 86_400, opts.timeZone);
  const key = dayKey(ts, opts.timeZone);
  let text: string;
  if (key === today) text = `Today ${time}`;
  else if (key === tomorrow) text = `Tomorrow ${time}`;
  else {
    const day = new Intl.DateTimeFormat('en-GB', {
      timeZone: opts.timeZone,
      weekday: 'short',
      day: 'numeric',
      month: 'short',
    }).format(date);
    text = `${day.replace(',', '')}, ${time}`;
  }
  if (!opts.withUtc) return text;
  const utc = new Intl.DateTimeFormat('en-GB', {
    timeZone: 'UTC',
    hour: '2-digit',
    minute: '2-digit',
    hourCycle: 'h23',
  }).format(date);
  return `${text} (${utc} UTC)`;
}

/** Spoken form for screen readers: 6_120_000n → "6 dollars 12 cents" (DESIGN Part D C-06 a11y). */
export function spokenUsd(baseUnits: bigint): string {
  const cents = (baseUnits + 5_000n) / 10_000n;
  const dollars = cents / 100n;
  const rest = cents % 100n;
  const d = `${dollars} dollar${dollars === 1n ? '' : 's'}`;
  return rest === 0n ? d : `${d} ${rest} cent${rest === 1n ? '' : 's'}`;
}

/** Addresses and signatures: first 4 + "…" + last 4 (DESIGN Part B §4). */
export function formatAddress(address: string): string {
  return address.length <= 9 ? address : `${address.slice(0, 4)}…${address.slice(-4)}`;
}

/**
 * C-09 Countdown text (DESIGN Part B): long → "2h 05m" / "3d 4h"; short (< 1 h) → "42:10";
 * ended → "0:00".
 */
export function formatCountdown(secs: number): string {
  const s = Math.max(0, Math.floor(secs));
  const d = Math.floor(s / 86_400);
  const h = Math.floor((s % 86_400) / 3600);
  const m = Math.floor((s % 3600) / 60);
  const sec = s % 60;
  if (d > 0) return `${d}d ${h}h`;
  if (h > 0) return `${h}h ${String(m).padStart(2, '0')}m`;
  return `${m}:${String(sec).padStart(2, '0')}`;
}

/**
 * How many times the cost a win pays (Feature 25, F-23): payout ÷ cost, e.g. "51x" or "4.3x".
 * Whole numbers from 10x up, one decimal below; rounded down so it never overstates. Null if no cost.
 */
export function formatMultiple(payoutBase: bigint, costBase: bigint): string | null {
  if (costBase <= 0n || payoutBase <= 0n) return null;
  const tenths = (payoutBase * 10n) / costBase; // floor
  return tenths >= 100n ? `${tenths / 10n}x` : `${tenths / 10n}.${tenths % 10n}x`;
}
