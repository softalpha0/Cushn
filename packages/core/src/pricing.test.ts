import { describe, expect, it } from 'vitest';
import { initialPriceBps, normCdf, touchProbability } from './pricing';
import { toBase } from './units';

const DAY = 86_400;

describe('normCdf', () => {
  it('matches standard table values', () => {
    expect(normCdf(0)).toBeCloseTo(0.5, 6);
    expect(normCdf(-0.87)).toBeCloseTo(0.1922, 4);
    expect(normCdf(1.96)).toBeCloseTo(0.975, 3);
  });
});

describe('touchProbability / initialPriceBps (decision Dec 2, option A)', () => {
  const base = {
    price: toBase('140'),
    strike: toBase('135'),
    direction: 'down' as const,
    volBps: 8000,
  };

  it('worked example: SOL $140, strike $135, 24h, 80% vol → about 38%', () => {
    expect(touchProbability({ ...base, secsToEnd: DAY })).toBeCloseTo(0.385, 2);
    expect(initialPriceBps({ ...base, secsToEnd: DAY })).toBeGreaterThan(3700);
    expect(initialPriceBps({ ...base, secsToEnd: DAY })).toBeLessThan(3950);
  });
  it('a 1h market that far away clamps to the 1% floor', () => {
    expect(initialPriceBps({ ...base, secsToEnd: 3600 })).toBe(100);
  });
  it('longer time and closer strikes raise the price', () => {
    const near = initialPriceBps({ ...base, strike: toBase('138'), secsToEnd: DAY });
    const far = initialPriceBps({ ...base, secsToEnd: DAY });
    const longer = initialPriceBps({ ...base, secsToEnd: 7 * DAY });
    expect(near).toBeGreaterThan(far);
    expect(longer).toBeGreaterThan(far);
  });
  it('up markets mirror down markets', () => {
    const up = initialPriceBps({ ...base, direction: 'up', strike: toBase('145'), secsToEnd: DAY });
    expect(up).toBeGreaterThan(3000);
    expect(up).toBeLessThan(4200);
  });
  it('a strike already crossed is a certain touch, clamped to 99%', () => {
    expect(initialPriceBps({ ...base, strike: toBase('141'), secsToEnd: DAY })).toBe(9900);
  });
  it('rejects bad input', () => {
    expect(() => touchProbability({ ...base, secsToEnd: 0 })).toThrow();
    expect(() => touchProbability({ ...base, volBps: 0, secsToEnd: DAY })).toThrow();
  });
});
