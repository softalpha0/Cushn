import { fireEvent, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { renderWithWallet } from '@/test/render';
import LandingPage from './page';

const render = renderWithWallet;

describe('S-01 landing page', () => {
  it('shows the headline as the only h1', () => {
    render(<LandingPage />);
    const h1s = screen.getAllByRole('heading', { level: 1 });
    expect(h1s).toHaveLength(1);
    expect(h1s[0]?.textContent).toBe('Liquidation cover for Solana perps.');
  });

  it('opens the connect sheet from the primary button (S-02)', () => {
    render(<LandingPage />);
    fireEvent.click(screen.getByRole('button', { name: 'Connect wallet' }));
    const dialog = document.querySelector('dialog[open]');
    expect(dialog).not.toBeNull();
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

  it('has a Connect button in the header too', () => {
    render(<LandingPage />);
    expect(screen.getByRole('button', { name: 'Connect' })).toBeTruthy();
  });

  it('shows true stats (zeros) and the empty results state', () => {
    render(<LandingPage />);
    const stats = screen.getByText('Traders').closest('dl');
    expect(stats).not.toBeNull();
    expect(within(stats as HTMLElement).getByText('$0.00')).toBeTruthy();
    expect(screen.getByText(/No results yet/)).toBeTruthy();
  });

  it('labels the demo meter as an example with correct numbers', () => {
    render(<LandingPage />);
    const meter = screen.getByRole('img');
    expect(meter.getAttribute('aria-label')).toBe(
      'Example: SOL at $150.00, covered at $143.50. $6.50 (4.3%) until cover pays',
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
