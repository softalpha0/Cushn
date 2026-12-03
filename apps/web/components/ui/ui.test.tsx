import { act, fireEvent, render, screen } from '@testing-library/react';
import { basisGap } from 'core';
import { useState } from 'react';
import { describe, expect, it, vi } from 'vitest';
import { usdToBase } from '@/lib/format';
import { AppNav } from './AppNav';
import { Banner } from './Banner';
import { BottomSheet } from './BottomSheet';
import { Button } from './Button';
import { ChipGroup } from './ChipGroup';
import { CushionMeter } from './CushionMeter';
import { QuoteBreakdown } from './QuoteBreakdown';
import { StatusBadge } from './StatusBadge';
import { TOAST_MS, ToastProvider, useToast } from './Toast';

const $ = usdToBase;
const NOW = Date.UTC(2026, 11, 1, 14, 20) / 1000;

describe('C-01 Button', () => {
  it('shows and links the reason when disabled', () => {
    render(
      <Button disabledReason="Add about 0.01 SOL to pay network fees.">Confirm in wallet</Button>,
    );
    const btn = screen.getByRole('button', { name: 'Confirm in wallet' }) as HTMLButtonElement;
    expect(btn.disabled).toBe(true);
    const reason = document.getElementById(btn.getAttribute('aria-describedby') ?? '');
    expect(reason?.textContent).toBe('Add about 0.01 SOL to pay network fees.');
  });
  it('blocks clicks and shows the verb while loading', () => {
    const onClick = vi.fn();
    render(
      <Button loading loadingLabel="Confirming…" onClick={onClick}>
        Confirm
      </Button>,
    );
    const btn = screen.getByRole('button') as HTMLButtonElement;
    expect(btn.textContent).toBe('Confirming…');
    fireEvent.click(btn);
    expect(onClick).not.toHaveBeenCalled();
  });
});

describe('C-02 ChipGroup', () => {
  function Harness() {
    const [v, setV] = useState('1h');
    return (
      <ChipGroup
        label="Cover length"
        value={v}
        onChange={setV}
        options={[
          { value: '15m', label: '15 min' },
          { value: '1h', label: '1 hour', description: 'ends 4:00 PM' },
          { value: '4h', label: '4 hours', status: 'disabled' },
          { value: '24h', label: '24 hours', status: 'new' },
        ]}
      />
    );
  }
  it('is a radio group with one selected chip and a spoken end time', () => {
    render(<Harness />);
    expect(screen.getByRole('radiogroup', { name: 'Cover length' })).toBeTruthy();
    expect(
      screen.getByRole('radio', { name: '1 hour, ends 4:00 PM' }).getAttribute('aria-checked'),
    ).toBe('true');
  });
  it('moves with arrow keys and skips disabled chips', () => {
    render(<Harness />);
    fireEvent.keyDown(screen.getByRole('radio', { name: /1 hour/ }), { key: 'ArrowRight' });
    expect(screen.getByRole('radio', { name: '24 hours' }).getAttribute('aria-checked')).toBe(
      'true',
    );
    fireEvent.keyDown(screen.getByRole('radio', { name: '24 hours' }), { key: 'ArrowRight' });
    expect(screen.getByRole('radio', { name: '15 min' }).getAttribute('aria-checked')).toBe('true');
  });
});

describe('C-05 StatusBadge', () => {
  it('always shows a word, not just a colour', () => {
    render(<StatusBadge status="touched" />);
    expect(screen.getByText('Touched')).toBeTruthy();
  });
});

