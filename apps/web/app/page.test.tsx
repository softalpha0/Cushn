import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import LandingPage from './page';

describe('S-01 landing page', () => {
  it('shows the headline as the only h1', () => {
    render(<LandingPage />);
    const h1s = screen.getAllByRole('heading', { level: 1 });
    expect(h1s).toHaveLength(1);
    expect(h1s[0]?.textContent).toBe('Liquidation cover for Solana perps.');
  });

  it('explains why Connect is disabled until wallets arrive', () => {
    render(<LandingPage />);
    const cta = screen.getByRole('button', { name: 'Connect wallet' });
    expect((cta as HTMLButtonElement).disabled).toBe(true);
    expect(cta.getAttribute('aria-describedby')).toBe('cta-soon');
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
