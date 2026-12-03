import { fireEvent, screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { parseCoverTarget } from '@/lib/cover';
import { renderWithWallet, router } from '@/test/render';
import { ManualCover } from './ManualCover';

describe('S-11 Manual cover', () => {
  beforeEach(() => {
    sessionStorage.clear();
    router.push.mockClear();
    vi.stubGlobal(
      'fetch',
      vi.fn(
        async () =>
          new Response(
            JSON.stringify({ SOL: '150000000', ETH: '3000000000', BTC: '60000000000' }),
            {
              status: 200,
              headers: { 'content-type': 'application/json' },
            },
          ),
      ),
    );
  });
  afterEach(() => vi.unstubAllGlobals());

  const type = (label: string, value: string) =>
    fireEvent.change(screen.getByLabelText(label), { target: { value } });

  it('AC-16: SOL long, liq $140, margin $100 opens the builder with those values', async () => {
    renderWithWallet(<ManualCover />);
    fireEvent.click(screen.getByRole('radio', { name: 'SOL' }));
    await waitFor(() => expect(screen.getByText('Current price $150.00')).toBeTruthy());
    fireEvent.click(screen.getByRole('radio', { name: 'Long' }));
    type('Liquidation price', '140');
    type('Margin to cover', '100');
    fireEvent.click(screen.getByRole('button', { name: 'Continue to cover' }));
    expect(router.push).toHaveBeenCalledTimes(1);
    const href = router.push.mock.calls[0]![0] as string;
    expect(href.startsWith('/cover/new?')).toBe(true);
    expect(parseCoverTarget(new URLSearchParams(href.split('?')[1]))).toEqual({
      asset: 'SOL',
      side: 'long',
      liq: 140_000_000n,
      margin: 100_000_000n,
      leverage: null,
      venue: 'manual',
    });
  });

  it('submitting empty shows every error and focuses the first field (A-22)', () => {
    renderWithWallet(<ManualCover />);
    fireEvent.click(screen.getByRole('button', { name: 'Continue to cover' }));
    expect(router.push).not.toHaveBeenCalled();
    for (const msg of ['Pick an asset.', 'Pick long or short.'])
      expect(screen.getByText(msg)).toBeTruthy();
    expect(screen.getAllByText('Enter a number, like 143.20.')).toHaveLength(2);
    expect(document.activeElement).toBe(screen.getByRole('radio', { name: 'SOL' }));
  });

  it('explains a liquidation price on the wrong side, linked to the field', async () => {
    renderWithWallet(<ManualCover />);
    fireEvent.click(screen.getByRole('radio', { name: 'SOL' }));
    fireEvent.click(screen.getByRole('radio', { name: 'Long' }));
    await waitFor(() => expect(screen.getByText('Current price $150.00')).toBeTruthy());
    type('Liquidation price', '160');
    fireEvent.blur(screen.getByLabelText('Liquidation price'));
    const msg = screen.getByText('For a long, liquidation is below the current price ($150.00).');
    expect(screen.getByLabelText('Liquidation price').getAttribute('aria-describedby')).toContain(
      msg.id,
    );
  });

  it('keeps typed values when coming back (A-33)', () => {
    const { unmount } = renderWithWallet(<ManualCover />);
    type('Margin to cover', '250');
    unmount();
    renderWithWallet(<ManualCover />);
    expect((screen.getByLabelText('Margin to cover') as HTMLInputElement).value).toBe('250');
  });
});
