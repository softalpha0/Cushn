import { render, screen, within } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import HowItWorksPage from './page';

/** S-13: steps, where the money comes from (worked example), risks and FAQ. */
describe('S-13 How it works', () => {
  it('shows the worked example: who puts money in and who gets it back', () => {
    render(<HowItWorksPage />);
    expect(screen.getByRole('heading', { name: 'Where the money comes from' })).toBeTruthy();
    const table = screen.getByRole('table');
    const row = (name: string) =>
      within(table).getByRole('rowheader', { name }).closest('tr')!.textContent!.replace(name, '');
    // Seed $500 + $8 paid in = $508 pool. Touched: $100 out, $408 back. Not touched: $508 back.
    expect(row('Pool pays the trader')).toBe('$100.00$0.00');
    expect(row('Back to Cushn')).toBe('$408.00$508.00');
    expect(row('For Cushn')).toBe('Down $92.00Up $8.00, plus $0.08 of the fee');
    expect(screen.getByRole('heading', { name: 'So who pays a win?' })).toBeTruthy();
    expect(
      screen.getByRole('link', { name: /See Cushn's money on Stats/ }).getAttribute('href'),
    ).toBe('/stats');
  });

  it('still lists the risks', () => {
    render(<HowItWorksPage />);
    expect(screen.getByRole('heading', { name: 'The risks, plainly' })).toBeTruthy();
    expect(screen.getByText('Is this insurance?')).toBeTruthy();
  });
});
