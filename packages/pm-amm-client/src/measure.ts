/**
 * Q-3 (TDD §24.2): how much does a 100-YES cover cost on a fresh market, by seed size?
 * Creates one 1-hour market per seed (devnet), quotes 100 YES (no purchase), prints a table.
 * Run: pnpm --filter pm-amm-client measure
 */
import { CushnPmAmm } from './client';
import { explorerAddress } from './config';
import { devnetConfig, loadAuthority, pct, sol, stamp, usd } from './script-utils';

const SEEDS = [20, 25, 50]; // approved $20 + the BR-07 range
const PRICES_BPS = [500, 1000]; // 5% and 10% YES: typical cover prices
const DURATION_SECS = 3600; // "1h" cover
const TOKENS = 100;

async function main() {
  const config = devnetConfig();
  const authority = loadAuthority();
  const amm = new CushnPmAmm(config, authority);
  const me = authority.publicKey;
  console.log(
    `\nQ-3 measurement · ${config.cluster} · ${TOKENS} YES on fresh ${DURATION_SECS / 3600}h markets`,
  );

  const rows: string[] = [];
  for (const priceBps of PRICES_BPS) {
    for (const seed of SEEDS) {
      const solBefore = await amm.connection.getBalance(me);
      const { market } = await amm.createMarket({
        name: `Cushn Q3 seed ${seed} p${priceBps} ${stamp()}`,
        durationSecs: DURATION_SECS,
        initialPriceBps: priceBps,
        seedUsdc: seed,
      });
      const rent = solBefore - (await amm.connection.getBalance(me));
      const q = await amm.quoteBuyYes(market, TOKENS);
      const avg = q.usdcInRaw / q.expectedYesRaw;
      rows.push(
        `| ${priceBps / 100}% | $${seed} | ${usd(q.usdcInRaw)} | ${usd(q.feeRaw)} | ${pct(avg)} | +${((avg / q.priceBefore - 1) * 100).toFixed(1)}% | ${sol(rent)} | ${explorerAddress(market.toBase58(), config.cluster)} |`,
      );
      console.log(`  done: start ${priceBps / 100}% · seed $${seed}`);
    }
  }
  console.log(
    `\n| Start YES price | Seed | Cost of ${TOKENS} YES (incl. fee) | Fee | Avg cost per YES | Above start price | SOL to create | Market |`,
  );
  console.log('|---|---|---|---|---|---|---|---|');
  for (const r of rows) console.log(r);
  console.log('\nThese markets stay open for 1 hour unresolved (devnet test data).\n');
}

main().catch((e) => {
  console.error(`\n❌ ${e instanceof Error ? e.message : String(e)}`);
  process.exit(1);
});
