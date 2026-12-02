import { PublicKey } from '@solana/web3.js';
import { createHash } from 'node:crypto';
import { describe, expect, it, vi } from 'vitest';
import {
  JUPITER_PERPS_PROGRAM,
  decodePosition,
  estimateJupiterLiquidation,
  getJupiterPositions,
  positionSlots,
  pythPrices,
} from './jupiter';

const WALLET = new PublicKey('ESg3vE7eU5JDt44jaDbsFhhBjiW3veGKLTqPbhR9hgGD');
const SOL_CUSTODY = new PublicKey('7xS2gz2bTp3fwCC7knJvUWTEU9Tycczu6VhJYKgi1wdz');
const POOL = new PublicKey('5BUwFW4nRbftYTDMbgxykoFWqWHPzahFSNAaaaJtVKsq');

/** Build Position account bytes exactly as the IDL lays them out (216 bytes on mainnet). */
function positionBytes(o: {
  owner: PublicKey;
  side: 1 | 2;
  price: bigint;
  sizeUsd: bigint;
  collateralUsd: bigint;
}) {
  const b = Buffer.alloc(216);
  createHash('sha256').update('account:Position').digest().copy(b, 0, 0, 8);
  o.owner.toBuffer().copy(b, 8);
  POOL.toBuffer().copy(b, 40);
  SOL_CUSTODY.toBuffer().copy(b, 72);
  SOL_CUSTODY.toBuffer().copy(b, 104);
  b[152] = o.side;
  b.writeBigUInt64LE(o.price, 153);
  b.writeBigUInt64LE(o.sizeUsd, 161);
  b.writeBigUInt64LE(o.collateralUsd, 169);
  return b;
}

const long10x = {
  owner: WALLET,
  side: 1 as const,
  price: 150_000_000n,
  sizeUsd: 1_500_000_000n,
  collateralUsd: 150_000_000n,
};

function fakeConnection(data: Map<string, Buffer>) {
  return {
    getMultipleAccountsInfo: vi.fn(async (keys: PublicKey[]) =>
      keys.map((k) => {
        const d = data.get(k.toBase58());
        return d
          ? { data: d, owner: JUPITER_PERPS_PROGRAM, executable: false, lamports: 1, rentEpoch: 0 }
          : null;
      }),
    ),
  };
}

describe('positionSlots', () => {
  it('derives the 9 fixed slots: 3 longs + 6 shorts (USDC/USDT)', () => {
    const slots = positionSlots(WALLET);
    expect(slots).toHaveLength(9);
    expect(slots.filter((s) => s.side === 'long').map((s) => s.asset)).toEqual([
      'SOL',
      'ETH',
      'BTC',
    ]);
    expect(new Set(slots.map((s) => s.address.toBase58())).size).toBe(9);
  });
});

describe('decodePosition + estimate', () => {
  it('reads the fields at the IDL offsets', () => {
    expect(decodePosition(positionBytes(long10x))).toMatchObject({
      side: 'long',
      price: 150_000_000n,
      sizeUsd: 1_500_000_000n,
    });
  });
  it('estimates liquidation: 10x long at $150 → $135, 10x short → $165', () => {
    expect(estimateJupiterLiquidation(decodePosition(positionBytes(long10x))!)).toBe(135_000_000n);
    expect(
      estimateJupiterLiquidation(decodePosition(positionBytes({ ...long10x, side: 2 }))!),
    ).toBe(165_000_000n);
  });
  it('gives no liquidation price at 1x or below', () => {
    expect(
      estimateJupiterLiquidation(
        decodePosition(positionBytes({ ...long10x, collateralUsd: 1_500_000_000n }))!,
      ),
    ).toBeNull();
  });
});

describe('getJupiterPositions', () => {
  const solLong = positionSlots(WALLET).find((s) => s.asset === 'SOL' && s.side === 'long')!;

  it('returns open positions with an estimated liquidation price and Pyth mark', async () => {
    const conn = fakeConnection(new Map([[solLong.address.toBase58(), positionBytes(long10x)]]));
    const out = await getJupiterPositions(WALLET.toBase58(), {
      connection: conn,
      prices: async () => ({ SOL: 148_000_000n }),
    });
    expect(conn.getMultipleAccountsInfo).toHaveBeenCalledTimes(1);
    expect(out).toHaveLength(1);
    expect(out[0]).toMatchObject({
      venue: 'jupiter',
      asset: 'SOL',
      side: 'long',
      size: '10',
      leverage: 10,
      liquidationPrice: 135_000_000n,
      liquidationSource: 'estimate',
      markPrice: 148_000_000n,
      coverable: true,
    });
  });

  it('skips closed positions (sizeUsd = 0) and positions owned by someone else', async () => {
    const other = new PublicKey('2BXW5XN7mKha1un8FipnYHGwb1cAXygg94FWjrBJwq8r');
    const conn = fakeConnection(
      new Map([[solLong.address.toBase58(), positionBytes({ ...long10x, sizeUsd: 0n })]]),
    );
    expect(
      await getJupiterPositions(WALLET.toBase58(), { connection: conn, prices: async () => ({}) }),
    ).toEqual([]);
    const conn2 = fakeConnection(
      new Map([[solLong.address.toBase58(), positionBytes({ ...long10x, owner: other })]]),
    );
    expect(
      await getJupiterPositions(WALLET.toBase58(), { connection: conn2, prices: async () => ({}) }),
    ).toEqual([]);
  });

  it('rejects an invalid wallet address', async () => {
    await expect(
      getJupiterPositions('not-a-wallet', { connection: fakeConnection(new Map()) }),
    ).rejects.toThrow();
  });
});

describe('pythPrices', () => {
  it('converts Hermes prices to 6-dp base units', async () => {
    const realFetch = globalThis.fetch;
    globalThis.fetch = vi.fn(async () => ({
      ok: true,
      json: async () => ({
        parsed: [
          {
            id: 'ef0d8b6fda2ceba41da15d4095d1da392a0d2f8ed0c6c7bc0f4cfac8c280b56d',
            price: { price: '7222500000', expo: -8 },
          },
        ],
      }),
    })) as never;
    try {
      expect(await pythPrices(['SOL'], 'test-key')).toEqual({ SOL: 72_225_000n });
      expect(
        (
          globalThis.fetch as unknown as {
            mock: { calls: [string, { headers: Record<string, string> }][] };
          }
        ).mock.calls[0]?.[1].headers.Authorization,
      ).toBe('Bearer test-key');
    } finally {
      globalThis.fetch = realFetch;
    }
  });
});
