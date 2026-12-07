// @vitest-environment node
import { PublicKey } from '@solana/web3.js';
import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Feature 27: outside depositors. The pm-AMM client and the worker are faked; the checks must
 * refuse before anything is built, and a good deposit returns an unsigned transaction.
 */
const amm = {
  fetchMarket: vi.fn(),
  buildDepositTx: vi.fn(),
  buildLpClaimTx: vi.fn(),
  simulateLpClaim: vi.fn(),
  lpPositions: vi.fn(),
  connection: { getBalance: vi.fn(), getTokenAccountBalance: vi.fn() },
};
vi.mock('pm-amm-client', () => ({
  CushnPmAmm: class {
    constructor() {
      return amm;
    }
  },
  clusterConfig: () => ({}),
  quoteBuyYesFromAccount: () => ({}),
}));

const { prepareDepositTx, listBacked, prepareLpClaimTx } = await import('./backing');
const { WORKER } = await import('./buyTx');

const MKT = 'J37fYbgh98XVbr1R5kBK89VgKcfZ4KJhZbJKDUBtoyoB';
const MKT2 = '5kqxu77mxs1x4zC4AAnN7Vs6cG5SyGMCCkj8tvZK7VSv';
const WALLET = 'ESg3vE7eU5JDt44jaDbsFhhBjiW3veGKLTqPbhR9hgGD';
const USDC_MINT = { toBase58: () => 'EPjFWdd5AufqSSqeM2qN1xzybapC8G4wEGGkZwyTDt1v' };
let proofStatus = 'live';
const realFetch = globalThis.fetch;
const fakeTx = { serialize: () => Buffer.from('tx') };

beforeEach(() => {
  vi.clearAllMocks();
  proofStatus = 'live';
  amm.fetchMarket.mockResolvedValue({
    resolved: false,
    endTs: Math.floor(Date.now() / 1000) + 3600,
    collateralMint: new PublicKey(USDC_MINT.toBase58()),
  });
  amm.connection.getBalance.mockResolvedValue(1_000_000_000);
  amm.connection.getTokenAccountBalance.mockResolvedValue({ value: { amount: '100000000' } });
  amm.buildDepositTx.mockResolvedValue({ tx: fakeTx, lastValidBlockHeight: 9 });
  amm.buildLpClaimTx.mockResolvedValue({ tx: fakeTx, lastValidBlockHeight: 9 });
  globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url === `${WORKER}/config`) return new Response(JSON.stringify({ buyingPaused: false }));
    if (url === `${WORKER}/proof/${MKT}`)
      return new Response(
        JSON.stringify({ market: { status: proofStatus, asset: 'SOL', direction: 'down' } }),
      );
    if (url === `${WORKER}/lp-markets`)
      return new Response(
        JSON.stringify([
          {
            pubkey: MKT,
            asset: 'SOL',
            direction: 'down',
            strike: '66',
            endTs: Math.floor(Date.now() / 1000) + 600,
            status: 'live',
            outcome: null,
          },
          {
            pubkey: MKT2,
            asset: 'SOL',
            direction: 'up',
            strike: '80',
            endTs: 1,
            status: 'resolved',
            outcome: 'no',
          },
        ]),
      );
    return new Response('{}', { status: 404 });
  }) as typeof fetch;
});
afterEach(() => {
  globalThis.fetch = realFetch;
});

describe('Feature 27: deposit', () => {
  it('builds an unsigned deposit for a live market', async () => {
    const r = await prepareDepositTx({ market: MKT, wallet: WALLET, usdc: 50 });
    expect(r).toMatchObject({ ok: true, amountRaw: '50000000', lastValidBlockHeight: 9 });
    expect(amm.buildDepositTx.mock.calls[0]![3]).toBe(50_000_000n);
  });

  it('refuses touched markets, bad amounts and short balances before building', async () => {
    proofStatus = 'touched';
    expect(await prepareDepositTx({ market: MKT, wallet: WALLET, usdc: 50 })).toMatchObject({
      ok: false,
      code: 'MARKET_TOUCHED',
    });
    proofStatus = 'live';
    expect(await prepareDepositTx({ market: MKT, wallet: WALLET, usdc: 0 })).toMatchObject({
      code: 'BAD_AMOUNT',
    });
    expect(await prepareDepositTx({ market: MKT, wallet: WALLET, usdc: 1001 })).toMatchObject({
      code: 'BAD_AMOUNT',
    });
    amm.connection.getTokenAccountBalance.mockResolvedValue({ value: { amount: '10000000' } });
    expect(await prepareDepositTx({ market: MKT, wallet: WALLET, usdc: 50 })).toMatchObject({
      code: 'NOT_ENOUGH_USDC',
    });
    expect(amm.buildDepositTx).not.toHaveBeenCalled();
  });
});

describe('Feature 27: backed markets and claims', () => {
  it('lists only markets the wallet backed, with open and claimable states', async () => {
    amm.lpPositions.mockResolvedValue(
      new Map([
        [MKT, 50_000_000n],
        [MKT2, 25_000_000n],
      ]),
    );
    amm.simulateLpClaim.mockResolvedValue(26_100_000n);
    const r = await listBacked(WALLET);
    expect(r).toMatchObject({
      ok: true,
      markets: [
        { pubkey: MKT, state: 'open', depositedRaw: '50000000' },
        { pubkey: MKT2, state: 'claimable', claimRaw: '26100000', depositedRaw: '25000000' },
      ],
    });
  });

  it('a claim needs a settled market with something left', async () => {
    expect(await prepareLpClaimTx({ market: MKT, wallet: WALLET })).toMatchObject({
      code: 'NOT_RESOLVED',
    });
    amm.fetchMarket.mockResolvedValue({ resolved: true });
    amm.simulateLpClaim.mockResolvedValue(null);
    expect(await prepareLpClaimTx({ market: MKT, wallet: WALLET })).toMatchObject({
      code: 'NOTHING_TO_CLAIM',
    });
    amm.simulateLpClaim.mockResolvedValue(26_100_000n);
    expect(await prepareLpClaimTx({ market: MKT, wallet: WALLET })).toMatchObject({
      ok: true,
      claimRaw: '26100000',
    });
  });
});
