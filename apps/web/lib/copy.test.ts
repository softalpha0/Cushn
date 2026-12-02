import { describe, expect, it } from 'vitest';
import { copy, t } from './copy';

// DESIGN.md Part E §1 rule 6 + Part A §2.2: words Cushn never uses in the interface.
const BANNED = [
  'insurance',
  'insured',
  'policy',
  'premium',
  'claim',
  'guarantee',
  'risk-free',
  'never lose',
  'degen',
  'wagmi',
  'revolutionary',
  'seamless',
  'cutting-edge',
];

describe('copy', () => {
  it('has no empty strings', () => {
    for (const [key, text] of Object.entries(copy)) expect(text.trim(), key).not.toBe('');
  });

  // DESIGN Part E §8 FAQ #1 asks "Is this insurance?" only to answer "No"; that's the one exception.
  const ALLOWED: Record<string, string[]> = { 'faq.q1': ['insurance'] };

  it('contains no banned words', () => {
    for (const [key, text] of Object.entries(copy)) {
      if (ALLOWED[key]) {
        for (const word of BANNED.filter((w) => !ALLOWED[key]!.includes(w)))
          expect(text.toLowerCase(), `${key} uses "${word}"`).not.toContain(word);
        continue;
      }
      for (const word of BANNED)
        expect(text.toLowerCase(), `${key} uses "${word}"`).not.toContain(word);
    }
  });

  it('keeps buttons short (≤ 24 characters, Part E §1 rule 7)', () => {
    for (const key of ['nav.connect', 'landing.cta', 'landing.howItWorks'] as const) {
      expect(copy[key].length, key).toBeLessThanOrEqual(24);
    }
  });

  it('fills variables and fails loudly when one is missing', () => {
    expect(t('landing.demoMeterLabel', { price: '$150.00', strike: '$143.50' })).toBe(
      'Example: SOL at $150.00, covered at $143.50',
    );
    expect(() => t('landing.demoMeterLabel', { price: '$150.00' })).toThrow(/strike/);
  });
});
