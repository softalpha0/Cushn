import { screen, waitFor } from '@testing-library/react';
import { COVER_LENGTHS, nextExpiry, toBase } from 'core';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { coverHref, lengthForExpiry, parseCoverTarget } from '@/lib/cover';
import { renderWithWallet, search } from '@/test/render';
import { CoverBuilder } from './CoverBuilder';

describe('cover link helpers', () => {
  it('round-trips a position into the builder URL', () => {
    const href = coverHref({
      asset: 'SOL',
      side: 'long',
      liq: toBase('143.2'),
      margin: toBase('100'),
      leverage: 10,
      venue: 'phoenix',
    });
    expect(href).toBe('/cover/new?asset=SOL&side=long&liq=143.2&margin=100&venue=phoenix&lev=10');
    expect(parseCoverTarget(new URLSearchParams(href.split('?')[1]))).toEqual({
      asset: 'SOL',
      side: 'long',
      liq: 143_200_000n,
      margin: 100_000_000n,
      leverage: 10,
      venue: 'phoenix',
    });
  });
  it('rejects bad links', () => {
    expect(parseCoverTarget(new URLSearchParams('asset=DOGE&side=long&liq=1&margin=1'))).toBeNull();
    expect(
      parseCoverTarget(new URLSearchParams('asset=SOL&side=long&liq=abc&margin=1')),
    ).toBeNull();
  });
  it('maps an end time back to its length', () => {
    const now = Date.UTC(2026, 11, 2, 14, 20) / 1000;
    expect(lengthForExpiry(nextExpiry('1h', now), now)).toBe('1h');
    expect(lengthForExpiry(nextExpiry('1h', now) + 60, now)).toBeNull();
  });
});

describe('S-04 Cover builder', () => {
  const NOW = new Date(Date.UTC(2026, 11, 2, 14, 20, 0));
  let markets: object[] = [];
  let roomTokens: number | undefined;

  beforeEach(() => {
    vi.useFakeTimers({ toFake: ['Date'] });
    vi.setSystemTime(NOW);
    markets = [];
    roomTokens = undefined;
    search.value = 'asset=SOL&side=long&liq=143.2&margin=100&venue=phoenix&lev=10';
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        const json = (body: unknown, status = 200) =>
          new Response(JSON.stringify(body), {
            status,
            headers: { 'content-type': 'application/json' },
          });
        if (url.startsWith('/api/prices')) return json({ SOL: '150000000' });
        if (url.endsWith('/config'))
          return json({
            buyingPaused: false,
            caps: { short: 500, long: 200, walletMarket: 1000 },
            lengths: COVER_LENGTHS,
            cluster: 'devnet',
            newMarkets: { today: 0, limit: 5 },
          });
        if (url.includes('/markets?')) return json(markets);
        if (url.includes('/exposure?'))
          return roomTokens === undefined
            ? json({ error: { code: 'X', message: 'x' } }, 503)
            : json({ capSide: 2000, capTotal: 5000, totalRaw: '0', sides: [], roomTokens });
        if (url.startsWith('/api/quote'))
          return json({
            usdcInRaw: '6120000',
            feeRaw: '120000',
            quotedAt: Math.floor(Date.now() / 1000),
            endTs: nextExpiry('1h', Math.floor(NOW.getTime() / 1000)),
          });
        return json({ error: { code: 'NOT_FOUND', message: 'x' } }, 404);
      }),
    );
  });
  afterEach(() => {
    vi.useRealTimers();
    vi.unstubAllGlobals();
  });

  it('AC-03: suggests $143.50 for liq $143.20; AC-14: all 7 lengths, new markets marked', async () => {
    renderWithWallet(<CoverBuilder />);
    expect(screen.getByRole('heading', { name: 'Cover SOL long' })).toBeTruthy();
    await waitFor(() => expect(screen.getByText('$143.50')).toBeTruthy());
    const chips = screen.getAllByRole('radio');
    expect(chips.filter((c) => /min|hour|day/.test(c.textContent ?? ''))).toHaveLength(7);
    expect(screen.getByText(/New market · opens in about 30 seconds/)).toBeTruthy();
    expect(screen.getByRole('button', { name: /Connect wallet|Open market/ })).toBeTruthy();
  });

  it('AC-04: with an open market, shows cost, fee, payout and the 0.2% gap', async () => {
    markets = [
      {
        pubkey: 'Mkt1111111111111111111111111111111111111111',
        asset: 'SOL',
        direction: 'down',
        strike: '143.5',
        endTs: nextExpiry('1h', Math.floor(NOW.getTime() / 1000)),
        status: 'live',
        seedUsdc: '500',
      },
    ];
    renderWithWallet(<CoverBuilder />);
    await waitFor(() => expect(screen.getByText('$6.12')).toBeTruthy());
    expect(screen.getByText('$0.12')).toBeTruthy();
    expect(screen.getByText('$100.00')).toBeTruthy();
    expect(screen.getByText(/0\.2[0-9]?% from your liq/)).toBeTruthy();
    expect(screen.getByText('Open market', { selector: 'p' })).toBeTruthy();
    // Dec 7 plain-words pass: one sentence says what the trader is buying, cost includes the fee.
    expect(
      screen.getByText(
        /^You pay \$6\.24 now\. If SOL falls to \$143\.50 before .+, you get \$100\.00\. If not, you get nothing back\.$/,
      ),
    ).toBeTruthy();
    // Size chips show dollars back, not just a percent of margin.
    expect(screen.getByRole('radio', { name: '$100 · 100%' })).toBeTruthy();
    expect(screen.getByRole('radio', { name: '$50 · 50%' })).toBeTruthy();
  });

  it("Feature 26: shrinks the size to the room left under Cushn's limits, and blocks when full", async () => {
    roomTokens = 40;
    const { unmount } = renderWithWallet(<CoverBuilder />);
    await waitFor(() =>
      expect(
        screen.getByText(/^Reduced to \$40\.00: Cushn limits how much cover on SOL falling/),
      ).toBeTruthy(),
    );
    expect(screen.getByRole('radio', { name: '$40 · 100%' })).toBeTruthy();
    unmount();
    roomTokens = 0;
    renderWithWallet(<CoverBuilder />);
    await waitFor(() =>
      expect(
        screen.getAllByText(/Cushn has sold as much cover on SOL falling as its limits allow/)
          .length,
      ).toBeGreaterThan(0),
    );
  });

  it('shows a clear message for a broken link', () => {
    search.value = 'asset=SOL';
    renderWithWallet(<CoverBuilder />);
    expect(screen.getByText(/cover link isn't valid/)).toBeTruthy();
  });
});
