import { QueryClient, QueryClientProvider } from '@tanstack/react-query';
import { fireEvent, render, screen, waitFor } from '@testing-library/react';
import { Keypair } from '@solana/web3.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { WorkerError } from '@/lib/worker';
import { SettingsScreen, alertErrorText } from './SettingsScreen';

const kp = Keypair.generate();
const state = {
  publicKey: kp.publicKey,
  signMessage: vi.fn(async () => new Uint8Array(64)),
};
vi.mock('@solana/wallet-adapter-react', () => ({ useWallet: () => state }));

/** Fake worker: answers by path; records POSTs. */
let status = { enabled: true, linked: false };
const posts: string[] = [];
const realFetch = globalThis.fetch;
const assign = vi.fn();
beforeEach(() => {
  status = { enabled: true, linked: false };
  posts.length = 0;
  assign.mockClear();
  state.signMessage.mockClear();
  globalThis.fetch = vi.fn(async (input: RequestInfo | URL, init?: RequestInit) => {
    const url = String(input);
    const json = (body: unknown, ok = true) =>
      ({ ok, status: ok ? 200 : 500, json: async () => body }) as Response;
    if (url.includes('/alerts/status')) return json(status);
    if (url.includes('/auth/nonce')) return json({ nonce: 'n1', expiresAt: 0 });
    if (init?.method === 'POST') posts.push(url.replace(/^.*\/alerts/, '/alerts'));
    if (url.endsWith('/alerts/link-code'))
      return json({ deepLink: 'https://t.me/cushn_bot?start=abc' });
    if (url.endsWith('/alerts/unlink')) {
      status = { enabled: true, linked: false };
      return json({ linked: false });
    }
    return json({}, false);
  }) as typeof fetch;
  Object.defineProperty(window, 'location', {
    configurable: true,
    value: { ...window.location, assign },
  });
});
afterEach(() => {
  globalThis.fetch = realFetch;
});

const renderScreen = () =>
  render(
    <QueryClientProvider
      client={new QueryClient({ defaultOptions: { queries: { retry: false } } })}
    >
      <SettingsScreen />
    </QueryClientProvider>,
  );

describe('S-12 Settings: Telegram alerts', () => {
  it('signs, asks for a link code and opens Telegram on the bot', async () => {
    renderScreen();
    fireEvent.click(await screen.findByRole('button', { name: 'Get Telegram alerts' }));
    await waitFor(() => expect(assign).toHaveBeenCalledWith('https://t.me/cushn_bot?start=abc'));
    expect(state.signMessage).toHaveBeenCalledTimes(1);
    expect(posts).toEqual(['/alerts/link-code']);
    expect(screen.getByText('Tap Start in Telegram, then come back here.')).toBeTruthy();
  });

  it('when linked, shows "on" and turns alerts off with a signed request', async () => {
    status = { enabled: true, linked: true };
    renderScreen();
    expect(await screen.findByText('Telegram alerts are on.')).toBeTruthy();
    fireEvent.click(screen.getByRole('button', { name: 'Turn off Telegram alerts' }));
    expect(await screen.findByText('Telegram alerts are off.')).toBeTruthy();
    expect(posts).toEqual(['/alerts/unlink']);
    expect(await screen.findByRole('button', { name: 'Get Telegram alerts' })).toBeTruthy();
  });

  it('says alerts are unavailable when the worker has no bot', async () => {
    status = { enabled: false, linked: false };
    renderScreen();
    expect(await screen.findByText("Telegram alerts aren't available right now.")).toBeTruthy();
    expect(screen.queryByRole('button', { name: 'Get Telegram alerts' })).toBeNull();
  });

  it('links to How it works', async () => {
    renderScreen();
    expect(
      screen.getByRole('link', { name: 'How Cushn works and the risks' }).getAttribute('href'),
    ).toBe('/how-it-works');
  });
});

describe('alertErrorText', () => {
  it('maps wallet cancel, rate limit and anything else (E-01, E-12, generic)', () => {
    expect(alertErrorText(new Error('User rejected the request'))).toContain('You cancelled');
    expect(alertErrorText(new WorkerError(429, 'RATE_LIMITED', 'x', 12))).toContain('12s');
    expect(alertErrorText(new WorkerError(500, 'BOOM', 'x'))).toContain('Something went wrong');
  });
});
