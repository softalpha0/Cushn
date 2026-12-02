import { describe, expect, it } from 'vitest';
import {
  basisGap,
  coverSize,
  creatorShare,
  distanceBps,
  estimateLiquidationPrice,
  feeOnInput,
  isScheduledExpiry,
  isTooClose,
  marketDirection,
  nextExpiry,
  preferExistingStrike,
  stepStrike,
  suggestStrike,
  toBase,
  withFee,
  COVER_LENGTHS,
} from './index';

const $ = toBase; // $('143.20') → 143_200_000n
const utc = (y: number, mo: number, d: number, h = 0, mi = 0, s = 0) =>
  Date.UTC(y, mo - 1, d, h, mi, s) / 1000;

describe('worked example (HACKATHON §4, TDD §2)', () => {
  // 10x long SOL at $150, margin $100 → liq ≈ $135; 100 YES at $0.08 = $8.00 + 2% = $8.16; Cushn earns $0.08.
  it('matches every number', () => {
    expect(estimateLiquidationPrice($('150'), 10, 'long')).toBe($('135'));
    expect(coverSize($('100'), 100, '1h').tokens).toBe(100);
    const cost = 100n * $('0.08');
    expect(cost).toBe($('8'));
    expect(feeOnInput(cost)).toBe($('0.16'));
    expect(withFee(cost)).toBe($('8.16'));
    expect(creatorShare(feeOnInput(cost))).toBe($('0.08'));
  });
});

describe('estimateLiquidationPrice', () => {
  it('handles long and short', () => {
    expect(estimateLiquidationPrice($('150'), 10, 'short')).toBe($('165'));
    expect(estimateLiquidationPrice($('150'), 2.5, 'long')).toBe($('90'));
    expect(estimateLiquidationPrice($('81400'), 5, 'long')).toBe($('65120'));
  });
  it('rejects bad input', () => {
    expect(() => estimateLiquidationPrice($('150'), 1, 'long')).toThrow();
    expect(() => estimateLiquidationPrice($('150'), 1001, 'long')).toThrow();
    expect(() => estimateLiquidationPrice($('150'), Number.NaN, 'long')).toThrow();
    expect(() => estimateLiquidationPrice(0n, 10, 'long')).toThrow();
  });
});

describe('suggestStrike (BR-03)', () => {
  it('AC-03: SOL long liq $143.20 → strike $143.50, gap 0.2%', () => {
    const s = suggestStrike({ asset: 'SOL', side: 'long', liq: $('143.20'), price: $('150') });
    expect(s).toEqual({ strike: $('143.50'), direction: 'down', adjustedForPrice: false });
    const gap = basisGap({ strike: s.strike, liq: $('143.20'), side: 'long' });
    expect(gap.gapBps).toBe(21); // (143.50 − 143.20) ÷ 143.20 = 0.21%
    expect(gap.warn).toBe(false);
  });
  it('rounds short positions down', () => {
    const s = suggestStrike({ asset: 'SOL', side: 'short', liq: $('156.80'), price: $('150') });
    expect(s.strike).toBe($('156.50'));
    expect(s.direction).toBe('up');
  });
  it('uses each asset grid', () => {
    expect(
      suggestStrike({ asset: 'ETH', side: 'long', liq: $('3101'), price: $('3400') }).strike,
    ).toBe($('3105'));
    expect(
      suggestStrike({ asset: 'BTC', side: 'long', liq: $('81321'), price: $('90000') }).strike,
    ).toBe($('81350'));
    expect(
      suggestStrike({ asset: 'BTC', side: 'short', liq: $('98049'), price: $('90000') }).strike,
    ).toBe($('98000'));
  });
  it('keeps a liq price that is already on the grid', () => {
    expect(
      suggestStrike({ asset: 'SOL', side: 'long', liq: $('143.50'), price: $('150') }).strike,
    ).toBe($('143.50'));
  });
  it('moves away from the price when within 0.5%', () => {
    // price $144: a down strike must be ≤ $143.28. Ceil($143.80) = $144.00 → $143.50 → $143.00.
    const s = suggestStrike({ asset: 'SOL', side: 'long', liq: $('143.80'), price: $('144') });
    expect(s.strike).toBe($('143'));
    expect(s.adjustedForPrice).toBe(true);
    expect(basisGap({ strike: s.strike, liq: $('143.80'), side: 'long' })).toMatchObject({
      beyondLiq: true,
      warn: true,
    });
  });
});

