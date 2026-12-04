import { describe, expect, it } from 'vitest';
import solMarket from './fixtures/phoenix-sol-market.json';
import { getPhoenixPositions } from './phoenix';
import { usdToBase } from './types';

const $ = (v: string) => usdToBase(v);

/** One Phoenix position as the trader-state API returns it (strings for big numbers). */
function position(symbol: string, lots: number, entry: number) {
  return {
    symbol,
    positionSequenceNumber: '1',
    basePositionLots: String(lots),
    entryPriceTicks: String(Math.round(entry * 100)),
    entryPriceUsd: String(entry),
    // quote lots (6 dp) on the opposite side of the base position: −size × entry
    virtualQuotePositionLots: String(-Math.round((lots / 100) * entry * 1e6)),
    unsettledFundingQuoteLots: '0',
    accumulatedFundingQuoteLots: '0',
    takeProfitTriggers: [],
    stopLossTriggers: [],
    conditionalTakeProfitTriggers: [],
    conditionalStopLossTriggers: [],
  };
}

function subaccount(
  index: number,
  collateralUsd: number,
  positions: ReturnType<typeof position>[],
) {
  return {
    subaccountIndex: index,
    sequence: '0',
    collateral: String(collateralUsd * 1e6),
    spotCollaterals: [],
    orders: [],
    positions,
  };
}

function fakeFetch(state: unknown, mark = 150) {
  const routes: Record<string, unknown> = {
    '/v1/view/exchange/markets': [solMarket, { ...solMarket, symbol: 'BTC', assetId: 1 }],
    '/v1/collateral/assets': { assets: [] },
    '/v1/market/SOL/stats/latest': { mark_price: mark, oracle_price: mark },
    '/v1/market/BTC/stats/latest': { mark_price: 90000, oracle_price: 90000 },
  };
  return async (url: string) => {
    const path = url.replace('https://perp-api.phoenix.trade', '');
    if (path.startsWith('/v1/trader/state/')) {
      return state === 404
        ? { ok: false, status: 404, json: async () => ({}) }
        : { ok: true, status: 200, json: async () => state };
    }
    const body = routes[path];
    return body === undefined
      ? { ok: false, status: 404, json: async () => ({}) }
      : { ok: true, status: 200, json: async () => body };
  };
}

describe('getPhoenixPositions', () => {
  const state = {
    authority: 'TEST',
    snapshot: {
      subaccounts: [
        subaccount(0, 5000, [position('SOL', -500, 140), position('IBM', 100, 200)]), // cross
        subaccount(1, 150, [position('SOL', 1000, 150)]), // isolated: 10 SOL at $150 with $150 → 10x
        subaccount(2, 100, []), // empty isolated subaccount
      ],
    },
  };

  it('maps an isolated long with a venue liquidation price', async () => {
    const out = await getPhoenixPositions('TEST', { fetch: fakeFetch(state) });
    const iso = out.find((p) => p.id === 'phoenix:1:SOL');
    expect(iso).toMatchObject({
      venue: 'phoenix',
      asset: 'SOL',
      side: 'long',
      size: '10',
      marginMode: 'isolated',
      coverable: true,
      leverage: 10,
    });
    expect(iso?.entryPrice).toBe($('150'));
    expect(iso?.sizeUsd).toBe($('1500'));
    expect(iso?.marginUsd).toBe($('150'));
    // Sanity: a 10x long liquidates below entry but above the naive 1/leverage level ($135),
    // because maintenance margin is required on top.
    expect(iso?.liquidationPrice).not.toBeNull();
    expect(iso!.liquidationPrice!).toBeLessThan($('150'));
    expect(iso!.liquidationPrice!).toBeGreaterThan($('135'));
  });

  it('covers a cross account holding a single position (BR-01, Dec 3)', async () => {
    const single = {
      authority: 'TEST',
      snapshot: { subaccounts: [subaccount(0, 150, [position('SOL', 1000, 150)])] },
    };
    const [p] = await getPhoenixPositions('TEST', { fetch: fakeFetch(single) });
    expect(p).toMatchObject({ marginMode: 'cross', coverable: true, liquidationSource: 'venue' });
    // Same numbers as the isolated 10x long above: same position, same cash.
    const iso = (await getPhoenixPositions('TEST', { fetch: fakeFetch(state) })).find(
      (x) => x.id === 'phoenix:1:SOL',
    );
    expect(p!.liquidationPrice).toBe(iso!.liquidationPrice);
  });

  it('marks positions in a multi-position cross account as not coverable (BR-01 → manual cover)', async () => {
    const out = await getPhoenixPositions('TEST', { fetch: fakeFetch(state) });
    expect(out.find((p) => p.id === 'phoenix:0:SOL')).toMatchObject({
      side: 'short',
      marginMode: 'cross',
      coverable: false,
    });
  });

  it('skips unsupported markets and empty subaccounts', async () => {
    const out = await getPhoenixPositions('TEST', { fetch: fakeFetch(state) });
    expect(out.map((p) => p.id).sort()).toEqual(['phoenix:0:SOL', 'phoenix:1:SOL']);
  });

  it('returns no positions for a wallet that never used Phoenix (404)', async () => {
    expect(await getPhoenixPositions('NEW', { fetch: fakeFetch(404) })).toEqual([]);
  });

  it('throws on other API errors so the screen can show E-10', async () => {
    const broken = async () => ({ ok: false, status: 503, json: async () => ({}) });
    await expect(getPhoenixPositions('X', { fetch: broken })).rejects.toThrow(/503/);
  });
});

describe('usdToBase', () => {
  it('converts decimals and numbers to 6-dp base units', () => {
    expect(usdToBase('71.83')).toBe(71_830_000n);
    expect(usdToBase(137.1234567)).toBe(137_123_457n);
    expect(usdToBase('-5')).toBe(-5_000_000n);
    expect(() => usdToBase('abc')).toThrow();
  });
});
