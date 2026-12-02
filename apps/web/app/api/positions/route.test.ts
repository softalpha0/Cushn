import { describe, expect, it, vi } from 'vitest';

const phoenix = vi.fn();
const jupiter = vi.fn();
vi.mock('perps-adapter', () => ({
  getPhoenixPositions: (...a: unknown[]) => phoenix(...a),
  getJupiterPositions: (...a: unknown[]) => jupiter(...a),
  referencePrices: () => async () => ({}),
}));

const { GET } = await import('./route');
const W = 'ESg3vE7eU5JDt44jaDbsFhhBjiW3veGKLTqPbhR9hgGD';
const req = (wallet: string) => new Request(`http://localhost/api/positions?wallet=${wallet}`);
const pos = {
  id: 'phoenix:1:SOL',
  venue: 'phoenix',
  asset: 'SOL',
  side: 'long',
  size: '10',
  sizeUsd: 1n,
  entryPrice: 2n,
  markPrice: 3n,
  marginUsd: 4n,
  leverage: 10,
  liquidationPrice: 5n,
  liquidationSource: 'venue',
  marginMode: 'isolated',
  coverable: true,
};

describe('GET /api/positions', () => {
  it('rejects a bad wallet with 400', async () => {
    const res = await GET(req('not-a-wallet'));
    expect(res.status).toBe(400);
    expect((await res.json()).error.code).toBe('BAD_WALLET');
  });
  it('returns both venues, with bigint as strings', async () => {
    phoenix.mockResolvedValueOnce([pos]);
    jupiter.mockResolvedValueOnce([]);
    const res = await GET(req(W));
    expect(res.status).toBe(200);
    expect(res.headers.get('cache-control')).toBe('no-store');
    const body = await res.json();
    expect(body.positions[0]).toMatchObject({ sizeUsd: '1', liquidationPrice: '5' });
    expect(body.venues).toEqual([
      { venue: 'phoenix', status: 'ok' },
      { venue: 'jupiter', status: 'ok' },
    ]);
  });
  it('keeps one venue when the other fails, and 502 only when both fail', async () => {
    vi.spyOn(console, 'error').mockImplementation(() => {});
    phoenix.mockResolvedValueOnce([pos]);
    jupiter.mockRejectedValueOnce(new Error('rpc down'));
    const partial = await GET(req(W));
    expect(partial.status).toBe(200);
    expect((await partial.json()).venues[1]).toEqual({ venue: 'jupiter', status: 'error' });
    phoenix.mockRejectedValueOnce(new Error('x'));
    jupiter.mockRejectedValueOnce(new Error('y'));
    expect((await GET(req(W))).status).toBe(502);
  });
});
