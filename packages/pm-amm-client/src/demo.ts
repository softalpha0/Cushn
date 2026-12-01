/**
 * Feature 2 proof script: one full pm-AMM market lifecycle on devnet.
 *   create (+ seed) → quote 100 YES → buy → wait for end → resolve YES → redeem
 * Run: pnpm --filter pm-amm-client demo
 */
import { LAMPORTS_PER_SOL } from '@solana/web3.js';
import { CushnPmAmm } from './client';
import { explorerAddress, explorerTx } from './config';
import { devnetConfig, loadAuthority, nowSecs, pct, sleep, sol, stamp, usd } from './script-utils';

const SEED_USDC = 20; // approved seed per market (TDD §24.1)
const DURATION_SECS = 360; // 6 min: above the safe floor (300 s pm-AMM minimum + 30 s buffer)
const INITIAL_PRICE_BPS = 1000; // 10% YES: in the range of real cover prices
const TOKENS = 100; // a typical cover: 100 YES = $100 if hit
const APP = 'https://pm-amm-devnet.vercel.app';

async function main() {
  const config = devnetConfig();
  const authority = loadAuthority();
  const amm = new CushnPmAmm(config, authority);
  const me = authority.publicKey;
  const link = (sig: string) => explorerTx(sig, config.cluster);

  console.log(`\nCushn pm-AMM proof script · cluster: ${config.cluster}`);
  console.log(`Authority wallet: ${me.toBase58()}`);

  const solStart = await amm.connection.getBalance(me);
  const usdcStart = (await amm.balances(me, me)).usdc; // market arg unused for USDC
  console.log(`Balance: ${sol(solStart)} · ${usd(usdcStart)}`);
  if (solStart < 0.1 * LAMPORTS_PER_SOL)
    throw new Error('Need at least 0.1 devnet SOL (faucet.solana.com)');
  if (usdcStart < 40 * 1_000_000)
    throw new Error('Need at least 40 mUSDC (pm-AMM faucet, HACKATHON.md §5.1)');

  // 1. Create + seed
  console.log(
    `\n[1/6] Creating a ${DURATION_SECS / 60}-minute market seeded with ${SEED_USDC} mUSDC at ${INITIAL_PRICE_BPS / 100}% YES…`,
  );
  const created = await amm.createMarket({
    name: `Cushn demo ${stamp()}`,
    durationSecs: DURATION_SECS,
    initialPriceBps: INITIAL_PRICE_BPS,
    seedUsdc: SEED_USDC,
  });
  const market = created.market;
  console.log(`      market  ${explorerAddress(market.toBase58(), config.cluster)}`);
  console.log(`      app     ${APP}/market/${created.marketId}`);
  console.log(`      tx      ${link(created.signature)}`);
  const solAfterCreate = await amm.connection.getBalance(me);
  console.log(`      SOL spent creating (rent + fee): ${sol(solStart - solAfterCreate)}`);

  // 2. Quote
  console.log(`\n[2/6] Quoting ${TOKENS} YES…`);
  const quote = await amm.quoteBuyYes(market, TOKENS);
  console.log(`      YES price now      ${pct(quote.priceBefore)}`);
  console.log(
    `      You pay            ${usd(quote.usdcInRaw)} (fee inside: ${usd(quote.feeRaw)})`,
  );
  console.log(
    `      You get (expected) ${(quote.expectedYesRaw / 1e6).toFixed(6)} YES · min accepted ${(quote.minYesRaw / 1e6).toFixed(6)}`,
  );
  console.log(
    `      Avg cost per YES   ${pct(quote.usdcInRaw / quote.expectedYesRaw)} vs start price ${pct(quote.priceBefore)}`,
  );

  // 3. Buy
  console.log(`\n[3/6] Buying…`);
  const buySig = await amm.buyYes(quote);
  const afterBuy = await amm.balances(me, market);
  const stateAfterBuy = await amm.state(market);
  console.log(`      tx      ${link(buySig)}`);
  console.log(
    `      YES held: ${(afterBuy.yes / 1e6).toFixed(6)} · YES price after: ${pct(stateAfterBuy.price)}`,
  );
  if (afterBuy.yes < quote.minYesRaw)
    throw new Error('Received fewer YES than the minimum — should be impossible');

  // 4. Wait for end_ts (pm-AMM: no resolution before the end)
  const endTs = (await amm.fetchMarket(market)).endTs.toNumber();
  console.log(`\n[4/6] Waiting for the market to end (${new Date(endTs * 1000).toISOString()})…`);
  while (nowSecs() < endTs + 5) {
    const left = endTs + 5 - nowSecs();
    process.stdout.write(
      `      ${Math.floor(left / 60)}m ${String(left % 60).padStart(2, '0')}s left   \r`,
    );
    await sleep(Math.min(10_000, left * 1000));
  }
  console.log('      Ended.                    ');

  // 5. Resolve YES (retry: the chain clock can trail ours by a few seconds)
  console.log(`\n[5/6] Resolving YES (only the creator can, only after the end)…`);
  let resolveSig = '';
  for (let attempt = 1; ; attempt++) {
    try {
      resolveSig = await amm.resolve(market, 'yes');
      break;
    } catch (e) {
      if (attempt >= 12) throw e;
      console.log(
        `      not accepted yet (attempt ${attempt}): ${(String(e).split('\n')[0] ?? '').slice(0, 120)} — retrying in 10 s`,
      );
      await sleep(10_000);
    }
  }
  const resolved = await amm.fetchMarket(market);
  console.log(`      tx      ${link(resolveSig)}`);
  console.log(
    `      resolved=${resolved.resolved} · winningSide=${resolved.winningSide} (1 = YES)`,
  );
  if (!resolved.resolved || resolved.winningSide !== 1)
    throw new Error('Market did not resolve YES');

  // 6. Redeem
  console.log(`\n[6/6] Redeeming YES for mUSDC…`);
  const before = await amm.balances(me, market);
  const redeemSig = await amm.redeem(market);
  const after = await amm.balances(me, market);
  console.log(`      tx      ${link(redeemSig)}`);
  console.log(`      YES: ${(before.yes / 1e6).toFixed(6)} → ${(after.yes / 1e6).toFixed(6)}`);
  console.log(
    `      mUSDC: ${usd(before.usdc)} → ${usd(after.usdc)} (+${usd(after.usdc - before.usdc)})`,
  );
  if (after.usdc - before.usdc < before.yes)
    throw new Error('Redeem paid less than 1 mUSDC per YES');

  const solEnd = await amm.connection.getBalance(me);
  console.log(`\n✅ Full cycle done: create → quote → buy → resolve → redeem.`);
  console.log(`   SOL spent in total: ${sol(solStart - solEnd)}`);
  console.log(
    `   Note: this wallet is both the market creator and the buyer, so it gets back half of the 2% fee`,
  );
  console.log(
    `   (pm-AMM pays 50% of the fee to the creator). The seed stays in the market as liquidity.\n`,
  );
}

main().catch((e) => {
  console.error(`\n❌ ${e instanceof Error ? e.message : String(e)}`);
  process.exit(1);
});
