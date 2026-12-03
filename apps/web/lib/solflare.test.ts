import { describe, expect, it } from 'vitest';
import { phantomBrowseUrl, shouldOfferSolflare, solflareBrowseUrl } from './solflare';

const IPHONE =
  'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) AppleWebKit/605.1.15 (KHTML, like Gecko) Version/18.0 Mobile/15E148 Safari/604.1';
const DESKTOP =
  'Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 Chrome/131 Safari/537.36';

describe('Open in Solflare (F-18, TDD §13.6)', () => {
  it('builds the browse deeplink with both parts URL-encoded', () => {
    expect(solflareBrowseUrl('https://cushn.app/?a=1', 'https://cushn.app')).toBe(
      'https://solflare.com/ul/v1/browse/https%3A%2F%2Fcushn.app%2F%3Fa%3D1?ref=https%3A%2F%2Fcushn.app',
    );
  });
  it("builds Phantom's browse deeplink the same way (docs.phantom.com)", () => {
    expect(phantomBrowseUrl('https://cushn.app/?a=1', 'https://cushn.app')).toBe(
      'https://phantom.com/ul/browse/https%3A%2F%2Fcushn.app%2F%3Fa%3D1?ref=https%3A%2F%2Fcushn.app',
    );
  });
  it('is offered on a phone browser only, not on desktop or inside a wallet browser', () => {
    expect(shouldOfferSolflare({ navigator: { userAgent: IPHONE } })).toBe(true);
    expect(shouldOfferSolflare({ navigator: { userAgent: DESKTOP } })).toBe(false);
    expect(shouldOfferSolflare({ navigator: { userAgent: IPHONE }, solana: {} })).toBe(false);
    expect(shouldOfferSolflare({ navigator: { userAgent: `${IPHONE} Solflare` } })).toBe(false);
    expect(shouldOfferSolflare({ navigator: { userAgent: IPHONE }, phantom: {} })).toBe(false);
  });
});
