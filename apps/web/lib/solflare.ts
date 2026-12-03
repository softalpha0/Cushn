/** TDD §13.6 browse deeplink: opens a page inside Solflare's in-app browser. */
export function solflareBrowseUrl(pageUrl: string, origin: string): string {
  return `https://solflare.com/ul/v1/browse/${encodeURIComponent(pageUrl)}?ref=${encodeURIComponent(origin)}`;
}

/** Phantom's browse deeplink (docs.phantom.com › Deeplinks › Browse): same shape as Solflare's. */
export function phantomBrowseUrl(pageUrl: string, origin: string): string {
  return `https://phantom.com/ul/browse/${encodeURIComponent(pageUrl)}?ref=${encodeURIComponent(origin)}`;
}

/**
 * F-18: show "Open in Solflare" only on phones, and not when already inside a wallet's browser
 * (those inject a wallet object or name themselves in the user agent).
 */
export function shouldOfferSolflare(w: {
  navigator: { userAgent: string };
  solana?: unknown;
  solflare?: unknown;
  phantom?: unknown;
}): boolean {
  const ua = w.navigator.userAgent;
  const mobile = /Android|iPhone|iPad|iPod/i.test(ua);
  const inWallet = Boolean(w.solana || w.solflare || w.phantom) || /Solflare|Phantom/i.test(ua);
  return mobile && !inWallet;
}
