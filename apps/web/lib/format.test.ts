import { describe, expect, it } from 'vitest';
import { formatCount, formatPct, formatPrice, formatUsd, usdToBase } from './format';

// Examples come from DESIGN.md Part B §4.
describe('formatUsd', () => {
  it('formats with $ and 2 decimals', () => {
    expect(formatUsd(usdToBase('6.12'))).toBe('$6.12');
    expect(formatUsd(usdToBase('1920'))).toBe('$1,920.00');
    expect(formatUsd(0n)).toBe('$0.00');
  });
  it('shows <$0.01 for tiny positive amounts', () => {
    expect(formatUsd(1n)).toBe('<$0.01');
    expect(formatUsd(9_999n)).toBe('<$0.01');
    expect(formatUsd(10_000n)).toBe('$0.01');
  });
  it('rounds half up', () => {
    expect(formatUsd(usdToBase('0.125'))).toBe('$0.13');
    expect(formatUsd(usdToBase('8.164999'))).toBe('$8.16');
  });
  it('handles large and negative amounts', () => {
    expect(formatUsd(usdToBase('1234567.891'))).toBe('$1,234,567.89');
    expect(formatUsd(usdToBase('-5'))).toBe('-$5.00');
  });
});

describe('formatPrice', () => {
  it('uses 2 decimals for SOL and ETH, 0 for BTC', () => {
    expect(formatPrice('SOL', usdToBase('143.5'))).toBe('$143.50');
    expect(formatPrice('ETH', usdToBase('3105'))).toBe('$3,105.00');
    expect(formatPrice('BTC', usdToBase('81400'))).toBe('$81,400');
  });
});

describe('formatPct', () => {
  it('uses 1 decimal', () => {
    expect(formatPct(0.045)).toBe('4.5%');
    expect(formatPct(6.5 / 150)).toBe('4.3%');
    expect(formatPct(0)).toBe('0.0%');
  });
  it('shows <0.1% for tiny positive ratios', () => {
    expect(formatPct(0.0002)).toBe('<0.1%');
  });
  it('rejects non-finite input', () => {
    expect(() => formatPct(Number.NaN)).toThrow();
  });
});

describe('formatCount', () => {
  it('groups thousands and rejects fractions', () => {
    expect(formatCount(0)).toBe('0');
    expect(formatCount(12345)).toBe('12,345');
    expect(() => formatCount(1.5)).toThrow();
  });
});

describe('usdToBase', () => {
  it('parses dollar text into 6-dp base units', () => {
    expect(usdToBase('143.20')).toBe(143_200_000n);
    expect(usdToBase(' 1 ')).toBe(1_000_000n);
  });
  it('rejects bad input', () => {
    for (const bad of ['', 'abc', '1.2345678', '1,000', '$5']) {
      expect(() => usdToBase(bad)).toThrow();
    }
  });
});
