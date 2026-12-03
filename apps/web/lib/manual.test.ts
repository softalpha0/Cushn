import { describe, expect, it } from 'vitest';
import { parseAmount, validateManual } from './manual';

const PRICE = 150_000_000n; // $150.00
const ok = { asset: 'SOL' as const, side: 'long' as const, liq: '140', margin: '100' };
const keys = (r: ReturnType<typeof validateManual>) => r.errors.map((e) => `${e.field}:${e.key}`);

describe('parseAmount (A-37)', () => {
  it('accepts commas and spaces, rejects letters, signs and empties', () => {
    expect(parseAmount(' 1,234.5 ')).toBe(1_234_500_000n);
    expect(parseAmount('140')).toBe(140_000_000n);
    for (const bad of ['', '   ', 'abc', '14o', '-140', '+140', '1e3', '1.1234567', '.5'])
      expect(parseAmount(bad)).toBeNull();
  });
});

describe('validateManual (V-10, V-11)', () => {
  it('AC-16: SOL long, liq $140, margin $100 is valid', () => {
    const r = validateManual(ok, PRICE);
    expect(r.errors).toEqual([]);
    expect(r.values).toEqual({
      asset: 'SOL',
      side: 'long',
      liq: 140_000_000n,
      margin: 100_000_000n,
    });
  });

  it('flags every empty field, in form order', () => {
    expect(keys(validateManual({ asset: '', side: '', liq: '', margin: '' }, PRICE))).toEqual([
      'asset:manual.errorAsset',
      'side:manual.errorSide',
      'liq:manual.errorNumber',
      'margin:manual.errorNumber',
    ]);
  });

  it('rejects letters and negative numbers', () => {
    expect(keys(validateManual({ ...ok, liq: 'abc', margin: '-5' }, PRICE))).toEqual([
      'liq:manual.errorNumber',
      'margin:manual.errorNumber',
    ]);
    expect(keys(validateManual({ ...ok, liq: '0' }, PRICE))).toEqual(['liq:manual.errorNumber']);
  });

  it('rejects a liquidation price on the wrong side of the current price', () => {
    expect(keys(validateManual({ ...ok, liq: '160' }, PRICE))).toEqual(['liq:manual.errorLiqSide']);
    expect(keys(validateManual({ ...ok, liq: '150' }, PRICE))).toEqual(['liq:manual.errorLiqSide']);
    expect(keys(validateManual({ ...ok, side: 'short', liq: '140' }, PRICE))).toEqual([
      'liq:manual.errorLiqSide',
    ]);
    expect(validateManual({ ...ok, side: 'short', liq: '160' }, PRICE).errors).toEqual([]);
  });

  it('rejects more than 50% from the current price (huge values)', () => {
    expect(validateManual({ ...ok, liq: '75' }, PRICE).errors).toEqual([]); // exactly 50%
    expect(keys(validateManual({ ...ok, liq: '74.99' }, PRICE))).toEqual([
      'liq:manual.errorLiqRange',
    ]);
    expect(keys(validateManual({ ...ok, side: 'short', liq: '999,999' }, PRICE))).toEqual([
      'liq:manual.errorLiqRange',
    ]);
  });

  it('keeps margin between $1 and $10,000', () => {
    expect(validateManual({ ...ok, margin: '1' }, PRICE).errors).toEqual([]);
    expect(validateManual({ ...ok, margin: '10,000' }, PRICE).errors).toEqual([]);
    expect(keys(validateManual({ ...ok, margin: '0.99' }, PRICE))).toEqual([
      'margin:manual.errorMargin',
    ]);
    expect(keys(validateManual({ ...ok, margin: '10000.01' }, PRICE))).toEqual([
      'margin:manual.errorMargin',
    ]);
  });

  it("won't guess the side rule without a current price", () => {
    expect(keys(validateManual(ok, null))).toEqual(['liq:manual.errorNoPrice']);
  });
});
