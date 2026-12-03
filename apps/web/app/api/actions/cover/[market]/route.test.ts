import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/**
 * The Blink route (Feature 22) with the worker and chain faked: kill switch refuses, closed and
 * touched markets refuse, the risk tick box and the caps are enforced, and a good request gets
 * the same unsigned transaction lib/server/buyTx.ts builds for /api/buy-tx.
 */
const prepareBuyTx = vi.fn();
let paused: boolean | null = false;
vi.mock('@/lib/server/buyTx', () => ({
  WORKER: 'http://worker',
  cluster: 'devnet',
  describe: (e: unknown) => String(e),
  buyingPaused: async () => paused,
  ammClient: () => ({ fetchMarket: async () => ({}) }),
  prepareBuyTx: (...a: unknown[]) => prepareBuyTx(...a),
}));
vi.mock('pm-amm-client', () => ({
  quoteBuyYesFromAccount: (_m: unknown, _a: unknown, tokens: number) => ({
    usdcInRaw: tokens * 31_200,
  }),
}));

const { GET, POST, OPTIONS } = await import('./route');

const MKT = 'J37fYbgh98XVbr1R5kBK89VgKcfZ4KJhZbJKDUBtoyoB';
const WALLET = 'ESg3vE7eU5JDt44jaDbsFhhBjiW3veGKLTqPbhR9hgGD';
const now = Math.floor(Date.now() / 1000);
let market: Record<string, unknown>;
const realFetch = globalThis.fetch;

beforeEach(() => {
  paused = false;
  prepareBuyTx.mockReset();
  market = {
    pubkey: MKT,
    asset: 'SOL',
    direction: 'down',
    strike: '57',
    startTs: now - 600,
    endTs: now + 3000,
    status: 'live',
  };
  globalThis.fetch = vi.fn(async (input: RequestInfo | URL) => {
    const url = String(input);
    if (url === `http://worker/proof/${MKT}`)
      return new Response(JSON.stringify({ market }), { status: 200 });
    return new Response('{}', { status: 404 });
  }) as typeof fetch;
});
afterEach(() => {
  globalThis.fetch = realFetch;
});

const ctx = (m = MKT) => ({ params: Promise.resolve({ market: m }) });
const get = () => GET(new Request(`https://cushn.app/api/actions/cover/${MKT}`), ctx());
const post = (query: string, account: unknown = WALLET) =>
  POST(
    new Request(`https://cushn.app/api/actions/cover/${MKT}?${query}`, {
      method: 'POST',
      body: JSON.stringify({ account }),
    }),
    ctx(),
  );

describe('GET /api/actions/cover/[market] (the card)', () => {
  it('answers CORS preflight with the Actions headers', async () => {
    const res = OPTIONS();
    expect(res.status).toBe(204);
    expect(res.headers.get('access-control-allow-origin')).toBe('*');
    expect(res.headers.get('x-blockchain-ids')).toContain('solana:');
  });

  it('shows sizes with live costs, a custom amount and a required risk box', async () => {
    const res = await get();
    expect(res.status).toBe(200);
    expect(res.headers.get('x-action-version')).toBeTruthy();
    const b = await res.json();
    expect(b).toMatchObject({
      type: 'action',
      icon: 'https://cushn.app/icons/icon-512.png',
      title: 'Cushn cover: SOL drops to $57.00',
      label: 'Buy cover',
    });
    expect(b.disabled).toBeUndefined();
    const [action] = b.links.actions;
    expect(action.type).toBe('transaction');
    const [size, custom, accept] = action.parameters;
    expect(size.options.map((o: { label: string }) => o.label)).toEqual([
      '$50 payout · costs $1.56 (32x)',
      '$100 payout · costs $3.12 (32x)',
      '$250 payout · costs $7.80 (32x)',
      'Other amount (enter below)',
    ]);
    expect(size.options[1].value).toBe('100:3120000');
    expect(custom).toMatchObject({ type: 'number', max: 500 });
    expect(accept).toMatchObject({ type: 'checkbox', required: true });
  });

  it('a 7-day market offers only sizes under its 200 cap', async () => {
    market.startTs = now - 3600;
    market.endTs = now + 7 * 24 * 3600;
    const b = await (await get()).json();
    const [size, custom] = b.links.actions[0].parameters;
    expect(size.options).toHaveLength(3); // $50, $100, other
    expect(custom.max).toBe(200);
  });

  it('kill switch on (or unknown) → disabled card with the reason', async () => {
    paused = true;
    const b = await (await get()).json();
    expect(b.disabled).toBe(true);
    expect(b.error.message).toContain('paused');
    expect(b.links).toBeUndefined();
    paused = null; // worker down: fail closed
    expect((await (await get()).json()).disabled).toBe(true);
  });

  it('touched or ended market → disabled', async () => {
    market.status = 'touched';
    expect((await (await get()).json()).error.message).toContain('already touched');
    market.status = 'live';
    market.endTs = now + 30;
    expect((await (await get()).json()).error.message).toContain('closed');
  });

  it('unknown market → 404 with a message', async () => {
    const res = await GET(
      new Request('https://cushn.app/api/actions/cover/x'),
      ctx('11111111111111111111111111111111'),
    );
    expect(res.status).toBe(404);
    expect((await res.json()).message).toContain('not found');
  });
});

describe('POST /api/actions/cover/[market] (the buy)', () => {
  it('returns the unsigned buy transaction, with the caps and shown price passed on', async () => {
    prepareBuyTx.mockResolvedValueOnce({ ok: true, tx: 'BASE64TX', quote: {}, feeLamports: 1 });
    const res = await post('size=100:3120000&custom=&accept=yes');
    expect(res.status).toBe(200);
    expect(res.headers.get('access-control-allow-origin')).toBe('*');
    const b = await res.json();
    expect(b).toMatchObject({ type: 'transaction', transaction: 'BASE64TX' });
    expect(b.message).toContain('Cover bought: $100 if SOL touches $57.00');
    expect(prepareBuyTx).toHaveBeenCalledWith({
      market: MKT,
      wallet: WALLET,
      tokens: 100,
      shownUsdcInRaw: 3120000,
      maxTokens: 500,
      checkWalletCap: true,
    });
  });

  it('refuses without the risk box, before building anything', async () => {
    const res = await post('size=100:3120000&accept=');
    expect(res.status).toBe(400);
    expect((await res.json()).message).toContain('Tick the box');
    expect(prepareBuyTx).not.toHaveBeenCalled();
  });

  it('refuses a bad wallet and a touched market', async () => {
    expect((await post('size=50&accept=yes', 'nope')).status).toBe(400);
    market.status = 'touched';
    const res = await post('size=50&accept=yes');
    expect(res.status).toBe(409);
    expect(prepareBuyTx).not.toHaveBeenCalled();
  });

  it('passes the shared checks’ refusals on in plain words (kill switch, wallet cap)', async () => {
    prepareBuyTx.mockResolvedValueOnce({
      ok: false,
      status: 423,
      code: 'BUYING_PAUSED',
      message: 'x',
    });
    const paused423 = await post('size=custom&custom=20&accept=yes');
    expect(paused423.status).toBe(423);
    expect((await paused423.json()).message).toContain('paused');
    prepareBuyTx.mockResolvedValueOnce({
      ok: false,
      status: 409,
      code: 'WALLET_CAP',
      message: 'x',
      extra: { left: '150' },
    });
    expect((await (await post('size=250:1&accept=yes')).json()).message).toContain('$150');
  });
});
