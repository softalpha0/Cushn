import { afterEach, beforeEach, describe, expect, it, vi } from 'vitest';

/** POST /api/faucet (Feature 24): forwards to the pm-AMM devnet faucet; devnet only. */
const { POST } = await import('./route');
const W = 'ESg3vE7eU5JDt44jaDbsFhhBjiW3veGKLTqPbhR9hgGD';
let reply: { status: number; body: object } = { status: 200, body: {} };
const calls: { url: string; body: unknown }[] = [];
const post = (body: unknown) =>
  POST(new Request('http://localhost/api/faucet', { method: 'POST', body: JSON.stringify(body) }));

beforeEach(() => {
  calls.length = 0;
  vi.stubGlobal(
    'fetch',
    vi.fn(async (url: string, init?: RequestInit) => {
      calls.push({ url, body: JSON.parse(String(init?.body)) });
      return new Response(JSON.stringify(reply.body), { status: reply.status });
    }),
  );
});
afterEach(() => vi.unstubAllGlobals());

describe('POST /api/faucet', () => {
  it('sends 1,000 test USDC to the wallet through the pm-AMM faucet', async () => {
    reply = { status: 200, body: { ok: true, signature: 'SIG', amount: 1000, sol: 0 } };
    const res = await post({ wallet: W });
    expect(res.status).toBe(200);
    expect(await res.json()).toEqual({ ok: true, signature: 'SIG', amount: 1000 });
    expect(calls).toEqual([
      { url: 'https://pm-amm-devnet.vercel.app/api/faucet', body: { wallet: W } },
    ]);
  });

  it('passes on the one-claim-per-hour limit as 429 FAUCET_COOLDOWN', async () => {
    reply = {
      status: 429,
      body: { error: 'This wallet already used the faucet — try again in 60 min' },
    };
    const res = await post({ wallet: W });
    expect(res.status).toBe(429);
    expect((await res.json()).error.code).toBe('FAUCET_COOLDOWN');
  });

  it('refuses a bad address without calling the faucet; faucet down → 502', async () => {
    expect((await post({ wallet: 'nope' })).status).toBe(400);
    expect(calls).toHaveLength(0);
    vi.spyOn(console, 'error').mockImplementation(() => {});
    reply = { status: 500, body: { error: 'x' } };
    const res = await post({ wallet: W });
    expect(res.status).toBe(502);
    expect((await res.json()).error.code).toBe('FAUCET_UNAVAILABLE');
  });
});
