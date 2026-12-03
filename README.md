# cushn

[![CI](https://github.com/softalpha0/Cushn/actions/workflows/ci.yml/badge.svg)](https://github.com/softalpha0/Cushn/actions/workflows/ci.yml)

**Live:** https://cushn-web-6euh.vercel.app (web app, devnet) · worker API: https://cushn-worker.onrender.com/health

**Liquidation cover for Solana perps.** A leveraged trader can lose their whole margin to one wick, even if price recovers a minute later. Cushn lets them pay a few dollars so that if price touches their liquidation level, they get their margin back in USDC.

> **Status (Dec 3, 2026):** day 3 of the Solana Foundation *Perps and Prediction Markets* hackathon. Every Must feature up to Feature 18 works end to end on devnet and is live at [cushn-web-6euh.vercel.app](https://cushn-web-6euh.vercel.app): read your Phoenix/Jupiter positions (or cover manually), buy cover with your wallet, markets opened on demand by the keeper, settled from Pyth with a public proof page, redeem winnings, live public stats, kill switch, installable phone app. Tested on an iPhone in the Phantom and Solflare in-app browsers. Next: mainnet launch with small caps (Feature 19). Devnet = test money only.

---

## Contents

- [Problem](#problem)
- [What it does](#what-it-does)
- [How it works](#how-it-works)
- [Main features](#main-features)
- [Tech stack](#tech-stack)
- [Project structure](#project-structure)
- [Installation](#installation)
- [Environment variables](#environment-variables)
- [How to run](#how-to-run)
- [Testing](#testing)
- [Known limitations](#known-limitations)
- [Build log](#build-log)
- [Credits and disclosures](#credits-and-disclosures)

---

## Problem

A 10x long loses 100% of its margin on a 10% dip. Perp traders on Solana get wiped out by short, sharp moves, even when they were right about direction. Today their only options are lower leverage, a wider stop, or watching the screen all day. None of these let you keep the position *and* cap the loss.

## What it does

The trader buys YES on a [pm-AMM](https://predict-pm-amm.dev) market that asks "does SOL touch $X before time T?", where X sits at or just inside their liquidation price. If price touches, each YES token pays 1 USDC at expiry.

**Worked example**

1. 10x long SOL at $150 with $100 margin → liquidation ≈ $150 × (1 − 1/10) = **$135**
2. Buy 100 YES at $0.08 = $8.00, plus the 2% pm-AMM fee ($0.16) → **$8.16**
3. If SOL touches the strike and the trader is liquidated, they redeem 100 YES for **$100**
4. Net loss: **$8.16 instead of $100**

## How it works

1. Connect a wallet. Cushn reads your open perp positions (Phoenix isolated positions and Jupiter Perps).
2. Cushn suggests a strike near your liquidation price, a cover length (5 minutes to 30 days) and a size (50–100% of your margin), with a live price.
3. You sign one transaction in your wallet. Money goes straight from your wallet to the pm-AMM; Cushn never holds funds.
4. Cushn watches Pyth prices. If price touches the strike before the end time, the market resolves YES after it ends, and you redeem USDC.
5. Every result has a public proof page with the price data and the resolve transaction.

Markets are created the first time a trader needs one, on a fixed strike grid and a fixed UTC expiry schedule, then shared by everyone (see `TDD.md` decision D-1).

## Main features

| Feature | Status |
|---|---|
| Read positions from Phoenix and Jupiter Perps | Done (Feature 6) |
| Cover builder with live quote, strike grid, cover length and size | Done (Feature 9) |
| Buy cover on the pm-AMM (user-signed) | Done (Feature 10, devnet) |
| Market keeper (get-or-create markets) | Done (Feature 8, devnet) |
| My covers + cover detail (indexed from the chain) | Done (Feature 11, devnet) |
| Resolver using Pyth + public proof pages | Done (Feature 12, devnet) |
| Redeem payouts | Done (Feature 13, devnet) |
| Public stats (real traders only, Cushn's own wallets excluded) | Done (Feature 14) |
| Kill switch (pause new cover; redeem keeps working) | Done (Feature 15) |
| Manual cover for positions Cushn can't read | Done (Feature 16) |
| Installable app, offline banner, "Open in Solflare" / "Open in Phantom", works in Solflare and Phantom in-app browsers | Done (Feature 18) |
| Mainnet launch with caps + on-chain evidence | In progress (Feature 19) |
| Alerts on Telegram (@cushn_bot): touched, settled, ending soon | Done (Feature 20, devnet) |
| Blink: buy cover from a shared link (Solana Action + Cushn's own `/blink` page) | Done (Feature 22, devnet) |
| Get test money on devnet: one-tap pm-AMM test USDC, devnet SOL faucet link | Done (Feature 24) |
| Reserves panel on Stats: seeded, could still pay out, back to Cushn | In review (Feature 23) |

Full feature order and status: [`BUILD.md` Part A](BUILD.md#part-a--build-plan).

## Tech stack

| Layer | Choice |
|---|---|
| Monorepo | pnpm workspaces + Turborepo |
| Web app | Next.js (App Router), Tailwind, Solana wallet adapter, PWA |
| Worker | Node.js 22.12+ / TypeScript (keeper, resolver, indexer, alerts, API) |
| Database | Postgres (Neon) + Drizzle ORM |
| On-chain | pm-AMM by PREDICT (`GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y`), no custom Solana program |
| Venues | Phoenix (`@ellipsis-labs/rise`), Jupiter Perps |
| Prices | Pyth (Hermes) |
| RPC | Helius (markets, indexer, keeper), OrbitFlare (Pyth prices, positions) |
| Tests | Vitest, Playwright |
| Hosting | Vercel (web), Render (worker), Neon (Postgres) |

Details and reasoning: [`TDD.md`](TDD.md).

## Project structure

Layout (`TDD.md` §5.1):

```
cushn/
├── apps/
│   ├── web/            # Next.js PWA
│   └── worker/         # keeper, resolver, indexer, alerts, API
├── packages/
│   ├── core/           # pure maths: liq price, strike grid, expiry schedule, sizing, fees
│   ├── pm-amm-client/  # @pm-amm/sdk wrapper
│   ├── perps-adapter/  # Phoenix + Jupiter position readers
│   ├── db/             # Drizzle schema + migrations
│   └── config/         # shared tsconfig / eslint / prettier
├── evidence/           # tx signatures, proofs, traction numbers
├── HACKATHON.md        # rules, judging, setup, Git rules
├── PRODUCT.md          # requirements, UX flows, business rules
├── DESIGN.md           # brand, design system, screens, copy, accessibility
├── TDD.md              # technical design
├── BUILD.md            # build plan, dev protocol, debugging, feature guide
├── CLAUDE.md           # instructions for Claude Code sessions
├── .env.example
└── README.md
```

## Installation

Requirements (set up in Feature 0, see `HACKATHON.md` §6): Git, Node.js 22.12+, pnpm 10, Solana CLI. On Windows, if the Solana one-click installer fails, use the prebuilt binaries from the [Agave releases](https://github.com/anza-xyz/agave/releases) and add their `bin` folder to your PATH. Devnet SOL comes from [faucet.solana.com](https://faucet.solana.com) and test USDC from the pm-AMM devnet faucet.

```powershell
git clone https://github.com/softalpha0/Cushn.git
cd Cushn
```

Then install the dependencies (pnpm reads `pnpm-workspace.yaml` and installs every app and package):

```powershell
pnpm install
```

## Environment variables

Copy `.env.example` to `.env` and fill in your own values. `.env` is git-ignored and must never be committed.

```powershell
Copy-Item .env.example .env
```

Variables starting with `NEXT_PUBLIC_` reach the browser, so they must never contain an API key. The full list and what each one is for is in `.env.example` and `TDD.md` §19.2.

## How to run

| What | Command | Then open |
|---|---|---|
| Web app (laptop only) | `pnpm --filter web dev` | http://localhost:3000 |
| Web app (reachable from your phone on the same Wi-Fi) | `pnpm --filter web dev:lan` | `http://<your-laptop-IP>:3000` (find the IP with `ipconfig` → IPv4 Address) |
| Production build | `pnpm build` | — |

**Worker** (needs `DATABASE_URL` in your shell or `apps/worker/.env`; see `.env.example`):

```powershell
pnpm --filter worker dev
```

Then open http://localhost:4000/health and http://localhost:4000/config. Admin (kill switch, from your PC with `apps/worker/.env`): `pnpm --filter worker admin pause`, `resume` or `status`. To let it create devnet markets (the keeper), also set `AUTHORITY_KEYPAIR=../../keys/devnet-authority.json` in `apps/worker/.env`; then try it from the web app at http://localhost:3000/dev/keeper (temporary test page).

**pm-AMM proof scripts (devnet only, need `keys/devnet-authority.json` with devnet SOL and mUSDC):**

| What | Command |
|---|---|
| Full market cycle: create → quote → buy 100 YES → wait ~6 min → resolve → redeem | `pnpm --filter pm-amm-client demo` |
| Cover cost by seed size (open question Q-3) | `pnpm --filter pm-amm-client measure` |

Both refuse to run if `MARKETS_CLUSTER` is anything but `devnet`.

## Testing

| Check | Command |
|---|---|
| Unit + page tests (Vitest) | `pnpm test` |
| Lint (ESLint, Next.js rules) | `pnpm lint` |
| Type check (TypeScript strict) | `pnpm typecheck` |
| Formatting (Prettier) | `pnpm format:check` (fix with `pnpm format`) |

CI runs all of these plus `pnpm build` on every push ([workflow](.github/workflows/ci.yml)). `packages/core` has the maths tests (strike grid, expiry schedule, sizing, fees, basis gap, and the worked example).

## Known limitations

These are design-level limits we already know about, and the app will show them to users:

- **Payout waits until the end time.** pm-AMM markets can only resolve after they end, even if price touched earlier.
- **Basis gap.** The strike may not equal the venue's exact liquidation price, and venues liquidate on their own mark price, not Pyth. The gap is shown on every quote.
- **Cushn resolves markets.** The pm-AMM makes the market creator the resolver. Cushn uses a fixed Pyth rule and publishes a proof for every result.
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

## Credits and disclosures

- **pm-AMM by PREDICT** (Spark), MIT licence: the market engine Cushn is built on.
- **Helius**: RPC for the worker's markets, indexer and keeper (free Developer plan for hackathon participants).
- **OrbitFlare**: RPC for Pyth prices and positions (free Developer plan for the hackathon).
- **Phoenix**, **Jupiter Perps**, **Pyth**, **Solflare**: venues, price data and wallet surface.
- **AI assistance:** Cushn is built with help from Claude Code (Anthropic). The developer reviews, tests and approves every feature before it is committed.
- Open-source components will be listed here as they are added.
