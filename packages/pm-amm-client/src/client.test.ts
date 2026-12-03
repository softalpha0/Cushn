import { BN } from '@anchor-lang/core';
import type { MarketAccount } from '@pm-amm/sdk';
import { capitalPhi, phi, phiInv } from '@pm-amm/sdk/math';
import { PublicKey } from '@solana/web3.js';
import { describe, expect, it } from 'vitest';
import {
  BUY_GRACE_SECS,
  parseReclaimLogs,
  quoteBuyYesFromAccount,
  usdcForYes,
  validateCreateMarket,
} from './client';
import { clusterConfig, explorerTx } from './config';
import { quoteSwap } from './helpers';

const NOW = 1_800_000_000;
const MARKET = new PublicKey('11111111111111111111111111111111');

/** Q64.64 fixed-point, as stored on-chain. */
const q64 = (v: number) => new BN((BigInt(Math.round(v * 2 ** 32)) * 2n ** 32n).toString());

/**
 * A fresh market on the pm-AMM curve: x = L(uΦ(u)+φ(u)−u), y = L(uΦ(u)+φ(u)), price = Φ(u).
 * Reserves are raw 6-dp units.
 */
function fakeMarket(
  price: number,
  lZero: number,
  secondsLeft: number,
  extra: Partial<MarketAccount> = {},
): MarketAccount {
  const L = lZero * Math.sqrt(secondsLeft);
  const u = phiInv(price);
  const y = L * (u * capitalPhi(u) + phi(u));
  const x = y - L * u;
  return {
    endTs: new BN(NOW + secondsLeft),
    lastAccrualTs: new BN(NOW),
    lZero: q64(lZero),
    reserveYes: q64(x),
    reserveNo: q64(y),
    resolved: false,
    winningSide: 0,
    ...extra,
  } as unknown as MarketAccount;
}

describe('usdcForYes', () => {
  const m = fakeMarket(0.1, 5_000, 3600);
  for (const tokens of [1, 10, 100]) {
    it(`finds the smallest input that buys ≥ ${tokens} YES`, () => {
      const target = tokens * 1_000_000;
      const usdcIn = usdcForYes(m, target, NOW);
      expect(quoteSwap(m, 'usdcToYes', usdcIn, NOW).out).toBeGreaterThanOrEqual(target);
      expect(quoteSwap(m, 'usdcToYes', usdcIn - 1, NOW).out).toBeLessThan(target);
    });
  }
  it('rejects non-positive or fractional amounts', () => {
    expect(() => usdcForYes(m, 0, NOW)).toThrow();
    expect(() => usdcForYes(m, 1.5, NOW)).toThrow();
  });
});

describe('quoteBuyYesFromAccount', () => {
  const m = fakeMarket(0.1, 5_000, 3600);
  const q = quoteBuyYesFromAccount(MARKET, m, 100, NOW);

  it('reports the starting price', () => {
    expect(q.priceBefore).toBeCloseTo(0.1, 3);
  });
  it('includes the 2% fee on the USDC leg', () => {
    expect(q.feeRaw).toBe(Math.floor(q.usdcInRaw * 0.02));
  });
  it('never accepts fewer tokens than promised (minimum = the full 100 YES)', () => {
    expect(q.minYesRaw).toBe(100_000_000);
    expect(q.expectedYesRaw).toBeGreaterThanOrEqual(100_000_000);
  });
  it('still delivers 100 YES if the buy lands up to 60 s later (liquidity decay, Dec 2 bug)', () => {
    const later = quoteSwap(m, 'usdcToYes', q.usdcInRaw, NOW + BUY_GRACE_SECS);
    expect(later.out).toBeGreaterThanOrEqual(100_000_000);
    // …whereas the old "quote for now" input would fall short by then:
    const old = usdcForYes(m, 100_000_000, NOW);
    expect(quoteSwap(m, 'usdcToYes', old, NOW + BUY_GRACE_SECS).out).toBeLessThan(100_000_000);
  });
  it('costs more than price × tokens (fee + price impact) but less than the payout', () => {
    expect(q.usdcInRaw).toBeGreaterThan(0.1 * 100_000_000);
    expect(q.usdcInRaw).toBeLessThan(100_000_000);
  });
  it('refuses resolved or expired markets', () => {
    expect(() =>
      quoteBuyYesFromAccount(MARKET, fakeMarket(0.1, 5_000, 3600, { resolved: true }), 100, NOW),
    ).toThrow();
    expect(() => quoteBuyYesFromAccount(MARKET, m, 100, NOW + 3601)).toThrow();
  });
});

