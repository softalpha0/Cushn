import { describe, expect, it } from 'vitest';
import { hedgeNotional, hedgePlan } from './hedge';

const usd = (n: number) => BigInt(Math.round(n * 1_000_000));

describe('hedge plan (Feature 28)', () => {
  it('worked example: $100 if SOL falls from $72 to $66 needs a $1,200 short', () => {
    // 72 − 66 = 6 → 6 / 72 = 8.33%; 100 / 0.0833 = 1,200; 1,200 / 72 = 16.67 SOL
    expect(hedgeNotional(usd(100), usd(72), usd(66))).toBe(usd(1200));
    const [line] = hedgePlan(
      [{ asset: 'SOL', direction: 'down', strikeRaw: usd(66), openRaw: usd(100) }],
      { SOL: usd(72) },
    );
    expect(line).toMatchObject({
      side: 'short',
      netRaw: usd(1200),
      netUnitsRaw: 16_666_667n,
      costIf5pctRaw: usd(60),
    });
  });

  it('nets "rises to" covers against "falls to" covers on the same asset', () => {
    // up: $50 if SOL rises 72 → 78: 50 × 72 / 6 = $600 long. Net 1,200 − 600 = $600 short.
    const [line] = hedgePlan(
      [
        { asset: 'SOL', direction: 'down', strikeRaw: usd(66), openRaw: usd(100) },
        { asset: 'SOL', direction: 'up', strikeRaw: usd(78), openRaw: usd(50) },
      ],
      { SOL: usd(72) },
    );
    expect(line).toMatchObject({
      downOpenRaw: usd(100),
      upOpenRaw: usd(50),
      shortRaw: usd(1200),
      longRaw: usd(600),
      side: 'short',
      netRaw: usd(600),
      costIf5pctRaw: usd(30),
    });
  });

  it('skips markets already past their strike and assets without a price', () => {
    expect(
      hedgePlan(
        [
          { asset: 'SOL', direction: 'down', strikeRaw: usd(75), openRaw: usd(100) },
          { asset: 'BTC', direction: 'down', strikeRaw: usd(60000), openRaw: usd(100) },
        ],
        { SOL: usd(72) },
      ),
    ).toEqual([]);
  });

  it('counts a distance under 1% as 1%', () => {
    // 72 → 71.99 is 0.014%; counted as 1% (0.72) → 100 × 72 / 0.72 = $10,000
    expect(hedgeNotional(usd(100), usd(72), usd(71.99))).toBe(usd(10000));
  });
});
