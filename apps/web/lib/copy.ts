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

  // §3 Global (navigation, banners, common)
  'nav.positions': 'Positions',
  'nav.covers': 'Covers',
  'nav.stats': 'Stats',
  'nav.more': 'More',
  'common.close': 'Close',
  'common.retry': 'Try again',
  'banner.offline': "You're offline. Showing the last data we had.",
  'banner.wrongNetwork':
    'Your wallet is on the wrong network. Switch to Solana {cluster} to continue.',
  'banner.buyingPaused':
    'New cover is paused while we check something. Your existing covers are safe and still pay out.',
  'banner.resolvingLate': "Results are taking longer than usual. Your payout isn't affected.",

  // C-05 status badge words (DESIGN Part C S-08 status table, Part B C-05)
  'status.live': 'Live',
  'status.touched': 'Touched',
  'status.ready': 'Ready',
  'status.redeemed': 'Redeemed',
  'status.expired': 'Expired',
  'status.resolving': 'Resolving',
  'status.new': 'New market',

  // §4 S-04 builder (used by C-06 quote breakdown)
  'builder.youPay': 'You pay',
  'builder.paidIfHit': 'Paid if hit',
  'builder.fee': 'Fee (2%)',
  'builder.payoutAt': 'Paid out at',
  'builder.nextPrice': 'New price in {s}s',
  'builder.quoteExpired': 'This price is out of date.',
  'builder.refreshQuote': 'Get a new price',
  'builder.opening': 'Opening market… {s}s',
  'builder.bestMatch': 'Best match · {gap} from your liq',
  'builder.gapWarn': 'Big gap: price could liquidate you without touching this strike.',
  'builder.beyondLiqWarn':
    'This strike is past your liquidation price. You could be liquidated before cover pays.',
  'error.quoteUnavailable': "Can't get a price right now. Retrying…",

  // C-07 meter no-data state (DESIGN Part D)
  'meter.noData': 'Price unavailable',
  // Screen-reader text for C-07 (sentence from DESIGN Part D C-07 a11y)
  'meter.a11y': '{asset} at {price}. Cover pays at {strike}, {pct} away.',
  'meter.a11yLiq': 'Liquidation at {liq}.',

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
