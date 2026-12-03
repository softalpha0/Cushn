import { act, fireEvent, render, screen } from '@testing-library/react';
import { WalletReadyState } from '@solana/wallet-adapter-base';
import { PublicKey } from '@solana/web3.js';
import { beforeEach, describe, expect, it, vi } from 'vitest';
import { ToastProvider } from '@/components/ui/Toast';
import { router } from '@/test/render';
import { AddressChip } from './AddressChip';
import { ConnectSheet, isRejection } from './ConnectSheet';

// A controllable fake of the wallet adapter hook.
const state = {
  wallets: [] as {
    adapter: { name: string; icon: string; url: string };
    readyState: WalletReadyState;
  }[],
  wallet: null as null | { adapter: { name: string } },
  connected: false,
  connecting: false,
  publicKey: null as PublicKey | null,
  select: vi.fn(),
  connect: vi.fn(() => Promise.resolve()),
  disconnect: vi.fn(() => Promise.resolve()),
};
vi.mock('@solana/wallet-adapter-react', () => ({ useWallet: () => state }));

const phantom = {
  adapter: { name: 'Phantom', icon: 'data:image/svg+xml,', url: 'https://phantom.com' },
  readyState: WalletReadyState.Installed,
};
const mwa = {
  adapter: { name: 'Mobile Wallet Adapter', icon: 'data:image/svg+xml,', url: '' },
  readyState: WalletReadyState.Loadable,
};

beforeEach(() => {
  Object.assign(state, {
    wallets: [phantom, mwa],
    wallet: null,
    connected: false,
    connecting: false,
    publicKey: null,
  });
  state.select.mockClear();
  state.connect.mockClear();
  state.disconnect.mockClear();
  router.push.mockClear();
});

describe('S-02 ConnectSheet', () => {
  it('lists installed wallets first and labels the mobile wallet adapter', () => {
    render(<ConnectSheet open onClose={() => {}} onConnected={() => {}} />);
    expect(screen.getByRole('button', { name: 'Phantom', hidden: true })).toBeTruthy();
    expect(screen.getByText('Other wallets')).toBeTruthy();
    expect(screen.getByRole('button', { name: 'Use mobile wallet', hidden: true })).toBeTruthy();
  });

  it('selects the tapped wallet, connects, and reports success', () => {
    const onConnected = vi.fn();
    const { rerender } = render(<ConnectSheet open onClose={() => {}} onConnected={onConnected} />);
    fireEvent.click(screen.getByRole('button', { name: 'Phantom', hidden: true }));
    expect(state.select).toHaveBeenCalledWith('Phantom');
    state.wallet = { adapter: { name: 'Phantom' } };
    rerender(<ConnectSheet open onClose={() => {}} onConnected={onConnected} />);
    expect(state.connect).toHaveBeenCalledTimes(1);
    expect(screen.getByText('Check your wallet…')).toBeTruthy();
    state.connected = true;
    rerender(<ConnectSheet open onClose={() => {}} onConnected={onConnected} />);
    expect(onConnected).toHaveBeenCalled();
  });

  it('shows a friendly message when no wallet is installed', () => {
    state.wallets = [];
    render(<ConnectSheet open onClose={() => {}} onConnected={() => {}} />);
    expect(screen.getByText('No Solana wallet found in this browser.')).toBeTruthy();
    // Desktop browser: no "open in wallet" buttons (install a wallet instead).
    expect(screen.queryByText('Open in Phantom')).toBeNull();
  });

  it('on a phone browser with no wallet, offers to reopen Cushn in Phantom or Solflare', () => {
    state.wallets = [];
    const ua = vi
      .spyOn(navigator, 'userAgent', 'get')
      .mockReturnValue(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148 Safari/604.1',
      );
    render(<ConnectSheet open onClose={() => {}} onConnected={() => {}} />);
    const here = encodeURIComponent(window.location.href);
    const ref = encodeURIComponent(window.location.origin);
    expect(screen.getByText('Open in Phantom').closest('a')?.getAttribute('href')).toBe(
      `https://phantom.com/ul/browse/${here}?ref=${ref}`,
    );
    expect(screen.getByText('Open in Solflare').closest('a')?.getAttribute('href')).toBe(
      `https://solflare.com/ul/v1/browse/${here}?ref=${ref}`,
    );
    ua.mockRestore();
  });

  it('does not offer them when a wallet is installed', () => {
    const ua = vi
      .spyOn(navigator, 'userAgent', 'get')
      .mockReturnValue(
        'Mozilla/5.0 (iPhone; CPU iPhone OS 18_0 like Mac OS X) Mobile/15E148 Safari/604.1',
      );
    render(<ConnectSheet open onClose={() => {}} onConnected={() => {}} />);
    expect(screen.queryByText('Open in Phantom')).toBeNull();
    ua.mockRestore();
  });
});

describe('isRejection (E-01)', () => {
  it('recognises cancelled or rejected connections', () => {
    expect(isRejection(new Error('User rejected the request.'))).toBe(true);
    expect(isRejection({ name: 'WalletConnectionError', message: 'Connection cancelled' })).toBe(
      true,
    );
    expect(isRejection(new Error('Network down'))).toBe(false);
  });
});

describe('C-22 AddressChip', () => {
  const key = new PublicKey('ESg3vE7eU5JDt44jaDbsFhhBjiW3veGKLTqPbhR9hgGD');

  it('shows a short address and a menu with copy, explorer and disconnect', () => {
    state.connected = true;
    state.publicKey = key;
    render(
      <ToastProvider>
        <AddressChip />
      </ToastProvider>,
    );
    const chip = screen.getByRole('button', { name: /Wallet menu/ });
    expect(chip.textContent).toContain('ESg3…hgGD');
    fireEvent.click(chip);
    expect(chip.getAttribute('aria-expanded')).toBe('true');
    expect(screen.getByRole('menuitem', { name: 'View on explorer' }).getAttribute('href')).toBe(
      'https://explorer.solana.com/address/ESg3vE7eU5JDt44jaDbsFhhBjiW3veGKLTqPbhR9hgGD?cluster=devnet',
    );
    fireEvent.keyDown(document, { key: 'Escape' });
    expect(screen.queryByRole('menu')).toBeNull();
  });

  it('disconnects, confirms with a toast and returns to the landing page', async () => {
    state.connected = true;
    state.publicKey = key;
    render(
      <ToastProvider>
        <AddressChip />
      </ToastProvider>,
    );
    fireEvent.click(screen.getByRole('button', { name: /Wallet menu/ }));
    await act(async () => {
      fireEvent.click(screen.getByRole('menuitem', { name: 'Disconnect' }));
    });
    expect(state.disconnect).toHaveBeenCalled();
    expect(screen.getByRole('status').textContent).toBe('Wallet disconnected');
    expect(router.push).toHaveBeenCalledWith('/');
  });
});
