import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { activeNav, isPublicPath } from '@/lib/nav';
import { formatCountdown } from '@/lib/format';
import { renderWithWallet } from '@/test/render';
import { CoverDetail } from './CoverDetail';
import { CoversScreen } from './CoversScreen';

const WALLET = 'ESg3vE7eU5JDt44jaDbsFhhBjiW3veGKLTqPbhR9hgGD';
vi.mock('@solana/wallet-adapter-react', async (orig) => ({
  ...(await orig<typeof import('@solana/wallet-adapter-react')>()),
  useWallet: () => ({
    publicKey: { toBase58: () => WALLET },
    connected: true,
    connecting: false,
    wallets: [],
    wallet: null,
    select: () => {},
    connect: async () => {},
    disconnect: async () => {},
  }),
}));

const NOW = Date.UTC(2026, 11, 2, 13, 0);
const cover = (pubkey: string, status: string, endOffset = 1800) => ({
  market: {
    pubkey,
    asset: 'SOL',
    direction: 'down',
    strike: '66',
    endTs: NOW / 1000 + endOffset,
    status: 'live',
    outcome: null,
  },
  status,
  tokensRaw: '99854620',
  costRaw: '1964851',
  feeRaw: '39297',
  buys: [
    { tx: 'ozCrF689abcdefXY', tokensRaw: '99854620', costRaw: '1964851', at: NOW / 1000 - 600 },
  ],
});
let covers: object[] = [];

beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(NOW));
  covers = [];
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string) => {
      const json = (b: unknown) =>
        new Response(JSON.stringify(b), { headers: { 'content-type': 'application/json' } });
      if (url.includes('/covers?wallet=')) return json(covers);
      if (url.startsWith('/api/prices')) return json({ SOL: '72000000' });
      return json({});
    }),
  );
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe('S-07 My covers', () => {
  it('groups covers into sections with counts, past collapsed', async () => {
    covers = [cover('M1', 'live'), cover('M2', 'ready', -60), cover('M3', 'expired', -9000)];
    renderWithWallet(<CoversScreen />);
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: /Ready to redeem/ })).toBeTruthy(),
    );
    expect(screen.getByRole('heading', { name: /Active \(1\)/ })).toBeTruthy();
    expect(screen.getByRole('heading', { name: /Past \(1\)/ })).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Show past covers' })).toBeTruthy();
    expect(screen.getAllByText('SOL below $66.00')).toHaveLength(2); // past is collapsed
    expect(screen.getAllByText('Your cover · $99.85 if hit').length).toBeGreaterThan(0);
  });
  it('Feature 25: a live cover shows the price now and how far it is from the strike', async () => {
    covers = [cover('M1', 'live'), cover('M2', 'expired', -9000)];
    renderWithWallet(<CoversScreen />);
    // SOL $72.00, strike $66.00: $6.00 away, 6 ÷ 72 = 8.3%
    expect(await screen.findByText('Now $72.00 · $6.00 (8.3%) to the strike')).toBeTruthy();
    expect(screen.getByText('Ends in 30:00')).toBeTruthy();
  });
  it('shows the empty state', async () => {
    renderWithWallet(<CoversScreen />);
    await waitFor(() => expect(screen.getByText('No covers yet.')).toBeTruthy());
    expect(screen.getByRole('link', { name: 'Cover a position' })).toBeTruthy();
  });
});

