import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { render, screen } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { StatsScreen } from './StatsScreen';

/** S-10 with the reserves panel (Feature 23, F-21). */
let stats: object;
beforeEach(() => {
  stats = {
    users: 2,
    covers: 9,
    volumeRaw: '50000000',
    feesRaw: '1000000',
    payoutsRaw: '300660000',
    recent: [],
    reserves: {
      seededRaw: '7000000000',
      seededMarkets: 14,
      atRiskRaw: '375700000',
      atRiskMarkets: 3,
      reclaimedRaw: '4133290000',
      reclaimedMarkets: 9,
    },
    live: [
      {
        pubkey: 'J37fYbgh98XVbr1R5kBK89VgKcfZ4KJhZbJKDUBtoyoB',
        asset: 'SOL',
        direction: 'down',
        strike: '66',
        endTs: Math.floor(Date.now() / 1000) + 600,
        covers: 3,
        tokensRaw: '250000000',
      },
      {
        pubkey: '5kqxu77mxs1x4zC4AAnN7Vs6cG5SyGMCCkj8tvZK7VSv',
        asset: 'SOL',
        direction: 'up',
        strike: '68',
        endTs: Math.floor(Date.now() / 1000) + 3600,
        covers: 0,
        tokensRaw: '0',
      },
    ],
    updatedAt: Math.floor(Date.now() / 1000),
  };
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) =>
      String(url).includes('/exposure')
        ? new Response(
            JSON.stringify({
              capSide: 2000,
              capTotal: 5000,
              totalRaw: '1950000000',
              sides: [{ asset: 'SOL', direction: 'down', openRaw: '1900000000' }],
            }),
          )
        : new Response(JSON.stringify(stats)),
    ),
  );
});
afterEach(() => vi.unstubAllGlobals());

const renderStats = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <StatsScreen />
    </QueryClientProvider>,
  );

describe('S-10 reserves panel (Feature 23)', () => {
  it("shows Cushn's money: seeded, could still pay out, claimed back", async () => {
    renderStats();
    expect(await screen.findByRole('heading', { name: "Cushn's money" })).toBeTruthy();
    expect(screen.getByText('$7,000.00')).toBeTruthy();
    expect(screen.getByText('into 14 markets')).toBeTruthy();
    expect(screen.getByText('$375.70')).toBeTruthy();
    expect(screen.getByText('if every open cover hits · 3 markets')).toBeTruthy();
    expect(screen.getByText('$4,133.29')).toBeTruthy();
    expect(screen.getByText('from 9 settled markets')).toBeTruthy();
    expect(screen.getByText(/each market’s own pool on Solana/)).toBeTruthy();
  });

  it('Feature 25: open markets with a countdown, what traders hold, and a link to buy', async () => {
    renderStats();
    expect(await screen.findByRole('heading', { name: 'Open for cover now' })).toBeTruthy();
    expect(screen.getByText('SOL below $66.00')).toBeTruthy();
    expect(screen.getByText(/^Ends in (10:00|9:59)$/)).toBeTruthy();
    expect(screen.getByText('3 covers · $250.00 if hit')).toBeTruthy();
    expect(screen.getByText('SOL above $68.00')).toBeTruthy();
    expect(screen.getByText('No covers in this market yet')).toBeTruthy();
    const links = screen.getAllByRole('link', { name: 'Get this cover' });
    expect(links[0]!.getAttribute('href')).toBe(
      '/blink/J37fYbgh98XVbr1R5kBK89VgKcfZ4KJhZbJKDUBtoyoB',
    );
  });

  it('no open markets: says a new one opens when a trader needs it', async () => {
    stats = { ...stats, live: [] };
    renderStats();
    expect(await screen.findByText(/No markets are open right now/)).toBeTruthy();
  });

  it('an older worker without reserves still shows the page', async () => {
    stats = { ...stats, reserves: undefined };
    renderStats();
    expect(await screen.findByText('$300.66')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: "Cushn's money" })).toBeNull();
  });
  it("Feature 26: shows Cushn's limits per asset and direction and in total", async () => {
    render(
      <QueryClientProvider client={new QueryClient()}>
        <StatsScreen />
      </QueryClientProvider>,
    );
    expect(await screen.findByRole('heading', { name: "Cushn's limits" })).toBeTruthy();
    expect(screen.getByText('SOL falling')).toBeTruthy();
    expect(screen.getByText('$1,900.00 of $2,000.00')).toBeTruthy();
    expect(screen.getByText('$1,950.00 of $5,000.00')).toBeTruthy();
    expect(screen.getByRole('meter', { name: 'SOL falling' }).getAttribute('aria-valuenow')).toBe(
      '95',
    );
    expect(
      screen.getByText(/A crash hits every cover on the same asset and direction/),
    ).toBeTruthy();
  });

  it('Feature 28: shows the hedge plan from live open cover and price, marked plan only', async () => {
    vi.stubGlobal(
      'fetch',
      vi.fn(async (url: string) => {
        const u = String(url);
        if (u.includes('/api/prices')) return new Response(JSON.stringify({ SOL: '72000000' }));
        if (u.includes('/exposure'))
          return new Response(
            JSON.stringify({
              capSide: 2000,
              capTotal: 5000,
              totalRaw: '100000000',
              sides: [{ asset: 'SOL', direction: 'down', openRaw: '100000000' }],
              markets: [
                { asset: 'SOL', direction: 'down', strikeRaw: '66000000', openRaw: '100000000' },
              ],
            }),
          );
        return new Response(JSON.stringify(stats));
      }),
    );
    renderStats();
    expect(await screen.findByRole('heading', { name: 'How Cushn would hedge' })).toBeTruthy();
    // $100 if SOL falls 72 → 66: 100 × 72 / 6 = $1,200 short = 16.67 SOL; 5% of 1,200 = $60
    expect(await screen.findByText('Short 16.67 SOL (about $1,200.00)')).toBeTruthy();
    expect(screen.getByText(/this hedge loses about \$60\.00/)).toBeTruthy();
    expect(screen.getByText(/Plan only\. On devnet no orders are placed/)).toBeTruthy();
  });
});
