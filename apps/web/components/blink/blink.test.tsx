import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { isPublicPath } from '@/lib/nav';
import { renderWithWallet } from '@/test/render';
import { BlinkView, fillHref } from './BlinkView';

/**
 * S-14 Blink card (Feature 22): Cushn's own page for a shared link. It reads the Action (GET),
 * needs the risk box, buys through the Action (POST), and the wallet only signs.
 */
const WALLET = 'ESg3vE7eU5JDt44jaDbsFhhBjiW3veGKLTqPbhR9hgGD';
const wallet = {
  publicKey: { toBase58: () => WALLET } as { toBase58: () => string } | null,
  signTransaction: vi.fn(async (tx: unknown) => tx),
};
vi.mock('@solana/wallet-adapter-react', async (orig) => ({
  ...(await orig<typeof import('@solana/wallet-adapter-react')>()),
  useWallet: () => ({
    ...wallet,
    connected: wallet.publicKey !== null,
    connecting: false,
    wallets: [],
    wallet: null,
    select: () => {},
    connect: async () => {},
    disconnect: async () => {},
  }),
}));
const signAndSend = vi.fn<(tx: string, sign: unknown) => Promise<string>>(async () => 'SIG123');
vi.mock('@/lib/buy', async (orig) => ({
  ...(await orig<typeof import('@/lib/buy')>()),
  signAndSend: (tx: string, sign: unknown) => signAndSend(tx, sign),
  checkSignature: async () => 'success',
}));

const MKT = 'J37fYbgh98XVbr1R5kBK89VgKcfZ4KJhZbJKDUBtoyoB';
const card = (over: object = {}) => ({
  type: 'action',
  icon: 'https://cushn.app/icons/icon-512.png',
  title: 'Cushn cover: SOL drops to $66.00',
  description: 'Pick how much you want back. If SOL falls to $66.00 … pays nothing.',
  label: 'Buy cover',
  links: {
    actions: [
      {
        type: 'transaction',
        label: 'Buy cover',
        href: `/api/actions/cover/${MKT}?size={size}&custom={custom}&accept={accept}`,
        parameters: [
          {
            type: 'radio',
            name: 'size',
            label: 'Cover size',
            required: true,
            options: [
              { label: '$50 payout · costs $3.39', value: '50:3387725' },
              { label: '$100 payout · costs $8.61', value: '100:8614209', selected: true },
              { label: 'Other amount (enter below)', value: 'custom' },
            ],
          },
          { type: 'number', name: 'custom', label: 'Other payout in $ (1–500)', min: 1, max: 500 },
          { type: 'checkbox', name: 'accept', label: 'Risk', required: true, options: [] },
        ],
      },
    ],
  },
  ...over,
});

let getBody: object = card();
let postReply: { status: number; body: object } = {
  status: 200,
  body: {
    type: 'transaction',
    transaction: 'TXB64',
    message: 'Cover bought: $50 if SOL touches $66.00.',
  },
};
const posts: { url: string; body: unknown }[] = [];

beforeEach(() => {
  wallet.publicKey = { toBase58: () => WALLET };
  getBody = card();
  postReply = {
    status: 200,
    body: {
      type: 'transaction',
      transaction: 'TXB64',
      message: 'Cover bought: $50 if SOL touches $66.00.',
    },
  };
  posts.length = 0;
  signAndSend.mockClear();
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      if (init?.method === 'POST') {
        posts.push({ url, body: JSON.parse(String(init.body)) });
        return new Response(JSON.stringify(postReply.body), { status: postReply.status });
      }
      if (url.startsWith('/api/actions/cover/')) return new Response(JSON.stringify(getBody));
      return new Response('{}');
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

describe('S-14 Blink card (Feature 22)', () => {
  it('is a public page', () => {
    expect(isPublicPath(`/blink/${MKT}`)).toBe(true);
  });

  it('shows the Action: title, sizes with costs, risk box; buy waits for the tick', async () => {
    renderWithWallet(<BlinkView market={MKT} />);
    expect(
      await screen.findByRole('heading', { name: 'Cushn cover: SOL drops to $66.00' }),
    ).toBeTruthy();
    expect(screen.getByLabelText('$100 payout · costs $8.61')).toHaveProperty('checked', true);
    expect(screen.getByRole('button', { name: 'Buy cover' })).toHaveProperty('disabled', true);
    expect(screen.getByText('Tick the box to confirm you understand the risk.')).toBeTruthy();
  });

  it('buys through the Action: POST with the choices, the wallet signs, then "View cover"', async () => {
    renderWithWallet(<BlinkView market={MKT} />);
    fireEvent.click(await screen.findByLabelText('$50 payout · costs $3.39'));
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Buy cover' }));
    expect(await screen.findByText('Cover bought: $50 if SOL touches $66.00.')).toBeTruthy();
    expect(posts).toEqual([
      {
        url: `/api/actions/cover/${MKT}?size=50%3A3387725&custom=&accept=yes`,
        body: { account: WALLET },
      },
    ]);
    expect(signAndSend).toHaveBeenCalledWith('TXB64', wallet.signTransaction);
    expect(screen.getByRole('link', { name: 'View cover' }).getAttribute('href')).toBe(
      `/covers/${MKT}`,
    );
  });

  it('a custom amount shows its box and is sent', async () => {
    renderWithWallet(<BlinkView market={MKT} />);
    fireEvent.click(await screen.findByLabelText('Other amount (enter below)'));
    fireEvent.change(screen.getByRole('spinbutton'), { target: { value: '75' } });
    fireEvent.click(screen.getByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Buy cover' }));
    await waitFor(() => expect(posts[0]?.url).toContain('size=custom&custom=75&accept=yes'));
  });

  it("shows the Action's refusal and moves no money", async () => {
    postReply = {
      status: 402,
      body: { message: 'Not enough USDC in this wallet for that cover.' },
    };
    renderWithWallet(<BlinkView market={MKT} />);
    fireEvent.click(await screen.findByRole('checkbox'));
    fireEvent.click(screen.getByRole('button', { name: 'Buy cover' }));
    expect(await screen.findByText('Not enough USDC in this wallet for that cover.')).toBeTruthy();
    expect(signAndSend).not.toHaveBeenCalled();
  });

  it('kill switch or closed market: the card shows the reason and no buy button', async () => {
    getBody = card({
      disabled: true,
      error: { message: 'New cover is paused while we check something.' },
      links: undefined,
    });
    renderWithWallet(<BlinkView market={MKT} />);
    expect(await screen.findByText('New cover is paused while we check something.')).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Buy cover' })).toBeNull();
  });

  it('no wallet: the button asks to connect', async () => {
    wallet.publicKey = null;
    renderWithWallet(<BlinkView market={MKT} />);
    expect(await screen.findByRole('button', { name: 'Connect wallet to buy' })).toBeTruthy();
  });

  it('fillHref fills and encodes the template', () => {
    expect(fillHref('/a?size={size}&x={x}', { size: '50:1' })).toBe('/a?size=50%3A1&x=');
  });
});
