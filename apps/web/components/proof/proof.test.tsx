import { screen, waitFor } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import { renderWithWallet } from '@/test/render';
import { ProofView, priceText } from './ProofView';

const NOW = Date.UTC(2026, 11, 2, 16, 0);
let body: unknown = null;
let status = 200;
beforeEach(() => {
  vi.useFakeTimers({ toFake: ['Date'] });
  vi.setSystemTime(new Date(NOW));
  status = 200;
  vi.stubGlobal(
    'fetch',
    vi.fn(
      async () =>
        new Response(JSON.stringify(body), {
          status,
          headers: { 'content-type': 'application/json' },
        }),
    ),
  );
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
const market = (over: object = {}) => ({
  pubkey: 'Mkt1111111111111111111111111111111111111111',
  asset: 'SOL',
  direction: 'down',
  strike: '143.5',
  startTs: NOW / 1000 - 3600,
  endTs: NOW / 1000 - 60,
  status: 'resolved',
  outcome: 'yes',
  createTx: 'create11112222',
  resolveTx: 'resolve33334444',
  ...over,
});

describe('S-09 proof page', () => {
  it('Touched: shows the rule, touch price ± confidence, feed and resolve tx', async () => {
    body = {
      market: market(),
      rule: { maxConfBps: 50, maxAgeSecs: 10, feedSource: 'pyth' },
      touched: true,
      proof: {
        feedId: 'ef0d8b6fda2ceba41da15d4095d1da392a0d2f8ed0c6c7bc0f4cfac8c280b56d',
        price: '143.48000000',
        conf: '0.05000000',
        publishTime: NOW / 1000 - 1200,
        rawUpdateHex: '504e4155',
      },
    };
    renderWithWallet(<ProofView market="Mkt1111111111111111111111111111111111111111" />);
    await waitFor(() => expect(screen.getByText('Touched: price reached the strike')).toBeTruthy());
    expect(screen.getByText(/Touched if Pyth SOL\/USD is at or below \$143\.50/)).toBeTruthy();
    expect(screen.getByText('$143.4800 ± $0.0500')).toBeTruthy();
    expect(screen.getByRole('button', { name: /Pyth SOL\/USD · ef0d…b56d/ })).toBeTruthy();
    expect(screen.getByRole('link', { name: /reso…4444/ }).getAttribute('href')).toContain(
      'resolve33334444',
    );
  });
  it('Not touched: says the price never reached the strike', async () => {
    body = {
      market: market({ outcome: 'no' }),
      rule: { maxConfBps: 50, maxAgeSecs: 10, feedSource: 'pyth' },
      touched: false,
      proof: null,
    };
    renderWithWallet(<ProofView market="Mkt1" />);
    await waitFor(() => expect(screen.getByText(/never reached the strike/)).toBeTruthy());
  });
  it('on-chain Pyth: links the mainnet price account and states the 90 s age rule', async () => {
    body = {
      market: market(),
      rule: { maxConfBps: 50, maxAgeSecs: 90, feedSource: 'pyth-onchain' },
      touched: true,
      proof: {
        feedId: 'pyth-onchain:7UVimffxr9ow1uXYxsr4LHAcV58mLzhmwaeKvJ1pjLiE',
        price: '143.40000000',
        conf: '0.03000000',
        publishTime: NOW / 1000 - 100,
        rawUpdateHex: '',
      },
    };
    renderWithWallet(<ProofView market="Mkt1" />);
    await waitFor(() => expect(screen.getByText(/age ≤ 90 s/)).toBeTruthy());
    const link = screen.getByRole('link', {
      name: /Pyth SOL\/USD price account on Solana · 7UVi…jLiE/,
    });
    expect(link.getAttribute('href')).toBe(
      'https://explorer.solana.com/address/7UVimffxr9ow1uXYxsr4LHAcV58mLzhmwaeKvJ1pjLiE',
    );
  });
  it('not found', async () => {
    status = 404;
    body = { error: { code: 'NOT_FOUND', message: 'x' } };
    renderWithWallet(<ProofView market="Nope" />);
    await waitFor(() =>
      expect(screen.getByText("There's no Cushn market at this address.")).toBeTruthy(),
    );
  });
  it('formats prices', () => {
    expect(priceText('60123.45000000', '12.50000000')).toBe('$60123.45 ± $12.50');
  });
});