describe('isTooClose', () => {
  it('applies 0.5% on the right side for each direction', () => {
    expect(isTooClose($('143.28'), $('144'), 'down')).toBe(false); // exactly 0.5% below
    expect(isTooClose($('143.29'), $('144'), 'down')).toBe(true);
    expect(isTooClose($('144.72'), $('144'), 'up')).toBe(false); // exactly 0.5% above
    expect(isTooClose($('144.71'), $('144'), 'up')).toBe(true);
  });
});

describe('stepStrike', () => {
  const base = { asset: 'SOL' as const, side: 'long' as const, price: $('150') };
  it('moves one grid step', () => {
    expect(stepStrike({ ...base, strike: $('143.50'), move: 'up' })).toBe($('144'));
    expect(stepStrike({ ...base, strike: $('143.50'), move: 'down' })).toBe($('143'));
  });
  it('blocks steps that get too close to the price, or go to zero', () => {
    expect(stepStrike({ ...base, strike: $('149'), move: 'up' })).toBeNull(); // $149.50 > $149.25 limit
    expect(stepStrike({ ...base, strike: $('0.5'), move: 'down' })).toBeNull();
  });
});

describe('preferExistingStrike', () => {
  const base = {
    asset: 'SOL' as const,
    side: 'long' as const,
    strike: $('143.50'),
    price: $('150'),
  };
  it('picks an existing market within one step (tie → pays earlier)', () => {
    expect(preferExistingStrike({ ...base, existing: [$('143'), $('144')] })).toBe($('144'));
    expect(preferExistingStrike({ ...base, existing: [$('143')] })).toBe($('143'));
  });
  it('keeps the suggestion when it exists or nothing is near', () => {
    expect(preferExistingStrike({ ...base, existing: [$('143.50'), $('144')] })).toBe($('143.50'));
    expect(preferExistingStrike({ ...base, existing: [$('145')] })).toBe($('143.50'));
  });
});

describe('marketDirection', () => {
  it('maps long → down, short → up', () => {
    expect(marketDirection('long')).toBe('down');
    expect(marketDirection('short')).toBe('up');
  });
});

describe('nextExpiry (BR-05)', () => {
  const at1420 = utc(2026, 12, 1, 14, 20); // Tuesday
  it('BR-05 example: "1h" at 14:20 → 16:00', () => {
    expect(nextExpiry('1h', at1420)).toBe(utc(2026, 12, 1, 16));
  });
  it('maps every length to the next scheduled end at least that far away', () => {
    expect(nextExpiry('5m', at1420)).toBe(utc(2026, 12, 1, 14, 30)); // earliest 14:25:30 (330 s floor)
    expect(nextExpiry('15m', at1420)).toBe(utc(2026, 12, 1, 14, 45));
    expect(nextExpiry('4h', at1420)).toBe(utc(2026, 12, 1, 20));
    expect(nextExpiry('24h', at1420)).toBe(utc(2026, 12, 3));
    expect(nextExpiry('7d', at1420)).toBe(utc(2026, 12, 14)); // Monday 00:00
    expect(nextExpiry('30d', at1420)).toBe(utc(2027, 1, 1)); // 1st of the month
  });
  it('never ends sooner than 330 s, even for 5m', () => {
    for (let s = 0; s < 600; s += 7) {
      const now = at1420 + s;
      expect(nextExpiry('5m', now) - now).toBeGreaterThanOrEqual(330);
    }
  });
  it('accepts an exact boundary', () => {
    expect(nextExpiry('1h', utc(2026, 12, 1, 15))).toBe(utc(2026, 12, 1, 16));
  });
  it('crosses midnight, month end, year end', () => {
    expect(nextExpiry('24h', utc(2026, 12, 31, 23, 59, 50))).toBe(utc(2027, 1, 2));
    expect(nextExpiry('1h', utc(2026, 12, 31, 23, 30))).toBe(utc(2027, 1, 1, 1));
    expect(nextExpiry('30d', utc(2027, 1, 31, 12))).toBe(utc(2027, 4, 1)); // Mar 2 → Apr 1
    expect(nextExpiry('7d', utc(2026, 12, 7))).toBe(utc(2026, 12, 14)); // Monday 00:00 → next Monday
  });
  it('produces expiries that pass the schedule check', () => {
    for (const length of COVER_LENGTHS) {
      expect(isScheduledExpiry(nextExpiry(length, at1420), length)).toBe(true);
    }
  });
  it('rejects off-schedule expiries (V-12)', () => {
    expect(isScheduledExpiry(utc(2026, 12, 1, 16, 5), '1h')).toBe(false);
    expect(isScheduledExpiry(utc(2026, 12, 15), '7d')).toBe(false); // a Tuesday
    expect(isScheduledExpiry(utc(2026, 12, 2), '30d')).toBe(false);
    expect(() => nextExpiry('1h', -1)).toThrow();
  });
});