describe('validateCreateMarket', () => {
  const ok = { name: 'Cushn test', durationSecs: 330, initialPriceBps: 1000, seedUsdc: 20 };
  it('accepts valid input', () => expect(() => validateCreateMarket(ok)).not.toThrow());
  it('enforces the pm-AMM limits', () => {
    // 300 s is the on-chain minimum but fails in practice (transit time); 330 s is our floor.
    expect(() => validateCreateMarket({ ...ok, durationSecs: 300 })).toThrow(/330/);
    expect(() => validateCreateMarket({ ...ok, durationSecs: 329 })).toThrow(/330/);
    expect(() => validateCreateMarket({ ...ok, name: '' })).toThrow();
    expect(() => validateCreateMarket({ ...ok, name: 'x'.repeat(65) })).toThrow();
    expect(() => validateCreateMarket({ ...ok, initialPriceBps: 50 })).toThrow();
    expect(() => validateCreateMarket({ ...ok, seedUsdc: 0 })).toThrow();
  });
});

describe('config', () => {
  it('requires an explicit RPC URL for mainnet', () => {
    expect(() => clusterConfig('mainnet-beta')).toThrow();
    expect(clusterConfig('devnet').rpcUrl).toBe('https://api.devnet.solana.com');
  });
  it('builds explorer links per cluster', () => {
    expect(explorerTx('abc', 'devnet')).toBe('https://explorer.solana.com/tx/abc?cluster=devnet');
    expect(explorerTx('abc', 'mainnet-beta')).toBe('https://explorer.solana.com/tx/abc');
  });
});

describe('marketIdForKey / marketAddress (D-1: one market per key)', () => {
  it('is deterministic, fits in 48 bits and differs per key', async () => {
    const { marketIdForKey, marketAddress } = await import('./client');
    const a = marketIdForKey('SOL|down|143500000|1796220000');
    expect(marketIdForKey('SOL|down|143500000|1796220000')).toBe(a);
    expect(a).toBeLessThan(2n ** 48n);
    expect(marketIdForKey('SOL|down|143000000|1796220000')).not.toBe(a);
    expect(marketAddress(a).toBase58()).toBe(marketAddress(a).toBase58());
  });
});

describe('marketState winner (bug 3: winningSide 0 = unresolved, 1 = YES, 2 = NO)', () => {
  it('reads the on-chain encoding', async () => {
    const { marketState } = await import('./helpers');
    expect(
      marketState(fakeMarket(0.1, 5_000, 3600, { resolved: true, winningSide: 1 }), NOW).winner,
    ).toBe('yes');
    // Value seen on devnet Dec 2 for a market Cushn resolved NO (tx 4jgSJUXJ…).
    expect(
      marketState(fakeMarket(0.1, 5_000, 3600, { resolved: true, winningSide: 2 }), NOW).winner,
    ).toBe('no');
    expect(marketState(fakeMarket(0.1, 5_000, 3600), NOW).winner).toBeNull();
  });
});

describe('parseReclaimLogs', () => {
  it('reads the USDC paid from claim_winnings (log seen on devnet, Dec 3)', () => {
    expect(
      parseReclaimLogs([
        'Program log: Instruction: ClaimLpResiduals',
        'Program log: Claimed: yes=221959661, no=522623426',
        'Program log: Instruction: ClaimWinnings',
        'Program log: Settled: 221959661 USDC paid, 522623426 losing burned, accounts closed',
      ]),
    ).toBe(221_959_661n);
  });
  it('is 0 when nothing was paid', () => {
    expect(parseReclaimLogs(['Program log: Instruction: ClaimWinnings'])).toBe(0n);
  });
});
