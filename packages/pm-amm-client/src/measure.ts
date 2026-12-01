/**
 * Q-3 (TDD §24.2): what does a cover cost on a fresh market, by seed size?
 *
 * 1. Creates real 1-hour devnet markets at $20, $25 and $50 seed (5% and 10% YES) and quotes them.
 * 2. Larger seeds are computed from the real $20 market's on-chain state, scaled linearly:
 *    on the pm-AMM curve every reserve and L scale with the deposit at a fixed price.
 *    The real $25 / $50 markets check that assumption ("check" column).
 * No YES is bought. Run: pnpm --filter pm-amm-client measure
 */
import { BN } from '@anchor-lang/core';
import type { MarketAccount } from '@pm-amm/sdk';
import { PublicKey } from '@solana/web3.js';
import { CushnPmAmm, quoteBuyYesFromAccount } from './client';
import { devnetConfig, loadAuthority, pct, sol, stamp, usd } from './script-utils';

const REAL_SEEDS = [20, 25, 50];
const SCALED_SEEDS = [100, 200, 500, 1000];
const PRICES_BPS = [500, 1000]; // 5% and 10% YES: typical cover prices
const TOKENS = [50, 100, 500]; // cover sizes (BR-07 cap is 500 for ≤ 24h)
const DURATION_SECS = 3600; // "1h" cover

/** Scale a fresh market's reserves and L by `num/den` (integer maths on Q64.64 values). */
function scaled(m: MarketAccount, num: number, den: number): MarketAccount {
  const k = (v: BN) => v.mul(new BN(num)).div(new BN(den));
  return { ...m, lZero: k(m.lZero), reserveYes: k(m.reserveYes), reserveNo: k(m.reserveNo) };
}

function costCell(market: PublicKey, m: MarketAccount, tokens: number, now: number): string {
  try {
    const q = quoteBuyYesFromAccount(market, m, tokens, 100, now);
    return `${usd(q.usdcInRaw).replace(' USDC', '')} (avg ${pct(q.usdcInRaw / q.expectedYesRaw)})`;
  } catch {
    return 'not enough liquidity';
  }
}

async function main() {
  const config = devnetConfig();
  const authority = loadAuthority();
  const amm = new CushnPmAmm(config, authority);
  const me = authority.publicKey;
  console.log(`\nQ-3 measurement · ${config.cluster} · fresh ${DURATION_SECS / 3600}h markets`);

  const header = `| Start price | Seed | Source | ${TOKENS.map((t) => `${t} YES`).join(' | ')} | Check vs scaled $20 |`;
  const lines: string[] = [];

  for (const priceBps of PRICES_BPS) {
    let base: { market: PublicKey; m: MarketAccount } | undefined;
    for (const seed of REAL_SEEDS) {
      const solBefore = await amm.connection.getBalance(me);
      const { market } = await amm.createMarket({
        name: `Cushn Q3 seed ${seed} p${priceBps} ${stamp()}`,
        durationSecs: DURATION_SECS,
        initialPriceBps: priceBps,
        seedUsdc: seed,
      });
      const rent = solBefore - (await amm.connection.getBalance(me));
      const m = await amm.fetchMarket(market);
      const now = m.lastAccrualTs.toNumber(); // quote at creation time, so results are comparable
      if (seed === 20) base = { market, m };
      let check = '(base)';
      if (base && seed !== 20) {
        const real = quoteBuyYesFromAccount(market, m, 100, 100, now).usdcInRaw;
        const fromBase = quoteBuyYesFromAccount(
          base.market,
          scaled(base.m, seed, 20),
          100,
          100,
          now,
        ).usdcInRaw;
        check = `100 YES: real ${usd(real)} vs scaled ${usd(fromBase)} (${(((fromBase - real) / real) * 100).toFixed(2)}%)`;
      }
      lines.push(
        `| ${priceBps / 100}% | $${seed} | real market, ${sol(rent)} to create | ${TOKENS.map((t) => costCell(market, m, t, now)).join(' | ')} | ${check} |`,
      );
      console.log(`  real market done: ${priceBps / 100}% · $${seed} · ${market.toBase58()}`);
    }
    if (!base) throw new Error('missing $20 base market');
    const now = base.m.lastAccrualTs.toNumber();
    for (const seed of SCALED_SEEDS) {
      const m = scaled(base.m, seed, 20);
      lines.push(
        `| ${priceBps / 100}% | $${seed} | scaled from real $20 | ${TOKENS.map((t) => costCell(base.market, m, t, now)).join(' | ')} | — |`,
      );
    }
  }

  console.log(`\nCost of N YES including the 2% fee (and average price paid per YES):\n`);
  console.log(header);
  console.log(`|---|---|---|${TOKENS.map(() => '---').join('|')}|---|`);
  for (const l of lines) console.log(l);
  console.log(`\nFor reference, with zero price impact N YES would cost N × start price × 1.02.`);
  console.log('These markets stay open for 1 hour, unresolved (devnet test data).\n');
}

main().catch((e) => {
  console.error(`\n❌ ${e instanceof Error ? e.message : String(e)}`);
  process.exit(1);
});