describe('C-06 QuoteBreakdown', () => {
  const quote = {
    costUsd: $('6.12'),
    feeUsd: $('0.12'),
    payoutUsd: $('100'),
    endTs: Date.UTC(2026, 11, 1, 16) / 1000,
    gap: basisGap({ strike: $('143.50'), liq: $('143.20'), side: 'long' }),
  };
  it('shows cost with its fee row, payout, payout time and gap', () => {
    render(
      <QuoteBreakdown state="ready" quote={quote} now={NOW} timeZone="UTC" nextRefreshIn={4} />,
    );
    expect(screen.getByText('$6.12').getAttribute('aria-label')).toBe('6 dollars 12 cents');
    expect(screen.getByText('Fee (2%)')).toBeTruthy();
    expect(screen.getByText('$0.12')).toBeTruthy();
    expect(screen.getByText('$100.00')).toBeTruthy();
    expect(screen.getByText(/^Today 4:00\s?PM$/)).toBeTruthy();
    expect(screen.getByText('Best match · 0.2% from your liq')).toBeTruthy();
    expect(screen.getByText('New price in 4s')).toBeTruthy();
    // Feature 25: $100 ÷ $6.12 = 16.3 → "16x"
    expect(screen.getByText('If hit, that pays 16x what you pay.')).toBeTruthy();
  });
  it('marks an expired quote as out of date', () => {
    render(<QuoteBreakdown state="expired" quote={quote} now={NOW} timeZone="UTC" />);
    expect(screen.getByText('This price is out of date.')).toBeTruthy();
    expect(screen.queryByText(/New price in/)).toBeNull();
  });
  it('never shows numbers while loading, opening or unavailable', () => {
    const { rerender } = render(<QuoteBreakdown state="loading" quote={quote} now={NOW} />);
    expect(screen.queryByText('$6.12')).toBeNull();
    rerender(<QuoteBreakdown state="opening" quote={quote} now={NOW} openingSecs={7} />);
    expect(screen.getByText('Opening market… 7s')).toBeTruthy();
    rerender(<QuoteBreakdown state="unavailable" quote={quote} now={NOW} />);
    expect(screen.getByText("Can't get a price right now. Retrying…")).toBeTruthy();
  });
  it('warns on a big gap', () => {
    render(
      <QuoteBreakdown
        state="ready"
        now={NOW}
        quote={{ ...quote, gap: basisGap({ strike: $('148'), liq: $('143.20'), side: 'long' }) }}
      />,
    );
    expect(screen.getByText(/Big gap/)).toBeTruthy();
  });
});

describe('C-07 CushionMeter', () => {
  it('builds the accessible sentence from the numbers', () => {
    render(
      <CushionMeter
        asset="SOL"
        side="long"
        price={$('150')}
        strike={$('143.50')}
        liq={$('143.20')}
      />,
    );
    expect(screen.getByRole('img').getAttribute('aria-label')).toBe(
      'SOL at $150.00. Cover pays at $143.50, 4.3% away. Liquidation at $143.20.',
    );
    expect(screen.getByText('$6.50 (4.3%) until cover pays')).toBeTruthy();
  });
  it('places markers left to right: liq, strike, price (long)', () => {
    render(
      <CushionMeter
        asset="SOL"
        side="long"
        price={$('150')}
        strike={$('143.50')}
        liq={$('143.20')}
      />,
    );
    const strike = parseFloat(screen.getByTestId('strike-marker').style.left);
    const zone = screen.getByTestId('covered-zone');
    expect(parseFloat(zone.style.left)).toBe(strike);
    expect(strike).toBeGreaterThan(0);
  });
  it('pulses once when price is within 2% of the strike', () => {
    render(<CushionMeter asset="SOL" side="long" price={$('145.50')} strike={$('143.50')} />);
    expect(screen.getByTestId('strike-marker').className).toContain('animate-pulse-once');
  });
  it('fills to the strike when touched (no covered zone)', () => {
    render(
      <CushionMeter
        asset="SOL"
        side="long"
        price={$('143.40')}
        strike={$('143.50')}
        status="touched"
      />,
    );
    expect(screen.queryByTestId('covered-zone')).toBeNull();
    expect(screen.getByTestId('strike-marker').className).toContain('bg-warn');
  });
  it('mirrors for shorts (zone from price up to the strike)', () => {
    render(<CushionMeter asset="ETH" side="short" price={$('3000')} strike={$('3150')} />);
    const zone = screen.getByTestId('covered-zone');
    expect(parseFloat(zone.style.left)).toBeLessThan(
      parseFloat(screen.getByTestId('strike-marker').style.left),
    );
  });
  it('mirrors the label order for shorts (now · strike · liq, left to right)', () => {
    render(
      <CushionMeter
        asset="ETH"
        side="short"
        price={$('3000')}
        strike={$('3150')}
        liq={$('3160')}
      />,
    );
    expect(screen.getByTestId('meter-labels').className).toContain('flex-row-reverse');
  });
  it('shows a no-data state', () => {
    render(<CushionMeter asset="SOL" side="long" price={null} strike={$('143.50')} />);
    expect(screen.getByRole('img').getAttribute('aria-label')).toBe('Price unavailable');
  });
  it('an ended (expired or redeemed) cover shows no covered zone and no "until cover pays"', () => {
    render(
      <CushionMeter asset="SOL" side="long" price={$('150')} strike={$('143.50')} status="ended" />,
    );
    expect(screen.queryByTestId('covered-zone')).toBeNull();
    expect(screen.queryByText(/until cover pays/)).toBeNull();
  });
  it('uses the example label for the landing demo', () => {
    render(
      <CushionMeter
        asset="SOL"
        side="long"
        price={$('150')}
        strike={$('143.50')}
        exampleLabel="Example: SOL at $150.00, covered at $143.50"
      />,
    );
    expect(screen.getByRole('img').getAttribute('aria-label')).toBe(
      'Example: SOL at $150.00, covered at $143.50. $6.50 (4.3%) until cover pays',
    );
  });
});

