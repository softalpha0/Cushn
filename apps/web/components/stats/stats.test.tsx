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
    updatedAt: Math.floor(Date.now() / 1000),
  };
  vi.stubGlobal(
    'fetch',
    vi.fn(async () => new Response(JSON.stringify(stats))),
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

  it('an older worker without reserves still shows the page', async () => {
    stats = { ...stats, reserves: undefined };
    renderStats();
    expect(await screen.findByText('$300.66')).toBeTruthy();
    expect(screen.queryByRole('heading', { name: "Cushn's money" })).toBeNull();
  });
});
