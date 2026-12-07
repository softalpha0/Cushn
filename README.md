# cushn

[![CI](https://github.com/softalpha0/Cushn/actions/workflows/ci.yml/badge.svg)](https://github.com/softalpha0/Cushn/actions/workflows/ci.yml)

**Pay a few dollars so a wick to your liquidation price gives you your margin back in USDC.** Liquidation cover for Solana perps, built on pm-AMM touch markets.

**Demo video:** _link added at submission_ · **Live app (devnet):** https://cushn-web-6euh.vercel.app · **Public stats:** https://cushn-web-6euh.vercel.app/stats · **Worker API:** https://cushn-worker.onrender.com/health

> Built for the Solana Foundation *Perps and Prediction Markets* hackathon (Dec 1–8, 2026). Everything runs on **devnet with test money**. The tools for a mainnet launch with small caps are built (Feature 19), but Cushn stays on devnet for now.

**In five answers**

| | |
|---|---|
| What problem? | A leveraged trader can lose all their margin to one short wick, even if price recovers a minute later. |
| Who has it? | Anyone holding a leveraged long or short on Phoenix or Jupiter Perps. |
| Does it work? | Yes, on devnet: 21 covers bought by real wallets, markets settled on-chain, $705.89 paid out to winners (live numbers below). |
| Why better? | You keep the position and cap the loss. No stop-loss to get wicked out of, no custody: you sign every transaction. |
| Would someone use it? | It reads your open positions and prices cover in one screen; buying takes one signature, from the app or from a shared link (Blink). |

---

## Contents

- [Problem](#problem)
- [What it does](#what-it-does)
- [Try it](#try-it)
- [How it works](#how-it-works)
- [Where the money comes from](#where-the-money-comes-from)
- [How it scales: liquidity and crash risk](#how-it-scales-liquidity-and-crash-risk)
- [Diagrams](#diagrams)
- [Guarantees](#guarantees)
- [Verified on-chain evidence](#verified-on-chain-evidence)
- [Main features](#main-features)
- [Tech stack](#tech-stack)
- [Run it yourself](#run-it-yourself)
- [Testing](#testing)
- [Project layout](#project-layout)
- [Known limitations](#known-limitations)
- [Build log](#build-log)
- [Credits and disclosures](#credits-and-disclosures)

---

## Problem

A 10x long loses 100% of its margin on a 10% dip. Perp traders on Solana get wiped out by short, sharp moves, even when they were right about direction. Today their only options are lower leverage, a wider stop, or watching the screen all day. None of these let you keep the position *and* cap the loss.

## What it does

The trader buys YES on a [pm-AMM](https://predict-pm-amm.dev) market that asks "does SOL touch $X before time T?", where X sits at or just inside their liquidation price. If price touches, each YES token pays 1 USDC after the market ends.

**Worked example**

1. 10x long SOL at $150 with $100 margin → liquidation ≈ $150 × (1 − 1/10) = **$135**
2. Buy 100 YES at $0.08 = $8.00, plus the 2% pm-AMM fee ($0.16) → **$8.16**
3. If SOL touches the strike and the trader is liquidated, they redeem 100 YES for **$100**
4. Net loss: **$8.16 instead of $100**

If price never touches, the cover expires and pays nothing. That is the cost of the cover, and the app says so before every first buy.

## Try it

You need a Solana wallet (Phantom, Solflare or Backpack) set to **devnet**. On a phone, open the link inside the wallet's own browser.

1. Open https://cushn-web-6euh.vercel.app and tap **Connect wallet**.
2. Go to **Positions**. If the wallet has no test money, tap **Get 1,000 test USDC** (pm-AMM test USDC) and **Get devnet SOL for fees** (faucet.solana.com, pick Devnet).
3. No perp position on devnet? Tap **Cover manually**: pick SOL, long or short, a liquidation price near the current price and a margin.
4. In the cover builder, pick a length (5 minutes is quickest), check the strike and the live quote, then **Review cover**.
5. Tick the risk box once, then sign in your wallet. You land on "You're covered".
6. **My covers** shows the cover counting down. If price touches the strike, it turns *Touched*; after the end time it settles and **Redeem $X** sends USDC to your wallet.
7. Every settled market has a public proof page, and **Stats** shows the live totals.

Optional: on a live cover tap **Share as Blink** to get a link anyone can buy the same cover from, and **More → Get Telegram alerts** for touch and settle messages.

## How it works

1. **Read.** Cushn reads your open perp positions (Phoenix isolated positions and Jupiter Perps) from mainnet, or you enter one by hand.
2. **Suggest.** It suggests a strike on a fixed grid at or just inside your liquidation price, a length (5 minutes to 30 days, fixed UTC end times) and a size (50–100% of your margin), with a live pm-AMM quote that refreshes every 5 s.
3. **Open the market if needed.** Markets are created the first time any trader needs one and then shared by everyone (TDD decision D-1). Cushn's keeper creates and seeds it.
4. **Buy.** Cushn's server builds an unsigned transaction; your wallet signs it. Money goes from your wallet to the pm-AMM. Cushn never holds funds.
5. **Watch.** The resolver reads Pyth prices. If price touches the strike before the end, the market is marked touched.
6. **Settle.** After the end time the resolver settles the market on-chain, YES or NO, and publishes a proof page with the price data and the transaction.
7. **Redeem.** Winners redeem 1 USDC per YES token. Cushn then reclaims the leftover seed liquidity from the ended market.

## Where the money comes from

The short version: **Cushn takes the other side of every cover**, the way an option seller does. Nobody else sponsors the payouts.

- **You still get liquidated on your exchange.** Cushn doesn't touch your position. Your cover is a separate pm-AMM market on Solana.
- **The pool.** When Cushn opens a market, its keeper puts in $500. What traders pay for cover goes into the same pool. The pool is held by the pm-AMM program on-chain, not by Cushn.
- **Price touches the strike:** after the end time, the pool pays $1 per cover (YES token). Cushn takes back what's left.
- **Price doesn't touch:** covers pay nothing. Cushn takes back the whole pool, including what traders paid.
- **Fee:** 2% on each buy. Half goes to Cushn as the market's creator.

### Example: $100 back for $8

A trader has $100 margin and wants $100 back if price hits. In pm-AMM terms that is 100 YES tokens at $0.08: $8.00, plus a $0.16 fee. The app never shows tokens; it shows “You pay $8.16 now. If SOL falls to $66 before …, you get $100.”

| | Price touches | Price doesn't touch |
|---|---|---|
| Cushn puts in | $500.00 | $500.00 |
| Trader pays in | $8.00 | $8.00 |
| Pool pays the trader | $100.00 | $0.00 |
| Back to Cushn | $408.00 (about $92 less than it put in) | $508.00 |
| For the trader | Liquidated, but gets $100 back: out $8.16, not $100 | Keeps the position; the cover cost $8.16 |
| For Cushn | Down $92.00 | Up $8.00, plus $0.08 of the fee |

### So who pays a win?

Cushn, through the pool it funds. The price of a cover follows the chance of a touch: a strike close to the current price costs more, a far one costs less. Paying $8 for $100 means about an 8% chance of a touch:

1. In 100 markets like this, about 92 don't touch: Cushn keeps 92 × $8 = $736.
2. About 8 touch: Cushn pays 8 × $92 = $736.
3. So it roughly breaks even and earns its share of the 2% fee.

If touches happen more often than the price says (for example, traders buying just before a crash), Cushn loses money. That is the real risk of this model, the same one an option seller carries, and the reason amounts are capped and a touched market is closed to new cover (bug 11).

### The real devnet numbers (Dec 7, 2026, test money)

From the live worker's `/stats` and the app's Stats page:

| | Amount |
|---|---|
| Cushn seeded | $11,500.00 into 23 markets |
| Traders paid | $176.74 in 21 covers (+ $3.53 fees) |
| Paid out to traders | $705.89 |
| Back to Cushn | $10,369.44 from 22 settled markets |
| Still open | 1 market, could still pay out $150.00 |

For the 22 settled markets, Cushn put in $11,000.00 and got back $10,369.44, so on devnet it is down about $631. That is because several test markets were touched on purpose with the devnet-only `dev-touch` tool (see the honest note under [Verified on-chain evidence](#verified-on-chain-evidence)).

### What this does not do

- It pays on the **Pyth price touching your strike**, not on your exchange's own liquidation. The two can differ (basis gap); the quote shows it.
- It doesn't follow partial liquidations.
- The payout is redeemable **after the end time**, not at the moment of the touch.

## How it scales: liquidity and crash risk

A reader asked the right question: if 500 traders each buy $500 of cover, that is $250,000 Cushn could owe. Where does that money come from?

**What it really takes.** Cushn only pays covers that get hit, so it doesn't need $250,000 in cash. It needs enough to survive the worst crash it chooses to be ready for. Step by step, with 500 traders at $500 cover each, paying $100 each:

1. Cushn takes in 500 × $100 = $50,000.
2. Normal week, 10% hit: 50 × $500 = $25,000 paid out, so Cushn is up $25,000.
3. Crash, 60% of the long covers hit at once: 300 × $500 = $150,000 paid out, so Cushn is down $100,000.

So the real risk is many covers on the same asset and direction hitting together. Three things deal with it:

| Piece | What it does | Status |
|---|---|---|
| **Exposure limits** | Caps open cover (what Cushn pays if every open cover hits) per asset and direction, because a crash hits those together, and in total. Bigger buys are refused or reduced; the app says why. Live on [/stats](https://cushn-web-6euh.vercel.app/stats) under "Cushn's limits". | **Built** (Feature 26). Devnet: $2,000 per asset and direction, $5,000 total; changed with `pnpm --filter worker admin limits cap-open-side=… cap-open-total=…` |
| **Outside depositors** | Anyone can add USDC to a Cushn market's pool at [/back](https://cushn-web-6euh.vercel.app/back) and collect their share after it settles. pm-AMM keeps a separate LP position per wallet, so Cushn never holds depositors' money. Depositors earn what traders pay when price doesn't touch, and take the loss when it does. Deposits make a market's pool deeper, so bigger covers cost less. | **Built** (Feature 27), $1–$1,000 per deposit on devnet. Next step: let deposits raise the exposure limits |
| **Hedging** | When Cushn has sold a lot of "SOL falls to $66" cover, a SOL short on a perp exchange makes money in the same crash that makes the covers pay. Cushn computes the short size per asset from its open cover and the live price. Live on [/stats](https://cushn-web-6euh.vercel.app/stats) under "How Cushn would hedge". | **Plan built** (Feature 28). Devnet shows the plan only: placing real perp orders needs mainnet and real money |

Today most pool money is Cushn's seed and the limits are small on purpose.

**How the hedge works.** The pool holds USDC, and you can't hedge a stablecoin. You don't need to: what Cushn owes depends on the asset's price, so the hedge is on the asset. With SOL at $72 and $100 owed if it falls to $66:

1. Distance to the strike: 72 − 66 = $6, which is 6 ÷ 72 = 8.33%.
2. Short size that earns $100 on that move: 100 ÷ 0.0833 = $1,200, or 1,200 ÷ 72 = 16.67 SOL.
3. If SOL touches $66, the short is up 16.67 × $6 = $100. The worker already watches the price, so it would close the short at the touch and the gain covers the payout.
4. The catch: if SOL rises 5% instead, the short loses 1,200 × 5% = $60, more than the cover earned. So Cushn hedges only the net: "rises to" cover needs a long, and it cancels against the "falls to" shorts. Exposure limits keep that net small.

The code is `hedgePlan()` in `packages/core/src/hedge.ts` (distances under 1% count as 1%, and markets already touched are left out because that money is already owed).

**What backers can expect.** If a cover costs $8 for a $100 payout, the price says there's about an 8% chance of a touch. Over 100 such covers, about 92 don't touch (+92 × $8 = $736) and about 8 do (−8 × $92 = $736). At fair prices that nets to about zero. So backers earn from the fee, from traders paying a little extra for cover, and from the hedge trimming crash weeks. They don't earn 8% a week. `/back` says plainly that backers lose when price touches.

## Diagrams

**Architecture**

```mermaid
flowchart LR
  T[Trader's wallet] -->|signs| W[Web app<br/>Next.js on Vercel]
  W -->|positions| V[Phoenix / Jupiter<br/>mainnet]
  W -->|quotes, unsigned buy tx| A[(pm-AMM program<br/>devnet)]
  W -->|markets, covers, stats| K[Worker<br/>Fastify on Render]
  K -->|create, seed, resolve, reclaim| A
  K -->|prices| P[Pyth on-chain<br/>price accounts]
  K --> D[(Postgres<br/>Neon)]
  K -->|alerts| G[Telegram bot]
  X[Blink link /blink/:market] -->|Solana Action| W
```

**Buying cover**

```mermaid
sequenceDiagram
  participant U as Trader
  participant W as Web app
  participant K as Worker (keeper)
  participant A as pm-AMM
  U->>W: Cover this position
  W->>K: Market for (asset, side, strike, end)?
  alt no market yet
    K->>A: create + seed market
  end
  W->>A: live quote
  U->>W: Review, tick risk box
  W->>U: unsigned buy transaction
  U->>A: sign and send (USDC → YES)
  A-->>W: confirmed
  W->>U: You're covered
```

**A cover's life**

```mermaid
stateDiagram-v2
  [*] --> Live: bought
  Live --> Touched: Pyth price reaches strike
  Live --> Expired: end time, no touch (resolves NO)
  Touched --> Won: end time (resolves YES)
  Won --> Redeemed: Redeem, 1 USDC per YES
  Expired --> [*]
  Redeemed --> [*]
```

## Guarantees

What Cushn does and doesn't promise. Rule numbers point to `PRODUCT.md` Part C.

| Promise | How it holds |
|---|---|
| Cushn never holds your money | Every buy, redeem, deposit and claim is a transaction your wallet signs; money moves between your wallet and the pm-AMM program. Depositors' money sits in their own pm-AMM LP position. |
| A win pays exactly $1 per YES token | pm-AMM redeems YES 1:1 in USDC when a market resolves YES (BR-02). |
| You never get less cover than shown | The buy is sized so the YES you receive covers at least the payout on the quote (bug 1 fix); the price can't move more than your slippage (1% by default, BR-13). |
| Results follow a fixed public rule | Touched means a Pyth price at or past the strike with tight confidence and a fresh timestamp (BR-10). Each result has a proof page with the price and the resolve transaction. |
| Settlement only after the end time | pm-AMM can't resolve earlier (BR-11); Cushn's resolver settles within minutes of the end. |
| No new cover on a decided market | The app and the Blink refuse markets that are touched, settled or have under 60 s left (BR-14). |
| Existing covers keep working if Cushn pauses | The kill switch stops new cover only; viewing and redeeming still work (BR-16). |
| Amounts are capped | 500 tokens per buy (200 for 7d/30d), 1,000 per wallet per market (BR-07). |
| One crash can't take more than the limits | Open cover is capped per asset and direction ($2,000 on devnet) and in total ($5,000); bigger buys are refused, and if the limits can't be checked, every buy is (BR-07b, Feature 26). |

Cushn does **not** promise that the venue liquidates you at the strike (see *basis gap* below) or that cover pays if price stops short of the strike.

## Verified on-chain evidence

All on **Solana devnet**, program `GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y` (pm-AMM). Click any link to check it on Solana Explorer.

**Live totals** from `GET https://cushn-worker.onrender.com/stats` (Dec 7, 2026; Cushn's own wallets excluded):

| Traders | Covers | Volume | Fees (2%) | Paid out to winners |
|---|---|---|---|---|
| 2 | 21 | $176.74 | $3.53 | $705.89 |

| Cushn's money | Amount |
|---|---|
| Seeded into markets | $11,500.00 across 23 markets |
| Could still pay out (open markets) | $150.00 in 1 market |
| Back to Cushn after settlement | $10,369.44 from 22 markets |

**One full cycle: bought, touched, settled YES, redeemed** (market [`HqLqtrRS…`](https://explorer.solana.com/address/HqLqtrRS5iHkvLxTyLCkFTwVv4dqBMWkmhUiSCJA8oBG?cluster=devnet), SOL down to $66, 5 minutes)

| Step | Transaction |
|---|---|
| Keeper creates and seeds the market | [`4Vn1v9va…`](https://explorer.solana.com/tx/4Vn1v9vaRqAKgVWigBvd4MuWA3aQkUVrhRUkjpLbL2fftbVJYwbWwXjbo7eYYR89hx8eqQVvkksNvTfJH1hVvdug?cluster=devnet) |
| Trader buys cover (Swap) | [`xk2czMq3…`](https://explorer.solana.com/tx/xk2czMq3h3qEFFTWmk2TECv6PdeD25g9xkRp17JRAh5ZiMb4wrPhGKDG9K4A6QwZyMG6tqpGvMLJpBqrqNmK3oa?cluster=devnet) |
| Resolver settles YES (ResolveMarket) | [`2Agn7Dc5…`](https://explorer.solana.com/tx/2Agn7Dc5dMsub1GNPQmiUPGNNcv3sSGVNeESXxfoUhAnQyw1g5LBmrqhm4rqQMxJwA4qkwBmVqbUs52EkPVjqLtq?cluster=devnet) |
| Trader redeems $102.44 (ClaimWinnings) | [`TM53Hksf…`](https://explorer.solana.com/tx/TM53Hksf2UxQvSZeDdQyL3dv3Z9rt9fK4PzFYhPos3oZ8jQCdNDZUSjkKJawzUa3ngxJmj3xU5sDFCarz2hFn8M?cluster=devnet) |
| Keeper reclaims leftover liquidity (ClaimLpResiduals) | [`UuBhxbEC…`](https://explorer.solana.com/tx/UuBhxbECmFjU5pxvAe4RbX8SPpkv6XQUrksygWm6nHFQHeo9yTgvPAPQ8AkNrX6LaVid5sQwRxNEcK9MU2DNP3T?cluster=devnet) |

Honest note: SOL did not really fall to $66 during that test. On devnet the touch was set with Cushn's devnet-only `dev-touch` tool, and its [proof page](https://cushn-web-6euh.vercel.app/proof/HqLqtrRS5iHkvLxTyLCkFTwVv4dqBMWkmhUiSCJA8oBG) says so (feed `manual-devnet-test`). The tool refuses to run on mainnet. Settlement, redeem and reclaim were real program calls.

**A cycle settled from real Pyth prices: bought from an iPhone in Phantom, expired NO** (market [`5kqxu77m…`](https://explorer.solana.com/address/5kqxu77mxs1x4zC4AAnN7Vs6cG5SyGMCCkj8tvZK7VSv?cluster=devnet), SOL up to $68)

| Step | Transaction |
|---|---|
| Create and seed | [`2yvJXEM1…`](https://explorer.solana.com/tx/2yvJXEM1g6hqPMvBWNDAiaN6YqzX8a4qT7GBree5WXz4Cae6iZkq8WKiNUQa3ZHMGZGfaxEYJgKcrPWvxMoGAfYJ?cluster=devnet) |
| Buy (Phantom in-app browser) | [`5g7dv454…`](https://explorer.solana.com/tx/5g7dv454YXiKSnU8y7bytfgiinoSAQTNRDpNxD4bFHAX6DengTJUVvVpRSRfvT5KXC3voWk3inVFqx9p55txZdMd?cluster=devnet) |
| Settle NO from Pyth on-chain prices | [`2Tu5PUjZ…`](https://explorer.solana.com/tx/2Tu5PUjZLJ8TXmEHkSfnYxTdks7Ny1AtLgeVzuGs7UQYR3AExychyu7kEjMYBNxmQ4fimHYPvFRhLMPCV15mKoa7?cluster=devnet) |
| Reclaim | [`2qo1MDFs…`](https://explorer.solana.com/tx/2qo1MDFsCQ6m19DJNXAABi7LJtUubXy8vBN1U4yHvuV5RCCuMKC21G3v6vNNGVdPsD5cx2Ped7cy5iTxPc8wG11p?cluster=devnet) |

**Other buys from real wallets**

| What | Transaction |
|---|---|
| Solflare in-app browser, $100 cover for $1.95 | [`4pVEaxnY…`](https://explorer.solana.com/tx/4pVEaxnYwnYqayn9e4Z35b6GaeLnsgmyP2RmgZXW2L3vnB9TbSWrTSxLhw4Fv8EP17JDTtp4TMwdfmGoxRgrVy4c?cluster=devnet) |
| Blink link, "Other amount" $75 | [`4tgB5Pk1…`](https://explorer.solana.com/tx/4tgB5Pk1sV7NUatnFfrePnKeCY9dARxYbkEb1UtMnTYd76DmZgstd7Dn5cdGavvUjN4gttpApDwv1av8DPopoc8b?cluster=devnet) |
| Blink link, $100 | [`52BpfnYF…`](https://explorer.solana.com/tx/52BpfnYFgvfUZCpi5gj5YAqtvRjkxuGKSBvTBTd8zYymji2bp2a8G2WJ4vKw1LwCamNYvFjjLuDNpQN2ehzXMxvc?cluster=devnet) |

`pnpm --filter worker evidence` rebuilds these numbers from the database.

## Main features

| Feature | Status |
|---|---|
| Read positions from Phoenix and Jupiter Perps | Done (Feature 6) |
| Cover builder with live quote, strike grid, cover length and size | Done (Feature 9) |
| Buy cover on the pm-AMM (user-signed) | Done (Feature 10, devnet) |
| Market keeper (get-or-create markets, seed, reclaim after settlement) | Done (Features 8 and 19, devnet) |
| My covers + cover detail (indexed from the chain) | Done (Feature 11, devnet) |
| Resolver using Pyth + public proof pages | Done (Feature 12, devnet) |
| Redeem payouts | Done (Feature 13, devnet) |
| Public stats (real traders only, Cushn's own wallets excluded) | Done (Feature 14) |
| Kill switch (pause new cover; redeem keeps working) | Done (Feature 15) |
| Manual cover for positions Cushn can't read | Done (Feature 16) |
| Installable app, offline banner, "Open in Solflare" / "Open in Phantom", works in Solflare and Phantom in-app browsers | Done (Feature 18) |
| Alerts on Telegram (@cushn_bot): touched, settled, ending soon | Done (Feature 20, devnet) |
| Blink: buy cover from a shared link (Solana Action + Cushn's own `/blink` page) | Done (Feature 22, devnet) |
| Get test money on devnet: one-tap pm-AMM test USDC, devnet SOL faucet link | Done (Feature 24) |
| Reserves panel on Stats: seeded, could still pay out, back to Cushn | Done (Feature 23) |
| Live view: payout multiple on quotes and Blink, live price on covers, open markets on Stats | Done (Feature 25) |
| Mainnet launch with caps | Tools built (preflight, limits, evidence, reclaim); staying on devnet for now (Feature 19) |

Full feature order and status: [`BUILD.md` Part A](BUILD.md#part-a--build-plan).

## Tech stack

| Layer | Choice |
|---|---|
| Monorepo | pnpm workspaces + Turborepo |
| Web app | Next.js 16 (App Router), React 19, Tailwind 4, TanStack Query, Solana wallet adapter, PWA |
| Worker | Node.js 22.12+ / TypeScript, Fastify (keeper, resolver, indexer, alerts, API) |
| Database | Postgres (Neon) + Drizzle ORM |
| On-chain | pm-AMM by PREDICT (`GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y`), no custom Solana program |
| Venues | Phoenix (`@ellipsis-labs/rise`), Jupiter Perps |
| Prices | Pyth on-chain price accounts on Solana |
| Sharing | Solana Actions (Blink) |
| RPC | Helius (markets, indexer, keeper), OrbitFlare (Pyth prices, positions) |
| Tests | Vitest, PGlite, Playwright |
| Hosting | Vercel (web), Render (worker), Neon (Postgres) |

Details and reasoning: [`TDD.md`](TDD.md).

## Run it yourself

Requirements: Git, Node.js 22.12+, pnpm 10. The Solana CLI is only needed to make keypairs. On Windows, if the Solana one-click installer fails, use the prebuilt binaries from the [Agave releases](https://github.com/anza-xyz/agave/releases) and add their `bin` folder to your PATH.

Download the code (PowerShell):

```powershell
git clone https://github.com/softalpha0/Cushn.git
```

```powershell
cd Cushn
```

Install every app and package:

```powershell
pnpm install
```

Make your own settings file from the example. `.env` is git-ignored and must never be committed. Variables starting with `NEXT_PUBLIC_` reach the browser, so they must never contain an API key. Each variable is explained in `.env.example` and `TDD.md` §19.2.

```powershell
Copy-Item .env.example .env
```

| What | Command | Then open |
|---|---|---|
| Web app (laptop only) | `pnpm --filter web dev` | http://localhost:3000 |
| Web app (reachable from your phone on the same Wi-Fi) | `pnpm --filter web dev:lan` | `http://<your-laptop-IP>:3000` (find the IP with `ipconfig` → IPv4 Address) |
| Worker (needs `DATABASE_URL`) | `pnpm --filter worker dev` | http://localhost:4000/health |
| Production build | `pnpm build` | — |

To let the worker open devnet markets (the keeper), set `AUTHORITY_KEYPAIR=../../keys/devnet-authority.json` in `apps/worker/.env` and fund that wallet with devnet SOL and pm-AMM test USDC.

**Admin commands** (from your PC, with `apps/worker/.env`):

| What | Command |
|---|---|
| Kill switch | `pnpm --filter worker admin pause` / `resume` / `status` |
| Limits (seed, markets per day, caps) | `pnpm --filter worker admin limits` |
| Readiness check before launch | `pnpm --filter worker preflight` |
| Evidence numbers | `pnpm --filter worker evidence` |

**pm-AMM proof scripts** (devnet only, refuse to run on any other cluster):

| What | Command |
|---|---|
| Full market cycle: create → quote → buy 100 YES → wait ~6 min → resolve → redeem | `pnpm --filter pm-amm-client demo` |
| Cover cost by seed size (open question Q-3) | `pnpm --filter pm-amm-client measure` |

## Testing

| Check | Command |
|---|---|
| Unit + page tests (Vitest) | `pnpm test` |
| Lint (ESLint, Next.js rules) | `pnpm lint` |
| Type check (TypeScript strict) | `pnpm typecheck` |
| Formatting (Prettier) | `pnpm format:check` (fix with `pnpm format`) |

CI runs all of these plus `pnpm build` on every push ([workflow](.github/workflows/ci.yml)). The web app has 178 tests and the worker 94 (run against PGlite, an in-memory Postgres); `packages/core` has the maths tests (strike grid, expiry schedule, sizing, fees, basis gap, and the worked example). A test also fails the build if any screen uses words Cushn must not use, such as "insurance" or "guarantee".

## Project layout

```
cushn/
├── apps/
│   ├── web/            # Next.js PWA, /api routes (buy tx, positions, faucet, Solana Actions)
│   └── worker/         # keeper, resolver, indexer, alerts, reclaim, API, admin commands
├── packages/
│   ├── core/           # pure maths: liq price, strike grid, expiry schedule, sizing, fees
│   ├── pm-amm-client/  # @pm-amm/sdk wrapper + devnet proof scripts
│   ├── perps-adapter/  # Phoenix + Jupiter position readers
│   ├── db/             # Drizzle schema + migrations
│   └── config/         # shared tsconfig / eslint / prettier
├── .github/workflows/ci.yml
├── HACKATHON.md        # rules, judging, setup, Git rules
├── PRODUCT.md          # requirements, UX flows, business rules
├── DESIGN.md           # brand, design system, screens, copy, accessibility
├── TDD.md              # technical design
├── BUILD.md            # build plan, dev protocol, debugging, feature guide
├── CLAUDE.md           # instructions for Claude Code sessions
├── .env.example
└── README.md
```

## Known limitations

The app shows these to users too:

- **Devnet only for now.** All markets and money above are test money. The mainnet tools are built, but mainnet is not switched on.
- **Payout waits until the end time.** pm-AMM markets can only resolve after they end, even if price touched earlier.
- **Basis gap.** The strike may not equal the venue's exact liquidation price, and venues liquidate on their own mark price, not Pyth. The gap is shown on every quote, with a warning above 3%.
- **Cushn resolves markets.** The pm-AMM makes the market creator the resolver. Cushn follows a fixed Pyth rule and publishes a proof for every result.
- **A touched market can still be traded on-chain.** Cushn's app, its buy endpoint and the Blink all refuse it (bug 11), but the pm-AMM program itself accepts swaps from anyone until the market resolves.
- **Phoenix liquidation match.** Liquidation prices for Phoenix cross accounts matched Phoenix's own within 0.31%; an exact check on an isolated position is still open.
- **The pm-AMM is not audited** and has a single upgrade key. Amounts are capped.

## Build log

| Date | What happened |
|---|---|
| Nov 17 – Dec 1, 2026 | Planning docs written **before the hackathon started**: `HACKATHON.md`, `PRODUCT.md`, `DESIGN.md`, `TDD.md`, `BUILD.md`. No code. |
| Dec 1, 2026 | Hackathon starts. Docs committed, then `.gitignore`, `.env.example`, this README and `CLAUDE.md`. All application code is written from Dec 1 onward. |
| Dec 1, 2026 | Feature 0 done: dev tools set up, devnet wallets funded, pm-AMM SDK tested with the official quickstart (created a devnet market and bought YES). |
| Dec 1, 2026 | Feature 1 done: pnpm + Turborepo monorepo, Next.js 16 landing page with the Cushn design tokens, Vitest tests, GitHub Actions CI. |
| Dec 1–2, 2026 | Feature 2 done: `pm-amm-client` ran create → buy → resolve → redeem on devnet twice. Found that exactly-300 s markets fail (330 s minimum in practice) and that a $20 seed makes a 100-YES cover cost ~16× its fair price (seed-size decision pending). |
| Dec 2, 2026 | Feature 3 done: `packages/core` (liquidation estimate, strike grid, expiry schedule with a 330 s floor, cover size and caps, fees, basis gap), 30 tests, and a temporary `/dev/calc` page. |
| Dec 2, 2026 | Phoenix test (Q-13) done; **Phoenix chosen as first venue**, Jupiter as fallback. Feature 4 done: 9 base UI components (button, chips, status badge, quote breakdown, cushion meter, sheet, toast, banner, tab bar) and a temporary `/dev/kit` page. |
| Dec 2, 2026 | Feature 5 done: wallet connect (Phantom, Solflare, Backpack, Android mobile wallets) with the S-02 sheet, address menu, app shell with tab bar, and a devnet note. |
| Dec 2, 2026 | Feature 6 done: `packages/perps-adapter` reads Phoenix positions (liquidation prices from the Phoenix SDK's margin maths) and Jupiter positions (estimated liquidation), served by `/api/positions`; real Positions screen. Found that Pyth Hermes now needs an API key. |
| Dec 2, 2026 | Feature 7 done: `packages/db` (Postgres schema from TDD §11.3, SQL migrations, Drizzle) and `apps/worker` (Fastify API with `/health` and `/config`), tested with PGlite, deployed on Render with a Neon database and an UptimeRobot pinger. |
| Dec 2, 2026 | Feature 8 done: the keeper. Signed `POST /markets/request` gets or creates a pm-AMM market on the strike grid and expiry schedule (exact end time, one market per key even after a crash), seeds it ($500 on devnet, 5 new markets/day), and prices it at the chance of a touch. Plus `GET /markets`, `GET /auth/nonce` and a temporary `/dev/keeper` page. |
| Dec 2, 2026 | Feature 9 done: the cover builder. "Cover this" opens `/cover/new` prefilled from the position (suggested strike, 1 hour, 100%), with the cushion meter, 7 length chips with exact end times, strike stepper, coverage, and a live pm-AMM quote every 5 s (valid 15 s). Missing markets are opened from the builder with a signed request. |
| Dec 2, 2026 | Feature 10 done: buying cover. Review sheet (S-05) with first-time risk disclosure, an unsigned buy transaction prepared by `/api/buy-tx` and signed in the trader's wallet, and the transaction screen (S-06) that survives a refresh. Simulated create + seed + buy on devnet with no errors. | First real devnet cover bought from the app; it revealed a payout shortfall (99.85 of 100 YES) that was fixed the same day.
| Dec 2, 2026 | Feature 11 done: the indexer (records every cover buy from the chain every 5 s, nightly full re-index) and My covers / Cover detail screens. Checked on the real devnet buy; caught and fixed an out-of-order RPC batch bug before review. |
| Dec 2, 2026 | Feature 12 done: the resolver (Pyth Hermes stream, BR-10 touch rule, backfill after downtime, idempotent on-chain resolution) and the public proof page `/proof/:market`. Q-16 decided: Pyth's on-chain price accounts on Solana (Hermes API keys turned out to be paid-only). |
| Dec 3, 2026 | Feature 13 done: redeem (first real devnet win redeemed: $102.44). "Redeem $X" on winning covers builds a claim-winnings transaction for the wallet to sign; the indexer marks covers redeemed. Plus a devnet-only `dev-touch` test tool. |
| Dec 3, 2026 | Feature 14 done: public `/stats` (traders, covers, volume, fees, paid out; Cushn's own wallets excluded; recent results linking to proofs) and the same live numbers on the landing page. |
| Dec 3, 2026 | Feature 15 done: kill switch. `pnpm --filter worker admin pause/resume/status` (no web admin page); while paused, new markets and buys are refused and every app page shows a banner, but redeem still works. |
| Dec 3, 2026 | Feature 16 done: manual cover at `/cover/manual` (asset, side, liquidation price, margin → builder), with V-10/V-11 checks and a "Cover manually" link on Positions. |
| Dec 3, 2026 | Feature 18 done: installable app (manifest, icons, static-only service worker), offline banner with money buttons disabled while offline or when Cushn's API can't be reached, "Open in Solflare" on phone browsers, and a phone-size pass (no overflow, every tap target ≥ 44 px, portrait + landscape). Landing page loads the wallet libraries only when needed: Lighthouse mobile 90 / 100 / 100 / 100. |
| Dec 3, 2026 | Feature 19 (part 1–2): `evidence`, `admin limits` and `preflight` commands; reclaim of ended markets' leftover liquidity (9 of 9 old markets, $4,133.29 back to the keeper, winners still paid). Mainnet launch itself waits for the mainnet decisions. |
| Dec 3, 2026 | Feature 20 done: Telegram alerts from @cushn_bot (touched, settled with the redeem amount, expired, ending soon), linked from the app with a one-time code. |
| Dec 3, 2026 | Feature 22 done: Blink. A Solana Action at `/api/actions/cover/<market>` plus Cushn's own `/blink/<market>` page, because the public viewer (dial.to) was paused mid-test. Two real devnet buys went through it from an iPhone in Solflare. |
| Dec 3, 2026 | Feature 24 done: a tester had Circle devnet USDC, which pm-AMM markets don't accept. Positions and the "not enough USDC" error now offer one-tap pm-AMM test USDC and a devnet SOL faucet link. |
| Dec 4, 2026 | Feature 23 done: "Cushn's money" on `/stats` (seeded, could still pay out, back to Cushn). |
| Dec 4, 2026 | Feature 25 done: payout multiple on quotes and Blink sizes, live price and distance to the strike on live covers, and "Open for cover now" on `/stats`, after comparing World's Up or Down screens. |
| Dec 4, 2026 | "Where the money comes from" on the landing page, `/how-it-works` and in this README, after a tester asked who pays a winning cover. |
| Dec 7, 2026 | Plain-words pass after a reader's review: the landing page says who Cushn is for, gives an example and lists what you need; the builder opens with "You pay $X now. If SOL falls to $Y before …, you get $Z."; pm-AMM, YES and token counts are off every screen. |
| Dec 3, 2026 | Feature 21 started: temporary `/dev` pages removed, git history checked for secrets (none), this README finalised. |

## Credits and disclosures

- **pm-AMM by PREDICT** (Spark), MIT licence: the market engine Cushn is built on.
- **Helius**: RPC for the worker's markets, indexer and keeper (free Developer plan for hackathon participants).
- **OrbitFlare**: RPC for Pyth prices and positions (free Developer plan for the hackathon).
- **Phoenix**, **Jupiter Perps**, **Pyth**, **Solflare**: venues, price data and wallet surface.
- **AI assistance:** Cushn is built with help from Claude Code (Anthropic). The developer reviews, tests and approves every feature before it is committed.
- **Open source used:** Next.js, React, Tailwind CSS, TanStack Query, Solana wallet adapter and web3.js, Fastify, Drizzle ORM, PGlite (tests), Vitest, Playwright, Turborepo. Each keeps its own licence.