describe('C-10 BottomSheet', () => {
  function Harness({ dismissible = true }: { dismissible?: boolean }) {
    const [open, setOpen] = useState(false);
    return (
      <>
        <button onClick={() => setOpen(true)}>Open</button>
        <BottomSheet
          open={open}
          onClose={() => setOpen(false)}
          title="Review your cover"
          dismissible={dismissible}
        >
          <p>Body</p>
        </BottomSheet>
      </>
    );
  }
  it('opens, focuses the title, and closes with the close button and Esc', () => {
    render(<Harness />);
    fireEvent.click(screen.getByText('Open'));
    const dialog = document.querySelector('dialog') as HTMLDialogElement;
    expect(dialog.hasAttribute('open')).toBe(true);
    expect(document.activeElement?.textContent).toBe('Review your cover');
    fireEvent.click(screen.getByRole('button', { name: 'Close', hidden: true }));
    expect(dialog.hasAttribute('open')).toBe(false);
    fireEvent.click(screen.getByText('Open'));
    fireEvent(dialog, new Event('cancel', { cancelable: true }));
    expect(dialog.hasAttribute('open')).toBe(false);
  });
  it('stays open when not dismissible', () => {
    render(<Harness dismissible={false} />);
    fireEvent.click(screen.getByText('Open'));
    const dialog = document.querySelector('dialog') as HTMLDialogElement;
    fireEvent(dialog, new Event('cancel', { cancelable: true }));
    expect(dialog.hasAttribute('open')).toBe(true);
    expect(
      (screen.getByRole('button', { name: 'Close', hidden: true }) as HTMLButtonElement).disabled,
    ).toBe(true);
  });
});

describe('C-11 Toast', () => {
  function Trigger({ variant }: { variant: 'info' | 'error' }) {
    const toast = useToast();
    return <button onClick={() => toast('Hello', variant)}>go</button>;
  }
  it('auto-dismisses after 4 s (info) and announces errors as alerts', () => {
    vi.useFakeTimers();
    const { unmount } = render(
      <ToastProvider>
        <Trigger variant="info" />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByText('go'));
    expect(screen.getByRole('status').textContent).toBe('Hello');
    act(() => vi.advanceTimersByTime(TOAST_MS.info + 10));
    expect(screen.queryByRole('status')).toBeNull();
    unmount();
    render(
      <ToastProvider>
        <Trigger variant="error" />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByText('go'));
    expect(screen.getByRole('alert').textContent).toBe('Hello');
    vi.useRealTimers();
  });
});

describe('C-12 Banner', () => {
  it('uses alert for wrong network and status otherwise', () => {
    render(
      <>
        <Banner variant="wrongNetwork">Wrong</Banner>
        <Banner variant="offline">Off</Banner>
      </>,
    );
    expect(screen.getByRole('alert').textContent).toBe('Wrong');
    expect(screen.getByRole('status').textContent).toBe('Off');
  });
});

describe('C-15 AppNav', () => {
  it('has four labelled destinations and marks the current one', () => {
    render(<AppNav active="covers" preview />);
    expect(screen.getAllByRole('link')).toHaveLength(4);
    expect(screen.getByRole('link', { name: 'Covers' }).getAttribute('aria-current')).toBe('page');
    expect(screen.getByRole('link', { name: 'Positions' }).getAttribute('aria-current')).toBeNull();
  });
});
