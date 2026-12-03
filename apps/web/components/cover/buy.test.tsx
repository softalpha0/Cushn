import { fireEvent, screen } from '@testing-library/react';
import { toBase } from 'core';
import { describe, expect, it, vi } from 'vitest';
import { acceptDisclosure, hasAcceptedDisclosure } from '@/lib/buy';
import { t } from '@/lib/copy';
import { renderWithWallet } from '@/test/render';
import { ReviewSheet } from './ReviewSheet';
import { TxStatus } from './TxStatus';

const NOW = Date.UTC(2026, 11, 2, 14, 20) / 1000;
const sheet = (over: Partial<Parameters<typeof ReviewSheet>[0]> = {}) => {
  const onConfirm = vi.fn();
  renderWithWallet(
    <ReviewSheet
      open
      onClose={() => {}}
      asset="SOL"
      strike={toBase('143.5')}
      endTs={NOW + 2400}
      now={NOW}
      costRaw={6_120_000n}
      payoutRaw={100_000_000n}
      feeLamports={1_513_950}
      firstTime={false}
      waitingWallet={false}
      error={null}
      blocked={false}
      onConfirm={onConfirm}
      {...over}
    />,
  );
  return onConfirm;
};
const confirm = () =>
  screen.getByRole('button', { name: 'Confirm in wallet' }) as HTMLButtonElement;

describe('S-05 Review sheet', () => {
  it('shows the question, cost, payout and network fee', () => {
    sheet();
    expect(screen.getByText(/SOL touches \$143\.50 before/)).toBeTruthy();
    expect(screen.getByText('$6.12 USDC')).toBeTruthy();
    expect(screen.getByText('$100.00 USDC')).toBeTruthy();
    expect(screen.getByText('~0.00151 SOL')).toBeTruthy();
  });

  it('AC-18: first purchase → confirm disabled until the disclosure is ticked', () => {
    const onConfirm = sheet({ firstTime: true });
    expect(confirm().disabled).toBe(true);
    fireEvent.click(screen.getByRole('checkbox'));
    expect(confirm().disabled).toBe(false);
    fireEvent.click(confirm());
    expect(onConfirm).toHaveBeenCalledTimes(1);
  });

  it('AC-18: later purchases skip the disclosure (remembered per wallet)', () => {
    expect(hasAcceptedDisclosure('W1')).toBe(false);
    acceptDisclosure('W1');
    expect(hasAcceptedDisclosure('W1')).toBe(true);
    expect(hasAcceptedDisclosure('W2')).toBe(false);
    sheet({ firstTime: false });
    expect(screen.queryByRole('checkbox')).toBeNull();
    expect(confirm().disabled).toBe(false);
  });

  it('E-02/E-04: blocked balance keeps confirm disabled and shows why', () => {
    sheet({ blocked: true, error: 'You need $6.12 USDC. You have $1.00. Nothing was sent.' });
    expect(confirm().disabled).toBe(true);
    expect(screen.getByRole('alert').textContent).toContain('You need $6.12 USDC');
  });

  it('Feature 24: devnet E-02 names the right token and offers the test-USDC button', () => {
    sheet({
      blocked: true,
      error: t('error.E-02devnet', { need: '$0.70', have: '$0.00' }),
      errorAction: <button type="button">Get 1,000 test USDC</button>,
    });
    expect(screen.getByRole('alert').textContent).toContain('test USDC (pm-AMM mUSDC)');
    expect(screen.getByRole('alert').textContent).toContain('Circle devnet USDC does not work');
    expect(screen.getByRole('button', { name: 'Get 1,000 test USDC' })).toBeTruthy();
  });

  it('double tap: while the wallet is open the button is busy and does nothing', () => {
    const onConfirm = sheet({ waitingWallet: true });
    const btn = screen.getByRole('button', {
      name: /Waiting for your wallet/,
    }) as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
    fireEvent.click(btn);
    expect(onConfirm).not.toHaveBeenCalled();
  });

  it('"Read the risks" opens the FAQ inline', () => {
    sheet({ firstTime: true });
    fireEvent.click(screen.getByRole('button', { name: 'Read the risks' }));
    expect(screen.getByText('Is this insurance?')).toBeTruthy();
  });
});

describe('S-06 Transaction status', () => {
  const tx = (state: Parameters<typeof TxStatus>[0]['state']) =>
    renderWithWallet(
      <TxStatus
        state={state}
        signature="5ig"
        successText="You're covered."
        onDone={() => {}}
        onRetry={() => {}}
        onCheckAgain={() => {}}
      />,
    );
  it('pending: no buttons, explorer link', () => {
    tx('pending');
    expect(screen.getByRole('heading').textContent).toBe('Confirming on Solana…');
    expect(screen.queryByRole('button')).toBeNull();
    expect(screen.getByRole('link', { name: 'View on explorer' }).getAttribute('href')).toContain(
      '5ig',
    );
  });
  it('failure says no funds moved and offers a retry', () => {
    tx('failure');
    expect(screen.getByRole('heading').textContent).toContain('No funds moved');
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
  });
  it('timeout offers "Check again"', () => {
    tx('timeout');
    expect(screen.getByRole('button', { name: 'Check again' })).toBeTruthy();
  });
});
