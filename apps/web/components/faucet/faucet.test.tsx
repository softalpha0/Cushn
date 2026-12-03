import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithWallet } from '@/test/render';
import { GetDevnetSol, GetTestUsdc, TestMoneyCard } from './TestMoney';

/** Feature 24: devnet test money (button, SOL link, Positions card). */
const W = 'ESg3vE7eU5JDt44jaDbsFhhBjiW3veGKLTqPbhR9hgGD';
vi.mock('@solana/wallet-adapter-react', async (orig) => ({
  ...(await orig<typeof import('@solana/wallet-adapter-react')>()),
  useWallet: () => ({
    publicKey: { toBase58: () => W },
    connected: true,
    connecting: false,
    wallets: [],
    wallet: null,
    select: () => {},
    connect: async () => {},
    disconnect: async () => {},
  }),
}));
const bal = { usdc: '0', lamports: 1_000_000_000 };
vi.mock('@/lib/buy', async (orig) => ({
  ...(await orig<typeof import('@/lib/buy')>()),
  marketsConnection: () => ({
    getBalance: async () => bal.lamports,
    getParsedTokenAccountsByOwner: async () => ({
      value:
        bal.usdc === 'none'
          ? []
          : [{ account: { data: { parsed: { info: { tokenAmount: { amount: bal.usdc } } } } } }],
    }),
  }),
}));

let faucetStatus = 200;
const posts: unknown[] = [];
beforeEach(() => {
  faucetStatus = 200;
  posts.length = 0;
  bal.usdc = '0';
  bal.lamports = 1_000_000_000;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      if (url === '/api/faucet') {
        posts.push(JSON.parse(String(init?.body)));
        return new Response('{}', { status: faucetStatus });
      }
      return new Response('{}');
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

describe('Get test USDC (Feature 24)', () => {
  it('claims for the connected wallet and says it is on its way', async () => {
    const onSent = vi.fn();
    renderWithWallet(<GetTestUsdc wallet={W} onSent={onSent} />);
    fireEvent.click(screen.getByRole('button', { name: 'Get 1,000 test USDC' }));
    expect(await screen.findByText(/1,000 test USDC is on its way/)).toBeTruthy();
    expect(posts).toEqual([{ wallet: W }]);
    expect(onSent).toHaveBeenCalledTimes(1);
    expect(screen.queryByRole('button', { name: 'Get 1,000 test USDC' })).toBeNull();
  });

  it('explains the hourly limit and a faucet failure', async () => {
    faucetStatus = 429;
    renderWithWallet(<GetTestUsdc wallet={W} />);
    fireEvent.click(screen.getByRole('button', { name: 'Get 1,000 test USDC' }));
    expect(await screen.findByText(/already got test USDC in the last hour/)).toBeTruthy();
    faucetStatus = 502;
    fireEvent.click(screen.getByRole('button', { name: 'Get 1,000 test USDC' }));
    expect(await screen.findByText(/didn't answer/)).toBeTruthy();
  });

  it('SOL link goes to faucet.solana.com', () => {
    renderWithWallet(<GetDevnetSol />);
    expect(screen.getByRole('link', { name: /Get devnet SOL/ }).getAttribute('href')).toBe(
      'https://faucet.solana.com',
    );
  });
});

describe('Positions card (Feature 24)', () => {
  it('shows when the wallet has no test USDC (e.g. only Circle devnet USDC)', async () => {
    bal.usdc = 'none';
    renderWithWallet(<TestMoneyCard />);
    expect(await screen.findByRole('heading', { name: 'Get free test money' })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Get 1,000 test USDC' })).toBeTruthy();
    expect(screen.queryByRole('link', { name: /Get devnet SOL/ })).toBeNull();
  });

  it('shows only the SOL link when USDC is there but SOL is low', async () => {
    bal.usdc = '5000000';
    bal.lamports = 1_000_000;
    renderWithWallet(<TestMoneyCard />);
    expect(await screen.findByRole('link', { name: /Get devnet SOL/ })).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Get 1,000 test USDC' })).toBeNull();
  });

  it('stays hidden when the wallet has both', async () => {
    bal.usdc = '5000000';
    renderWithWallet(<TestMoneyCard />);
    await waitFor(() => expect(screen.queryByRole('heading')).toBeNull());
  });
});