describe('coverSize (BR-04, BR-07)', () => {
  it('AC-12: margin $100 at 75% → 75 tokens', () => {
    expect(coverSize($('100'), 75, '1h')).toEqual({
      tokens: 75,
      uncapped: 75,
      capped: false,
      cap: 500,
    });
  });
  it('rounds down to whole tokens', () => {
    expect(coverSize($('100.99'), 50, '1h').tokens).toBe(50);
    expect(coverSize($('0.99'), 100, '1h').tokens).toBe(0);
    expect(coverSize(0n, 100, '1h').tokens).toBe(0);
  });
  it('applies the short and long caps', () => {
    expect(coverSize($('5000'), 100, '24h')).toMatchObject({ tokens: 500, capped: true, cap: 500 });
    expect(coverSize($('500'), 100, '7d')).toMatchObject({ tokens: 200, capped: true, cap: 200 });
    expect(coverSize($('999999999999'), 100, '1h').tokens).toBe(500);
  });
  it('takes caps as settings', () => {
    expect(coverSize($('100'), 100, '1h', { short: 50, long: 20 }).tokens).toBe(50);
  });
  it('rejects invalid input', () => {
    expect(() => coverSize(-1n, 100, '1h')).toThrow();
    expect(() => coverSize($('100'), 60 as never, '1h')).toThrow();
  });
});

describe('fees (BR-08)', () => {
  it('takes 2% of the USDC leg, half to the creator', () => {
    expect(feeOnInput($('81.63'))).toBe($('1.6326'));
    expect(creatorShare($('1.6326'))).toBe($('0.8163'));
    expect(feeOnInput(1n)).toBe(0n);
    expect(() => feeOnInput(-1n)).toThrow();
  });
});

describe('basisGap (BR-15) and distanceBps', () => {
  it('warns above 3% or when the strike is past liquidation', () => {
    expect(basisGap({ strike: $('147.50'), liq: $('143.20'), side: 'long' })).toMatchObject({
      gapBps: 300,
      warn: false,
    });
    expect(basisGap({ strike: $('148'), liq: $('143.20'), side: 'long' })).toMatchObject({
      warn: true,
      beyondLiq: false,
    });
    expect(basisGap({ strike: $('156'), liq: $('156.80'), side: 'short' })).toMatchObject({
      beyondLiq: false,
    });
    expect(basisGap({ strike: $('157'), liq: $('156.80'), side: 'short' })).toMatchObject({
      beyondLiq: true,
      warn: true,
    });
  });
  it('measures distance from price ("4.5% away", DESIGN Part C S-03)', () => {
    expect(distanceBps($('150'), $('143.20'))).toBe(453);
  });
});

describe('toBase', () => {
  it('parses dollars without floats', () => {
    expect(toBase('143.2')).toBe(143_200_000n);
    expect(toBase('0.000001')).toBe(1n);
    for (const bad of ['', '-1', '1.2345678', '1,000', 'abc']) expect(() => toBase(bad)).toThrow();
  });
});
