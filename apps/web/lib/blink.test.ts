import { describe, expect, it } from 'vitest';
import {
  actionHeaders,
  blinkCard,
  blinkErrorText,
  blinkShareUrl,
  boughtMessage,
  capForLength,
  parseChoice,
  sizeLabel,
  sizeValue,
  sizesUnder,
} from './blink';

const M = {
  pubkey: 'J37fYbgh98XVbr1R5kBK89VgKcfZ4KJhZbJKDUBtoyoB',
  asset: 'SOL',
  direction: 'down' as const,
  strike: '57',
  startTs: Date.UTC(2026, 11, 3, 22, 0) / 1000,
  endTs: Date.UTC(2026, 11, 3, 23, 0) / 1000,
};
const q = (s: string) => new URLSearchParams(s);

describe('Blink helpers (Feature 22)', () => {
  it('sends the Actions headers for the right chain', () => {
    const h = actionHeaders('devnet');
    expect(h['access-control-allow-origin']).toBe('*');
    expect(h['x-blockchain-ids']).toBe('solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1');
    expect(actionHeaders('mainnet-beta')['x-blockchain-ids']).toBe(
      'solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp',
    );
    expect(h['x-action-version']).toBeTruthy();
  });

  it('caps by length (BR-07): 500 up to 24 h, 200 for 7d/30d', () => {
    expect(capForLength(0, 24 * 3600)).toBe(500);
    expect(capForLength(0, 7 * 24 * 3600)).toBe(200);
    expect(sizesUnder(500)).toEqual([50, 100, 250]);
    expect(sizesUnder(200)).toEqual([50, 100]);
  });

  it('builds a dial.to share link (devnet flag only on devnet)', () => {
    const dev = blinkShareUrl('https://cushn.app', M.pubkey, 'devnet');
    expect(dev).toBe(
      `https://dial.to/?action=${encodeURIComponent(`solana-action:https://cushn.app/api/actions/cover/${M.pubkey}`)}&cluster=devnet`,
    );
    expect(blinkShareUrl('https://cushn.app', M.pubkey, 'mainnet-beta')).not.toContain('cluster');
  });

  it('requires the risk tick box on every buy (F-17)', () => {
    expect(parseChoice(q('size=100:3120000'), 500)).toEqual({
      ok: false,
      message: 'Tick the box to confirm you understand the risk.',
    });
    expect(parseChoice(q('size=100:3120000&accept={accept}'), 500).ok).toBe(false);
  });

  it('reads a fixed size with the shown cost, or a custom amount', () => {
    expect(parseChoice(q(`size=${sizeValue(100, 3120000)}&accept=yes`), 500)).toEqual({
      ok: true,
      tokens: 100,
      shownUsdcInRaw: 3120000,
    });
    expect(parseChoice(q('size=custom&custom=$75&accept=yes'), 500)).toEqual({
      ok: true,
      tokens: 75,
    });
    expect(parseChoice(q('size=custom&custom={custom}&accept=yes'), 500).ok).toBe(false);
    expect(parseChoice(q('size=custom&custom=12.5&accept=yes'), 500).ok).toBe(false);
  });

  it('never goes over the cap', () => {
    expect(parseChoice(q('size=custom&custom=201&accept=yes'), 200)).toEqual({
      ok: false,
      message: 'Enter a whole-dollar payout from $1 to $200.',
    });
    expect(parseChoice(q('size=250:1&accept=yes'), 200).ok).toBe(false);
    expect(parseChoice(q('accept=yes'), 500)).toEqual({ ok: false, message: 'Pick a cover size.' });
  });

  it('card text: what it pays, when, and that it can pay nothing', () => {
    const c = blinkCard(M, 'devnet');
    expect(c.title).toBe('Cushn cover: SOL drops to $57.00');
    expect(c.description).toContain('Pays $1 per token if SOL falls to $57.00');
    expect(c.description).toContain('before 23:00 UTC, Dec 3');
    expect(c.description).toContain('expires and pays nothing');
    expect(c.description).toContain('Devnet test market');
    expect(blinkCard({ ...M, direction: 'up' }, 'mainnet-beta').title).toBe(
      'Cushn cover: SOL rises to $57.00',
    );
    expect(sizeLabel(100, 3_120_000)).toBe('$100 payout · costs $3.12');
    expect(sizeLabel(250, null)).toBe('$250 payout');
    expect(boughtMessage(M, 100)).toBe(
      'Cover bought: $100 if SOL touches $57.00 by 23:00 UTC, Dec 3. See it in Cushn → My covers.',
    );
  });

  it('explains refusals in plain words, with no banned words', () => {
    expect(blinkErrorText('BUYING_PAUSED')).toContain('paused');
    expect(blinkErrorText('WALLET_CAP', { left: '400' })).toContain('$400');
    expect(blinkErrorText('anything')).toContain("Can't prepare the buy");
    const all = [
      ...[
        'BUYING_PAUSED',
        'MARKET_CLOSED',
        'MARKET_TOUCHED',
        'PRICE_CHANGED',
        'NOT_ENOUGH_USDC',
        'NOT_ENOUGH_SOL',
        'NO_LIQUIDITY',
        'WALLET_CAP',
        'NO_MARKET',
      ].map((c) => blinkErrorText(c)),
      blinkCard(M, 'devnet').description,
    ].join(' ');
    for (const w of ['insurance', 'insured', 'policy', 'premium', 'claim', 'guarantee'])
      expect(all.toLowerCase()).not.toContain(w);
  });
});
