/**
 * Interface text, by key. Source of truth: DESIGN.md Part E (UX writing).
 * Components never hard-code user-facing strings; they call t('key').
 * Only keys used by screens built so far are listed; more are added per feature.
 */
export const copy = {
  // §3 Global
  'nav.connect': 'Connect',

  // §4 S-01 Landing
  'hero.title': 'Liquidation cover for Solana perps.',
  'hero.sub': 'Pay a little. Keep your margin if the wick comes.',
  'landing.cta': 'Connect wallet',
  // Temporary (Feature 1 only): wallet connect ships in Feature 5. Remove this key then.
  'landing.ctaSoon': 'Wallet connection is coming in the next build.',
  'landing.howItWorks': 'How it works',
  'landing.step1': 'Connect your wallet',
  'landing.step2': 'Pick cover for a position',
  'landing.step3': 'Get USDC if price touches your strike',
  'landing.statsUsers': 'Traders',
  'landing.statsCovers': 'Covers bought',
  'landing.statsPaid': 'Paid out',
  'landing.resolutionsTitle': 'Latest results',
  'landing.noResolutions': 'No results yet. The first ones will show here with their proof.',
  'landing.demoMeterLabel': 'Example: SOL at {price}, covered at {strike}',

  // C-07 cushion meter labels (DESIGN Part D diagram) and caption (Part E builder.meterCaption)
  'meter.liq': 'Liq',
  'meter.strike': 'Strike',
  'meter.now': 'Now',
  'builder.meterCaption': '{amount} ({pct}) until cover pays',

  // Footer
  'footer.github': 'GitHub',
  'footer.home': 'Cushn home',
} as const;

export type CopyKey = keyof typeof copy;

/** Look up a copy key and fill `{name}` placeholders. Throws on a missing variable. */
export function t(key: CopyKey, vars: Record<string, string> = {}): string {
  return copy[key].replace(/\{(\w+)\}/g, (_, name: string) => {
    const value = vars[name];
    if (value === undefined) throw new Error(`Missing copy variable "${name}" for key "${key}"`);
    return value;
  });
}
