import { screen, waitFor } from '@testing-library/react';
import { render } from '@testing-library/react';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';
import type { PerpPosition } from 'perps-adapter';
import { type PositionsResponse, fromJson, sortPositions, toJson } from '@/lib/positions';
import { renderWithWallet } from '@/test/render';
import { PositionCard } from './PositionCard';
import { PositionsScreen } from './PositionsScreen';

vi.mock('@solana/wallet-adapter-react', async (orig) => {
  const real = await orig<typeof import('@solana/wallet-adapter-react')>();
  const { PublicKey } = await import('@solana/web3.js');
  return {
    ...real,
    useWallet: () => ({
      ...real.useWallet(),
      connected: true,
      publicKey: new PublicKey('ESg3vE7eU5JDt44jaDbsFhhBjiW3veGKLTqPbhR9hgGD'),
    }),
  };
});

const base: PerpPosition = {
  id: 'phoenix:1:SOL',
  venue: 'phoenix',
  asset: 'SOL',
  side: 'long',
  size: '10',
  sizeUsd: 1_500_000_000n,
  entryPrice: 150_000_000n,
  markPrice: 150_000_000n,
  marginUsd: 150_000_000n,
  leverage: 10,
  liquidationPrice: 138_000_000n,
  liquidationSource: 'venue',
  marginMode: 'isolated',
  coverable: true,
};
const cross: PerpPosition = {
  ...base,
  id: 'phoenix:0:ETH',
  asset: 'ETH',
  marginMode: 'cross',
  coverable: false,
  liquidationPrice: null,
  liquidationSource: null,
};
const jup: PerpPosition = {
  ...base,
  id: 'jupiter:x',
  venue: 'jupiter',
  liquidationPrice: 145_000_000n,
  liquidationSource: 'estimate',
};

describe('positions JSON + sort', () => {
  it('round-trips bigint money through JSON', () => {
    expect(fromJson(JSON.parse(JSON.stringify(toJson(base))))).toEqual(base);
  });
  it('puts coverable first, then closest to liquidation first', () => {
    expect(sortPositions([cross, base, jup]).map((p) => p.id)).toEqual([
      'jupiter:x',
      'phoenix:1:SOL',
      'phoenix:0:ETH',
    ]);
  });
});

describe('C-03 PositionCard', () => {
  it('shows title, venue, entry, size, liquidation and distance', () => {
    render(<PositionCard position={base} />);
    expect(screen.getByRole('heading', { name: 'SOL long 10x' })).toBeTruthy();
    expect(screen.getByText('Phoenix')).toBeTruthy();
    expect(screen.getByText('$150.00')).toBeTruthy();
    expect(screen.getByText('$1,500.00')).toBeTruthy();
    expect(screen.getByText(/\$138\.00/)).toBeTruthy();
    expect(screen.getByText('8.0% away')).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Cover this SOL long' })).toBeTruthy();
  });
  it('labels estimated liquidation prices and warns under 5%', () => {
    render(<PositionCard position={jup} />);
    expect(screen.getByText(/\(estimate\)/)).toBeTruthy();
    expect(screen.getByText('3.3% away').className).toContain('text-warn');
  });
  it('routes multi-position cross accounts to manual cover (no cover button)', () => {
    render(<PositionCard position={cross} />);
    expect(screen.getByRole('heading', { name: 'ETH long · cross' })).toBeTruthy();
    expect(screen.getByText(/has other positions/)).toBeTruthy();
    expect(screen.queryByRole('link', { name: /Cover this/ })).toBeNull();
  });
});

describe('C-03 single-position cross (BR-01, Dec 3)', () => {
  it('offers cover and says the price can move', () => {
    render(<PositionCard position={{ ...base, id: 'phoenix:0:SOL', marginMode: 'cross' }} />);
    expect(screen.getByRole('link', { name: /Cover this/ })).toBeTruthy();
    expect(screen.getByText(/this price moves if you open more positions/)).toBeTruthy();
  });
});

describe('S-03 PositionsScreen', () => {
  const realFetch = globalThis.fetch;
  const respond = (body: Partial<PositionsResponse>, status = 200) => {
    globalThis.fetch = vi.fn(async () => ({
      ok: status < 400,
      status,
      json: async () => body,
    })) as never;
  };
  beforeEach(() => vi.clearAllMocks());
  afterEach(() => {
    globalThis.fetch = realFetch;
  });

  it('lists positions from the API', async () => {
    respond({
      wallet: 'w',
      updatedAt: Date.now(),
      venues: [
        { venue: 'phoenix', status: 'ok' },
        { venue: 'jupiter', status: 'ok' },
      ],
      positions: [toJson(base)],
    });
    renderWithWallet(<PositionsScreen />);
    expect(await screen.findByRole('heading', { name: 'SOL long 10x' })).toBeTruthy();
    expect(
      (globalThis.fetch as unknown as { mock: { calls: string[][] } }).mock.calls[0]?.[0],
    ).toBe('/api/positions?wallet=ESg3vE7eU5JDt44jaDbsFhhBjiW3veGKLTqPbhR9hgGD');
  });

  it('shows the empty state with venue links (AC-02)', async () => {
    respond({
      wallet: 'w',
      updatedAt: Date.now(),
      venues: [
        { venue: 'phoenix', status: 'ok' },
        { venue: 'jupiter', status: 'ok' },
      ],
      positions: [],
    });
    renderWithWallet(<PositionsScreen />);
    expect(
      await screen.findByText('No open perps found on Phoenix or Jupiter for this wallet.'),
    ).toBeTruthy();
    expect(screen.getByRole('link', { name: 'Open a trade on Phoenix' }).getAttribute('href')).toBe(
      'https://phoenix.trade',
    );
  });

  it('says which venue failed but still shows the other', async () => {
    respond({
      wallet: 'w',
      updatedAt: Date.now(),
      venues: [
        { venue: 'phoenix', status: 'ok' },
        { venue: 'jupiter', status: 'error' },
      ],
      positions: [toJson(base)],
    });
    renderWithWallet(<PositionsScreen />);
    expect(
      await screen.findByText("Couldn't load your Jupiter positions. Showing the rest."),
    ).toBeTruthy();
    expect(screen.getByRole('heading', { name: 'SOL long 10x' })).toBeTruthy();
  });

  it('shows E-10 with a retry button when the API is down', async () => {
    respond({}, 502);
    renderWithWallet(<PositionsScreen />);
    await waitFor(
      () => expect(screen.getByText("Can't load your positions right now.")).toBeTruthy(),
      { timeout: 8000 },
    );
    expect(screen.getByRole('button', { name: 'Try again' })).toBeTruthy();
  }, 10000);
});
