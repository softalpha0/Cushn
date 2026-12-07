import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithWallet } from '@/test/render';
import { BackScreen } from './BackScreen';

/** S-15 Back a market (Feature 27): explanation, open markets, the wallet's backed markets. */
const W = 'ESg3vE7eU5JDt44jaDbsFhhBjiW3veGKLTqPbhR9hgGD';
vi.mock('@solana/wallet-adapter-react', async (orig) => ({
  ...(await orig<typeof import('@solana/wallet-adapter-react')>()),
  useWallet: () => ({
    publicKey: { toBase58: () => W },
    connected: true,
    connecting: false,
    signTransaction: async (tx: unknown) => tx,
    wallets: [],
    wallet: null,
    select: () => {},
    connect: async () => {},
    disconnect: async () => {},
  }),
}));

const posts: { url: string; body: unknown }[] = [];
let depositStatus = 200;
beforeEach(() => {
  posts.length = 0;
  depositStatus = 200;
  const now = Math.floor(Date.now() / 1000);
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      const json = (b: unknown, status = 200) => new Response(JSON.stringify(b), { status });
      if (init?.method === 'POST') {
        posts.push({ url, body: JSON.parse(String(init.body)) });
        return depositStatus === 200
          ? json({ tx: 'AA==' })
          : json({ error: { code: 'NOT_ENOUGH_USDC' } }, depositStatus);
      }
      if (url.startsWith('/api/backed'))
        return json([
          {
            pubkey: 'Mkt2222222222222222222222222222222222222222',
            asset: 'SOL',
            direction: 'up',
            strike: '80',
            endTs: now - 3600,
            depositedRaw: '25000000',
            state: 'claimable',
            claimRaw: '26100000',
          },
        ]);
      if (url.includes('/stats'))
        return json({
          users: 1,
          covers: 1,
          volumeRaw: '0',
          feesRaw: '0',
          payoutsRaw: '0',
          recent: [],
          live: [
            {
              pubkey: 'J37fYbgh98XVbr1R5kBK89VgKcfZ4KJhZbJKDUBtoyoB',
              asset: 'SOL',
              direction: 'down',
              strike: '66',
              endTs: now + 600,
              covers: 2,
              tokensRaw: '150000000',
            },
          ],
          updatedAt: now,
        });
      return json({ buyingPaused: false });
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

describe('S-15 Back a market', () => {
  it('explains backing plainly, including that you can lose', () => {
    renderWithWallet(<BackScreen />);
    expect(screen.getByRole('heading', { name: 'Back a market', level: 1 })).toBeTruthy();
    expect(screen.getByText(/Cushn never holds it/)).toBeTruthy();
    expect(screen.getByText(/you can lose most of it/)).toBeTruthy();
  });

  it('lists open markets and sends the chosen amount', async () => {
    renderWithWallet(<BackScreen />);
    expect(await screen.findByText('SOL falls to $66.00')).toBeTruthy();
    expect(screen.getByText(/\$150\.00 of cover sold/)).toBeTruthy();
    fireEvent.click(screen.getByRole('radio', { name: '$100' }));
    depositStatus = 402;
    fireEvent.click(screen.getByRole('button', { name: 'Back with $100' }));
    await waitFor(() => expect(posts).toHaveLength(1));
    expect(posts[0]).toEqual({
      url: '/api/deposit-tx',
      body: { market: 'J37fYbgh98XVbr1R5kBK89VgKcfZ4KJhZbJKDUBtoyoB', wallet: W, usdc: 100 },
    });
    expect(await screen.findByText(/Not enough test USDC/)).toBeTruthy();
  });

  it("shows the wallet's backed markets with what it can collect", async () => {
    renderWithWallet(<BackScreen />);
    expect(await screen.findByText('SOL rises to $80.00')).toBeTruthy();
    expect(screen.getByText('You added $25.00')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Collect $26.10' })).toBeTruthy();
  });
});
