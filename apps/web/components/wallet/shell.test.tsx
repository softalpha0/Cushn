import { screen, waitFor } from '@testing-library/react';
import { afterEach, describe, expect, it, vi } from 'vitest';

// Fake router first, so the app frame doesn't need a mounted Next.js app router.
vi.mock('next/navigation', () => ({
  useRouter: () => ({
    push: vi.fn(),
    replace: vi.fn(),
    refresh: vi.fn(),
    back: vi.fn(),
    prefetch: vi.fn(),
  }),
  usePathname: () => '/covers',
  useSearchParams: () => new URLSearchParams(),
}));
vi.mock('@solana/wallet-adapter-react', async (orig) => ({
  ...(await orig<typeof import('@solana/wallet-adapter-react')>()),
  useWallet: () => ({
    publicKey: { toBase58: () => 'ESg3vE7eU5JDt44jaDbsFhhBjiW3veGKLTqPbhR9hgGD' },
    connected: true,
    connecting: false,
    wallets: [],
    wallet: null,
    select: () => {},
    connect: async () => {},
    disconnect: async () => {},
  }),
}));

const { AppShell } = await import('./AppShell');
const { WalletProviders } = await import('./WalletProviders');
const { render } = await import('@testing-library/react');

afterEach(() => vi.unstubAllGlobals());

describe('kill switch banner (Feature 15, E-14)', () => {
  const stubConfig = (buyingPaused: boolean) =>
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({
              buyingPaused,
              caps: { short: 500, long: 200, walletMarket: 1000 },
              lengths: [],
              cluster: 'devnet',
              newMarkets: null,
            }),
            { headers: { 'content-type': 'application/json' } },
          ),
      ),
    );

  it('shows on app pages while buying is paused', async () => {
    stubConfig(true);
    render(
      <WalletProviders>
        <AppShell>
          <p>page</p>
        </AppShell>
      </WalletProviders>,
    );
    await waitFor(() =>
      expect(screen.getByText(/New cover is paused while we check something/)).toBeTruthy(),
    );
    expect(screen.getByText('page')).toBeTruthy();
  });

  it('is hidden when buying is on', async () => {
    stubConfig(false);
    render(
      <WalletProviders>
        <AppShell>
          <p>page</p>
        </AppShell>
      </WalletProviders>,
    );
    await waitFor(() => expect(screen.getByText('page')).toBeTruthy());
    expect(screen.queryByText(/New cover is paused/)).toBeNull();
  });
});
