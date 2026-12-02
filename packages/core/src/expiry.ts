/**
 * BR-05 expiry schedule (D-1). Markets end at fixed UTC times; a chosen length maps to the
 * next scheduled expiry at least that far away — and at least MIN_SECS_TO_EXPIRY away
 * (pm-AMM minimum 300 s + transit buffer; found in Feature 2).
 */
export type CoverLength = '5m' | '15m' | '1h' | '4h' | '24h' | '7d' | '30d';

export const COVER_LENGTHS: readonly CoverLength[] = ['5m', '15m', '1h', '4h', '24h', '7d', '30d'];
export const MIN_SECS_TO_EXPIRY = 330;

const MIN = 60;
const HOUR = 3600;
const DAY = 86_400;
const WEEK = 7 * DAY;
/** 1970-01-05 00:00 UTC was a Monday (epoch day 0 was a Thursday). */
const FIRST_MONDAY = 4 * DAY;

export const LENGTH_SECS: Record<CoverLength, number> = {
  '5m': 5 * MIN,
  '15m': 15 * MIN,
  '1h': HOUR,
  '4h': 4 * HOUR,
  '24h': DAY,
  '7d': WEEK,
  '30d': 30 * DAY,
};

/** Long lengths use the smaller per-cover cap (BR-07). */
export function isLongLength(length: CoverLength): boolean {
  return length === '7d' || length === '30d';
}

const ceilToPeriod = (t: number, period: number, offset = 0) =>
  Math.ceil((t - offset) / period) * period + offset;

/** Next 00:00 UTC on the 1st of a month that is ≥ t. */
function nextMonthStart(t: number): number {
  const d = new Date(t * 1000);
  let start = Date.UTC(d.getUTCFullYear(), d.getUTCMonth(), 1) / 1000;
  if (start < t) start = Date.UTC(d.getUTCFullYear(), d.getUTCMonth() + 1, 1) / 1000;
  return start;
}

/**
 * Unix seconds of the market end for `length`, chosen at `nowSecs`.
 * Example (BR-05): "1h" at 14:20 UTC → 16:00 UTC.
 */
export function nextExpiry(length: CoverLength, nowSecs: number): number {
  if (!Number.isInteger(nowSecs) || nowSecs < 0)
    throw new Error('nowSecs must be a whole, non-negative number');
  const earliest = nowSecs + Math.max(LENGTH_SECS[length], MIN_SECS_TO_EXPIRY);
  switch (length) {
    case '5m':
      return ceilToPeriod(earliest, 5 * MIN);
    case '15m':
      return ceilToPeriod(earliest, 15 * MIN);
    case '1h':
      return ceilToPeriod(earliest, HOUR);
    case '4h':
      return ceilToPeriod(earliest, 4 * HOUR); // 00/04/08/12/16/20 UTC
    case '24h':
      return ceilToPeriod(earliest, DAY); // 00:00 UTC
    case '7d':
      return ceilToPeriod(earliest, WEEK, FIRST_MONDAY); // Monday 00:00 UTC
    case '30d':
      return nextMonthStart(earliest); // 1st of the month 00:00 UTC
  }
}

/** True if `endTs` sits on the schedule for `length` (V-12: "expiry is a scheduled expiry"). */
export function isScheduledExpiry(endTs: number, length: CoverLength): boolean {
  if (!Number.isInteger(endTs) || endTs <= 0) return false;
  switch (length) {
    case '5m':
      return endTs % (5 * MIN) === 0;
    case '15m':
      return endTs % (15 * MIN) === 0;
    case '1h':
      return endTs % HOUR === 0;
    case '4h':
      return endTs % (4 * HOUR) === 0;
    case '24h':
      return endTs % DAY === 0;
    case '7d':
      return (endTs - FIRST_MONDAY) % WEEK === 0;
    case '30d': {
      const d = new Date(endTs * 1000);
      return endTs % DAY === 0 && d.getUTCDate() === 1;
    }
  }
}
