import { fireEvent, screen, waitFor, within } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithProviders } from '@/test/render';
import LandingPage from './page';

const render = renderWithProviders;

/** Fake worker /stats answer (Feature 14). */
let stats: object = {};
beforeEach(() => {
  stats = {
    users: 0,
    covers: 0,
    volumeRaw: '0',
    feesRaw: '0',
    payoutsRaw: '0',
    recent: [],
    updatedAt: 1,
  };
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        new Response(JSON.stringify(stats), { headers: { 'content-type': 'application/json' } }),
    ),
  );
});
afterEach(() => vi.unstubAllGlobals());

describe('S-01 landing page', () => {
  it('shows the headline as the only h1', () => {
    render(<LandingPage />);
    const h1s = screen.getAllByRole('heading', { level: 1 });
    expect(h1s).toHaveLength(1);
    expect(h1s[0]?.textContent).toBe('Get your margin back if price hits your liquidation level.');
  });

  it('tells a first-time visitor who it is for, an example, and what they need (Dec 7)', () => {
    render(<LandingPage />);
    expect(screen.getByText('For leveraged traders on Solana')).toBeTruthy();
    expect(screen.getByText('SOL touches $66 before then: you get $100.')).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'Is this for you?' })).toBeTruthy();
    const need = screen
      .getByRole('heading', { name: 'What you need to try it' })
      .closest('section')!;
    expect(within(need).getByText(/no real money is used/)).toBeTruthy();
    expect(within(need).getByText(/Get 1,000 test USDC/)).toBeTruthy();
    expect(screen.getByText(/Nothing is bought until you confirm in your wallet/)).toBeTruthy();
  });

  it('keeps market jargon off the page: no pm-AMM outside the footer, no YES tokens', () => {
    const { container } = render(<LandingPage />);
    const main = container.querySelector('main')!.textContent!;
    expect(main).not.toMatch(/pm-AMM|\bYES\b|per cover|per token/);
  });

  it('opens the connect sheet from the primary button (S-02)', async () => {
    render(<LandingPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Connect wallet' }));
    // The wallet libraries load on this tap (kept out of the landing page's first load).
    await waitFor(() => expect(document.querySelector('dialog[open]')).not.toBeNull());
    expect(screen.getByRole('heading', { name: 'Connect a wallet', hidden: true })).toBeTruthy();
    expect(
      screen.getByText('Cushn only reads your positions. You approve every trade yourself.'),
    ).toBeTruthy();
    expect(screen.getByText('Demo on Solana devnet. Test money only.')).toBeTruthy();
    // jsdom has no wallet extensions installed
    expect(screen.getByText('No Solana wallet found in this browser.')).toBeTruthy();
    expect(
      screen
        .getByRole('link', { name: /New to wallets\? Get Phantom/, hidden: true })
        .getAttribute('href'),
    ).toBe('https://phantom.com/download');
  });

  it('explains where the money comes from, with a link to the full example', () => {
    render(<LandingPage />);
    expect(screen.getByRole('heading', { name: 'Where the money comes from' })).toBeTruthy();
    expect(screen.getByText(/You still get liquidated on your exchange/)).toBeTruthy();
    expect(screen.getByText(/the pool pays you the amount you chose/)).toBeTruthy();
    expect(screen.getByRole('link', { name: /See it with numbers/ }).getAttribute('href')).toBe(
      '/how-it-works#money',
    );
  });

  it('has a Connect button in the header too', () => {
    render(<LandingPage />);
    expect(screen.getByRole('button', { name: 'Connect' })).toBeTruthy();
  });

  it('shows live stats from the worker and the empty results state', async () => {
    render(<LandingPage />);
    const tiles = screen.getByText('Traders').closest('dl');
    expect(tiles).not.toBeNull();
    await waitFor(() => expect(within(tiles as HTMLElement).getByText('$0.00')).toBeTruthy());
    expect(screen.getByText(/No results yet/)).toBeTruthy();
  });

  it('shows real numbers and recent results with proof links (Feature 14)', async () => {
    stats = {
      users: 3,
      covers: 7,
      volumeRaw: '14000000',
      feesRaw: '280000',
      payoutsRaw: '100000000',
      recent: [
        {
          pubkey: 'MktA',
          asset: 'SOL',
          direction: 'down',
          strike: '66',
          endTs: 1_796_200_000,
          outcome: 'yes',
        },
      ],
      updatedAt: 1,
    };
    render(<LandingPage />);
    await waitFor(() => expect(screen.getByText('$100.00')).toBeTruthy());
    expect(screen.getByText('7')).toBeTruthy();
    expect(screen.getByRole('link', { name: /SOL below \$66\.00/ }).getAttribute('href')).toBe(
      '/proof/MktA',
    );
  });

  it('labels the demo meter as an example with correct numbers', () => {
    render(<LandingPage />);
    const meter = screen.getByRole('img');
    expect(meter.getAttribute('aria-label')).toBe(
      'Example: SOL at $72.00, covered at $66.00. $6.00 (8.3%) until cover pays',
    );
  });

  it('has a working in-page "How it works" link', () => {
    const { container } = render(<LandingPage />);
    expect(screen.getByRole('link', { name: /How it works/ }).getAttribute('href')).toBe(
      '#how-it-works',
    );
    expect(container.querySelector('#how-it-works')).not.toBeNull();
  });
});