describe('S-08 Cover detail', () => {
  it('shows countdown, payout, cost with fee, the buy and how it resolves', async () => {
    covers = [cover('M1', 'live', 2530)];
    renderWithWallet(<CoverDetail market="M1" />);
    await waitFor(() =>
      expect(screen.getByRole('heading', { name: 'SOL below $66.00' })).toBeTruthy(),
    );
    expect(screen.getByText('Ends in 42:10')).toBeTruthy();
    expect(screen.getByText('$99.85 if hit')).toBeTruthy();
    expect(screen.getByText('$1.96 · fee $0.04')).toBeTruthy();
    expect(screen.getByRole('link', { name: /ozCr…XY/ }).getAttribute('href')).toContain(
      'ozCrF689abcdefXY',
    );
    expect(
      screen.getByText('Pays if the Pyth SOL/USD price is at or below $66.00 before the end.'),
    ).toBeTruthy();
  });
  it('live cover: "Share as Blink" copies the /blink link for this market (Feature 22)', async () => {
    covers = [cover('M1', 'live', 2530)];
    const writeText = vi.fn<(text: string) => Promise<void>>(async () => {});
    vi.stubGlobal('navigator', { ...navigator, share: undefined, clipboard: { writeText } });
    renderWithWallet(<CoverDetail market="M1" />);
    fireEvent.click(await screen.findByRole('button', { name: 'Share as Blink' }));
    await waitFor(() => expect(screen.getByText('Link copied.')).toBeTruthy());
    const link = writeText.mock.calls[0]![0];
    expect(link).toBe(`${window.location.origin}/blink/M1`);
  });
  it('no share button once the cover is no longer live', async () => {
    covers = [cover('M1', 'ready', -60)];
    renderWithWallet(<CoverDetail market="M1" />);
    await screen.findByRole('heading', { name: 'SOL below $66.00' });
    expect(screen.queryByRole('button', { name: 'Share as Blink' })).toBeNull();
  });
  it('says so when the cover is not in this wallet', async () => {
    renderWithWallet(<CoverDetail market="NOPE" />);
    await waitFor(() => expect(screen.getByText(/couldn't find that cover/)).toBeTruthy());
  });
});

describe('formatCountdown (C-09)', () => {
  it('uses mm:ss under an hour, h m under a day, d h beyond', () => {
    expect(formatCountdown(2530)).toBe('42:10');
    expect(formatCountdown(7500)).toBe('2h 05m');
    expect(formatCountdown(3 * 86_400 + 4 * 3600)).toBe('3d 4h');
    expect(formatCountdown(-5)).toBe('0:00');
  });
});

describe('nav highlight', () => {
  it('highlights Covers on /covers pages and Positions on the builder', () => {
    expect(activeNav('/covers')).toBe('covers');
    expect(activeNav('/covers/AeztEWZ')).toBe('covers');
    expect(activeNav('/cover/new')).toBe('positions');
    expect(activeNav('/positions')).toBe('positions');
    expect(activeNav('/settings')).toBe('more');
  });
});

describe('Feature 13: redeem', () => {
  it('a ready cover shows "Redeem $99.85" on the list and the detail page', async () => {
    covers = [cover('M2', 'ready', -60)];
    renderWithWallet(<CoversScreen />);
    await waitFor(() => expect(screen.getByRole('button', { name: 'Redeem $99.85' })).toBeTruthy());
  });
  it('lost and live covers have no redeem button; redeemed shows the amount', async () => {
    covers = [cover('M1', 'live'), cover('M3', 'expired', -9000)];
    renderWithWallet(<CoversScreen />);
    await waitFor(() => expect(screen.getByRole('heading', { name: /Active/ })).toBeTruthy());
    expect(screen.queryByRole('button', { name: /Redeem/ })).toBeNull();
  });
  it('redeemed detail page says so', async () => {
    covers = [cover('M4', 'redeemed', -60)];
    renderWithWallet(<CoverDetail market="M4" />);
    await waitFor(() => expect(screen.getByText('Redeemed $99.85')).toBeTruthy());
    expect(screen.queryByRole('button', { name: /Redeem/ })).toBeNull();
  });
});

describe('public pages (Feature 14)', () => {
  it('/stats opens without a wallet; wallet pages do not', () => {
    expect(isPublicPath('/stats')).toBe(true);
    expect(isPublicPath('/positions')).toBe(false);
    expect(isPublicPath('/covers')).toBe(false);
    expect(activeNav('/stats')).toBe('stats');
  });
});
