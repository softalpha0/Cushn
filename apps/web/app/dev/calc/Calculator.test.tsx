import { fireEvent, render, screen } from '@testing-library/react';
import { describe, expect, it } from 'vitest';
import { Calculator } from './Calculator';

describe('/dev/calc (temporary)', () => {
  it('shows the worked example by default: $150, 10x long, $100 margin', async () => {
    render(<Calculator />);
    expect(screen.getByText(/\$135\.00 · 10\.0% away/)).toBeTruthy(); // liquidation estimate
    // $100 × 100% = 100 tokens for all 7 lengths (under both the 500 and 200 caps)
    expect((await screen.findAllByText(/^100 \(\$100\.00\)$/)).length).toBe(7);
  });

  it('shows an error instead of crashing on bad input', () => {
    render(<Calculator />);
    fireEvent.change(screen.getByLabelText('Margin ($)'), { target: { value: 'abc' } });
    expect(screen.getByRole('alert').textContent).toMatch(/plain numbers/);
  });

  it('accepts commas as thousands separators', () => {
    render(<Calculator />);
    fireEvent.change(screen.getByLabelText('Margin ($)'), { target: { value: '1,000' } });
    // $1,000 × 100% = 1,000 tokens → capped at 500 (≤ 24h, 5 lengths) and 200 (7d, 30d)
    expect(screen.getAllByText(/^500 \(\$500\.00\) · capped at 500$/).length).toBe(5);
    expect(screen.getAllByText(/^200 \(\$200\.00\) · capped at 200$/).length).toBe(2);
  });
});
