import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * Bug 11: /api/buy-tx (and the Blink) must refuse a market Cushn's worker says is touched, even
 * though the chain still accepts swaps until the market resolves (BR-14). The worker is faked;
 * the chain must not be reached for a refused market.
 */
const fetchMarket = vi.fn(async () => {
  throw new Error('chain should not be read for a refused market');
});
vi.mock('pm-amm-client', () => ({
  CushnPmAmm: class {
    fetchMarket = fetchMarket;
  },
  clusterConfig: () => ({}),
  quoteBuyYesFromAccount: () => ({}),
}));

const { prepareBuyTx, WORKER } = await import('./buyTx');

const MKT = 'J37fYbgh98XVbr1R5kBK89VgKcfZ4KJhZbJKDUBtoyoB';
const WALLET = 'ESg3vE7eU5JDt44jaDbsFhhBjiW3veGKLTqPbhR9hgGD';
let proof: { status: number; body?: object } = { status: 200 };
const realFetch = globalThis.fetch;

beforeEach(() => {
  fetchMarket.mockClear();
  globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url === `${WORKER}/config`) return new Response(JSON.stringify({ buyingPaused: false }));
    if (url === `${WORKER}/proof/${MKT}`)
      return new Response(JSON.stringify(proof.body ?? {}), { status: proof.status });
    return new Response('{}', { status: 404 });
  }) as typeof fetch;
});
afterEach(() => {
  globalThis.fetch = realFetch;
});

const buy = () => prepareBuyTx({ market: MKT, wallet: WALLET, tokens: 100 });

describe('bug 11: no new cover on a touched market', () => {
  it('refuses a touched market before building anything', async () => {
    proof = { status: 200, body: { market: { status: 'touched' } } };
    expect(await buy()).toMatchObject({ ok: false, status: 409, code: 'MARKET_TOUCHED' });
    expect(fetchMarket).not.toHaveBeenCalled();
  });

  it('refuses ended markets and markets Cushn does not know', async () => {
    proof = { status: 200, body: { market: { status: 'resolved' } } };
    expect(await buy()).toMatchObject({ ok: false, code: 'MARKET_CLOSED' });
    proof = { status: 404 };
    expect(await buy()).toMatchObject({ ok: false, status: 404, code: 'NO_MARKET' });
  });

  it("fails closed when the worker can't be reached", async () => {
    proof = { status: 503 };
    expect(await buy()).toMatchObject({ ok: false, status: 503, code: 'BUY_UNAVAILABLE' });
    expect(fetchMarket).not.toHaveBeenCalled();
  });

  it('a live market goes on to the chain checks', async () => {
    proof = { status: 200, body: { market: { status: 'live' } } };
    await buy();
    expect(fetchMarket).toHaveBeenCalledTimes(1);
  });
});
