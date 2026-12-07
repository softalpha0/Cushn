# TDD.md — Cushn Technical Design Document

> The central technical blueprint for Cushn. Replaces `TDD.md` (now a pointer to this file).
>
> | | |
> |---|---|
> | Status | **v0.5 — approved by Benjamin (Nov 17; partner integration Dec 1).** Ready for implementation via `BUILD.md Part A` |
> | Date | Nov 17, 2026 |
> | Owner | Benjamin Ugochukwu (solo). Written from the roles of architect, tech lead, backend, frontend, database, integration, DevOps and security reviewer |
> | Implementation state | **Nothing is implemented yet.** Every section describes planned design, not working code |
>
> **Labels used throughout**
> - **CONFIRMED** — backed by official docs or the hackathon page
> - **ASSUMED** — reasonable working assumption, needs validation
> - **NEEDS CONFIRMATION** — missing or uncertain; see §24
> - **RECOMMENDATION** — a proposed decision
>
> **Related documents** (they must agree with this file)
>
> | File | Question it answers | Notes |
> |---|---|---|
> | `HACKATHON.md` | What must we satisfy? | Rules, judging, setup, mandatory Git rules |
> | `README.md` | What is it and how do I run it? | Created in the first hour of the build |
> | `PRODUCT.md Part A` | What and why? | PRD |
> | `PRODUCT.md Part B` | What does the user do? | Plays the role of `USER_EXPERIENCE.md` |
> | `DESIGN.md Part A`, `DESIGN.md Part B`, `DESIGN.md Part C`, `DESIGN.md Part D`, `DESIGN.md Part E`, `DESIGN.md Part F`, `DESIGN.md Part G` | How does it look, read and behave? | The design pack |
> | `PRODUCT.md Part C` | Exact behaviour | Home of `F-`, `BR-`, `V-`, `E-`, `AC-` IDs |
> | `TDD.md Appendix A` | How data moves | Home of `DP-`, `DS-` IDs |
> | `BUILD.md Part A` | What do we build first? | Features 0–21 |
> | `BUILD.md Part E (Feature guide)` | What has been built? | Created after the first approved feature |
> | `BUILD.md Part B`, `BUILD.md Part C` | How we work | |

---

## Contents

1. [Document overview and status](#1-document-overview-and-status)
2. [Project summary and understanding](#2-project-summary-and-understanding)
3. [Scope and non-goals](#3-scope-and-non-goals)
4. [Requirements and constraints](#4-requirements-and-constraints)
5. [Architecture overview](#5-architecture-overview)
6. [Architecture diagram](#6-architecture-diagram)
7. [Technology stack and rationale](#7-technology-stack-and-rationale)
8. [System components](#8-system-components)
9. [Frontend architecture](#9-frontend-architecture)
10. [Backend architecture](#10-backend-architecture)
11. [Database and data architecture](#11-database-and-data-architecture)
12. [API specifications](#12-api-specifications)
13. [External services and sponsor integrations](#13-external-services-and-sponsor-integrations)
14. [Main system workflows](#14-main-system-workflows)
15. [Authentication and authorization](#15-authentication-and-authorization)
16. [Security and privacy](#16-security-and-privacy)
17. [Error handling and reliability](#17-error-handling-and-reliability)
18. [Performance considerations](#18-performance-considerations)
19. [Deployment and infrastructure](#19-deployment-and-infrastructure)
20. [Testing strategy](#20-testing-strategy)
21. [Technical risks and limitations](#21-technical-risks-and-limitations)
22. [Technical decisions and trade-offs](#22-technical-decisions-and-trade-offs)
23. [Implementation dependencies](#23-implementation-dependencies)
24. [Open questions and items needing confirmation](#24-open-questions-and-items-needing-confirmation)
25. [References](#25-references)

---

## 1. Document overview and status

**Purpose.** Tell any developer or coding agent exactly how Cushn is built: which component does what, what data goes where, which external services are used and how, and what happens when things fail.

**How to use it.**
- Check this file before any important technical decision. If implementation differs, update this file in the same commit.
- Planned vs built: each feature's status lives in `BUILD.md Part A`; built behaviour is explained in `BUILD.md Part E (Feature guide)`. This file never claims something works.

**Change log**

| Version | Date | Change |
|---|---|---|
| 0.1 | Nov 17 | Architecture draft (as "Wickguard") |
| 0.2 | Nov 17 | Cushn; ETH/BTC; trader-chosen length; mobile-first |
| 0.3 | Nov 17 | Became `TDD.md`; gap review; proposed demand-driven market model (D-1); dual-cluster dev setup; wallet-signed requests; stats integrity rule |
| 0.4 | Nov 17 | A-1…A-5 approved; D-1 applied to SRS/UX/UI/data-flow/build plan; mainnet budget set (§24.1) |
| 0.5 | Dec 1 | Judging partners integrated: Phoenix venue (D-10, pending Day 2 test), Solflare deeplink + in-app browser + optional notifications (D-11), World as design input only (§13.8) |

---

## 2. Project summary and understanding

| Question | Answer | Label |
|---|---|---|
| What is it? | Liquidation cover for Solana perp traders | — |
| Problem | One wick can liquidate a leveraged position and wipe out 100% of margin, even if price recovers | — |
| Why it matters | Solana on-chain perps see heavy liquidation volume in sell-offs; traders today can only lower leverage or widen stops | — |
| Users | Retail Jupiter Perps traders on phones (P-1), swing traders (P-2), judges/verifiers (P-3) | ASSUMED (personas from `PRODUCT.md Part B`) |
| Solution | Trader buys YES on a pm-AMM binary market "price touches $X before T", X near their liquidation price; YES pays 1 USDC at expiry if touched | — |
| Value | Keep the position *and* cap the loss: e.g. $8.16 to protect $100 of margin | — |
| Different because | No Solana product found that sells trader-bought liquidation cover; the closest idea (Synthetix "Wick Insurance") is a grace period on another chain | ASSUMED (from a web search; re-check before pitching) |
| Hackathon | Solana Foundation *Perps and Prediction Markets*, live Dec 1, deadline Dec 8, 2026 4:00 PM ET; main track ($50K, 6 places; judging partners World, Phoenix, Solflare) + pm-AMM bounty | CONFIRMED (Dec 1) |
| What judges weigh most (bounty) | Real on-chain traction: users, trades, volume, fees on the pm-AMM | CONFIRMED |

**Worked example (step by step)**
1. 10x long SOL at $150 with $100 margin → position $1,000.
2. Liquidation ≈ $150 × (1 − 1/10) = $135 (ignores maintenance margin and fees; see Q-7).
3. Cover 100% → 100 YES tokens (pays $100 if touched).
4. YES price $0.08 → 100 × $0.08 = $8.00.
5. Fee 2% → $8.00 × 0.02 = $0.16. Total **$8.16**.
6. Touched → redeem 100 × $1 = $100. Net loss $8.16 instead of $100.
7. Cushn's creator share of the fee: $0.16 × 50% = **$0.08**.

---

## 3. Scope and non-goals

**In scope (hackathon MVP)** — matches `PRODUCT.md Part A` §5.

| Area | Included |
|---|---|
| Assets | SOL, ETH, BTC (Jupiter JLP markets: SOL, ETH, wBTC) — CONFIRMED available on Jupiter |
| Venue | **Phoenix** (isolated positions) and **Jupiter Perps**, behind one adapter interface. Which comes first is decided by the Day 2 test (D-10) |
| Wallet surface | Works inside Solflare and Phantom in-app browsers; "Open in Solflare" deeplink (D-11) |
| Cover | Touch markets, long and short, lengths 5m–30d |
| Settlement | pm-AMM buy, resolve, redeem |
| Resolution | Pyth prices, public proof pages |
| Client | Mobile-first PWA web app |
| Ops | Keeper, resolver, indexer, stats, kill switch |

**Non-goals (won't build now)**
- Custom Solana program (ADR-001 → D-2 below)
- One-transaction "open perp + cover"
- Memecoin perps (roadmap)
- Native iOS/Android app
- Cover under 5 minutes (pm-AMM minimum is 300 s — CONFIRMED)
- Covering positions on EVM chains (Hyperliquid, Arbitrum, etc.)
- User accounts, emails, passwords

---

## 4. Requirements and constraints

### 4.1 Functional requirements
Master list: `PRODUCT.md Part C` §2 (F-01 to F-17) with acceptance criteria AC-01 to AC-18. Component ownership is in §8 below.

### 4.2 Constraints

| Constraint | Effect on design | Label |
|---|---|---|
| One-week build, solo, beginner-guided | Few moving parts; no custom program; TypeScript everywhere | CONFIRMED |
| pm-AMM: creator is the only resolver | Keeper and resolver share one authority key | CONFIRMED |
| pm-AMM: resolve only after `end_ts`, no pause | Payout waits until expiry; post-touch pool drain risk (R-1) | CONFIRMED |
| pm-AMM: ≥ 300 s duration, ~0.04–0.05 SOL rent per market | Market count drives cost (see D-1). **Measured Dec 1 (Feature 2):** creating a market costs **0.0278 SOL** (rent + fee); in practice a market needs **≥ 330 s**, because the SDK sets `end_ts` from the local clock and transit time makes exactly 300 s fail with `InvalidDuration (6012)` | CONFIRMED |
| Jupiter Perps is on **mainnet only** | Dev setup must read positions from mainnet while trading cover on devnet (D-4) | ASSUMED (no Jupiter Perps devnet found) |
| Free tiers + small budget | Vercel, Railway/Render, Neon/Supabase free plans; small seed liquidity | ASSUMED budget |
| Unaudited pm-AMM | Caps and disclosure | CONFIRMED |

### 4.3 Non-functional requirements

| Area | Target |
|---|---|
| Custody | Non-custodial. Cushn never holds trader funds |
| Touch detection | ≤ 2 s after a qualifying Pyth update |
| Resolution | ≤ 5 min after `end_ts` |
| Quote | ≤ 1 s; refresh every 5 s; valid 15 s |
| Positions screen | Interactive ≤ 3 s on 4G |
| Mobile | Designed at 375 px; Lighthouse mobile ≥ 90; installable PWA |
| Reliability | Idempotent jobs; backfill after restart; chain is the source of truth |
| Transparency | Public proof for 100% of resolved markets |
| Accessibility | WCAG 2.2 AA (`DESIGN.md Part F`) |
| Honesty of stats | Traction excludes Cushn's own wallets (D-6) |

---

## 5. Architecture overview

**RECOMMENDATION: a modular monolith with two deployables.**

1. **Web app** (Next.js PWA) — everything the trader sees. Talks to the wallet, reads positions, quotes, builds transactions for the trader to sign.
2. **Worker** (Node.js) — one always-on process running four jobs (keeper, resolver, indexer, alerts) and a small HTTP API.

Plus a Postgres database used as an index/cache. **The blockchain is the source of truth**; the database can be rebuilt from transaction signatures.

**Why this fits**
- One person, one week: two things to deploy and debug, not ten.
- The heavy, trusted on-chain logic already exists in the pm-AMM program; Cushn only orchestrates.
- The worker must be always-on (price stream, timers), which rules out pure serverless for it.

**Alternatives considered**

| Option | Why not |
|---|---|
| Microservices (separate keeper, resolver, API) | Too much deployment and debugging for a solo week |
| Serverless only (Vercel functions + cron) | Can't hold a Pyth stream open; cron is too coarse for 2 s touch detection |
| Custom Anchor program wrapping the pm-AMM | Holds user funds without an audit; adds Rust; weeks not days |
| No database (read everything from chain on demand) | Stats and history pages would be slow and RPC-heavy |

### 5.1 Repository layout

```
cushn/
├── apps/
│   ├── web/                    # Next.js PWA (routes in §9)
│   └── worker/
│       └── src/{keeper,resolver,indexer,alerts,api,admin}/
├── packages/
│   ├── core/                   # pure maths: liq price, strike pick, sizing, fees (+ tests)
│   ├── pm-amm-client/          # @pm-amm/sdk wrapper (typed, cluster-aware)
│   ├── perps-adapter/          # PerpPosition interface + Jupiter implementation
│   ├── db/                     # Drizzle schema + migrations
│   └── config/                 # shared tsconfig / eslint / prettier
├── evidence/                   # tx signatures, proofs, traction exports
├── .github/workflows/ci.yml
├── HACKATHON.md  PRODUCT.md  DESIGN.md  TDD.md  BUILD.md   # the 5 project docs
├── README.md  .env.example  .gitignore
```

---

## 6. Architecture diagram

```mermaid
flowchart TB
  subgraph Phone/Laptop
    W[Trader wallet<br/>Phantom / Solflare / Backpack / MWA]
    UI[Web app — Next.js PWA]
  end

  subgraph Worker[Worker — Node.js, always on]
    API[HTTP API]
    K[Keeper]
    R[Resolver]
    I[Indexer]
    A[Alerts]
  end

  DB[(Postgres)]
  JUP[(Jupiter Perps program<br/>mainnet)]
  AMM[(pm-AMM program<br/>GV1F…N16y)]
  PYTH[(Pyth Hermes)]
  RPC[(OrbitFlare RPC)]
  TG([Telegram])

  UI <--> W
  UI -- GET /api/positions (Next.js server route, keys stay server-side; Dec 2) --> JUP
  UI -- quote / buy / redeem txs --> AMM
  UI -- REST --> API
  K -- create / seed --> AMM
  R -- price stream --> PYTH
  R -- resolve --> AMM
  I -- subscriptions --> RPC
  RPC --- AMM
  K & R & I & A & API --- DB
  A --> TG
```

**In plain words**
- The **web app** runs in the trader's browser. It reads the trader's open positions straight from the Jupiter program, asks the worker which markets exist, gets a price from the pm-AMM, and asks the wallet to sign. Money moves directly between the trader's wallet and the pm-AMM — Cushn's servers never touch it.
- The **keeper** opens markets. The **resolver** watches prices and settles markets after they end. The **indexer** watches the chain and writes what happened into the database. **Alerts** send Telegram messages. The **API** serves all of that to the web app and the public pages.

---

## 7. Technology stack and rationale

"Installed?" refers to my machine; setup steps are in `HACKATHON.md` §6.

| Tech | Purpose / where | Why chosen | Alternatives | Limits | Installed? |
|---|---|---|---|---|---|
| TypeScript | All code | One language across web, worker, SDK | JS, Rust | Build step | Comes with Node tooling |
| Node.js 22.12+ (was 20+; Vitest 5 needs 22.12+, decision Dec 1) | Worker runtime, tooling | pm-AMM SDK is TS; long-running process | Bun, Deno | — | Check in Feature 0 |
| pnpm + Turborepo | Monorepo | Shared packages, fast installs, cached builds | npm workspaces, Nx | Learning curve | Check in Feature 0 |
| Next.js (App Router) | `apps/web` | Routing, SSR for public pages, Vercel-native | Vite + React | Hydration gotchas with wallet state | Installed by scaffold |
| Tailwind CSS | Styling | Tokens from `DESIGN.md Part B` map directly | CSS modules | Long class strings | Scaffold |
| Solana wallet adapter + Mobile Wallet Adapter | Wallet connect | Standard; supports in-app browsers and Android MWA | Direct wallet APIs | — | Scaffold |
| TanStack Query | Frontend server state (positions, markets, quotes) | Caching, refetch intervals, retries for free | SWR, hand-rolled | Another library | Scaffold — RECOMMENDATION |
| `@solana/web3.js`, `@solana/spl-token` | Tx building, token accounts | Required by pm-AMM SDK | `@solana/kit` | — | Feature 2 |
| `@pm-amm/sdk` + `@anchor-lang/core` | pm-AMM calls | Official SDK, wraps 34 instructions | Raw instructions | Unaudited protocol | Feature 2 |
| `@ellipsis-labs/rise` (Phoenix Rise SDK) | Read Phoenix positions, mark price | Official TS SDK; public reads need no auth; Phoenix is a judging partner and powers Solflare perps | Raw REST (`perp-api.phoenix.trade`), Bitquery | Liquidation is account-level; per-position liq price not confirmed (Q-13) | Feature 6 |
| Jupiter Perps IDL / `jupiter-perps-sdk` | Read Jupiter positions | Positions are on-chain accounts; official TS samples exist | Jupiter perps API (Q-7) | Community SDK is unofficial | Feature 6 |
| Solflare deeplinks + Notifications API | Open Cushn in Solflare; in-wallet alerts | Judging partner; reaches traders where they trade | Telegram (fallback) | Notifications access/auth not documented publicly (Q-14) | Features 18, 20 |
| Pyth Hermes client | Price stream + history | Timestamped price + confidence usable as proof | Switchboard | Need correct feed IDs | Feature 12 |
| Fastify | Worker HTTP API | Small, fast, good TS types | Express, Hono | — | RECOMMENDATION |
| Postgres (Neon or Supabase) | Index, stats, proofs | Relational data, unique constraints, free tier | SQLite, Mongo | Free-tier limits | Feature 7 |
| Drizzle ORM | Schema + migrations | Typed SQL, light | Prisma | — | Feature 7 |
| Vitest | Unit/integration tests | Fast, TS-native | Jest | — | Feature 1 |
| Playwright | End-to-end + mobile viewport tests | Phone-size browser tests | Cypress | Wallet signing must be stubbed | RECOMMENDATION |
| ESLint, Prettier, GitHub Actions | Quality, CI | Repo standard | — | — | Feature 1 |
| Vercel | Host web app | Free, preview deploys | Netlify | — | Feature 1 |
| Railway or Render | Host worker | Always-on process, free/cheap | Fly.io | Free tiers may sleep — must stay awake | Feature 7 |
| OrbitFlare | RPC + WebSockets | Free week from sponsor; low latency | Helius, public RPC | 7-day free window | Day 1 of hackathon |
| Helius | Worker `RPC_URL` (markets, indexer, keeper) | Free Developer plan for hackathon participants (10M credits/month, 50 req/s); keeps transaction history on devnet and mainnet | Public RPC | 1-month plan | Dec 3 (bug 9) |
| Telegram Bot API | Alerts | Users already in Telegram | Push notifications | Best-effort | Feature 20 |

---

## 8. System components

| Component | What it does | Why it exists | Receives | Returns | Talks to | When it fails |
|---|---|---|---|---|---|---|
| **Web app** | Screens S-01–S-13, builds txs | The only thing traders touch | User input, wallet state, API data | Unsigned txs to the wallet, UI | Wallet, Jupiter, pm-AMM, API | Shows error states E-01–E-14; never loses funds |
| **perps-adapter** | `getPositions(owner)` → `PerpPosition[]` | Hides Jupiter specifics; enables a 2nd venue | Owner pubkey | Normalised positions | Jupiter via RPC | Returns error → E-10; skips undecodable accounts |
| **core** | Liq price, strike choice, size, fees, gap | One place for all money maths (no duplication between web and worker) | Numbers | Numbers | Nothing (pure) | Throws on invalid input; covered by tests. **Built Feature 3 (Dec 2):** money/prices as bigint 6-dp base units; `estimateLiquidationPrice` is a labelled estimate only (manual cover, calculator; a venue's own liquidation price wins, Q-7); per-cover caps are settings with BR-07 defaults (may change with the Q-3 seed decision); `nextExpiry` enforces the 330 s floor |
| **pm-amm-client** | Typed wrapper: create, deposit, quote, buy, resolve, redeem | Pins SDK version, adds cluster config | Params | Tx instructions / results | pm-AMM program | Surfaces program logs for `BUILD.md Part C` |
| **Keeper** | Creates and seeds markets per the market model (D-1) | Markets must exist before traders can buy | Timer, requests, config | Market rows | pm-AMM, DB | Retries ×3; alerts admin; never creates duplicates (unique key) |
| **Resolver** | Watches Pyth, marks touches, resolves after `end_ts` | Settlement | Pyth stream, live markets | Proofs, resolve txs | Pyth, pm-AMM, DB | Ignores bad prices; backfills after restart; retries resolves idempotently |
| **Indexer** | Parses buys/redeems/resolves on Cushn markets | Fast history + stats | Chain events | Cover/market rows | RPC, DB | Duplicate-safe; nightly re-index |
| **Alerts** | Telegram messages on touch/resolve/expiry | Traders can't watch charts all day | Events, links | Messages | Telegram, DB | Best-effort, 3 retries |
| **API** | REST for the web app and public pages | One read model | HTTP | JSON | DB | Cached responses with timestamp if DB down |
| **Admin CLI** | Kill switch, caps | Safety | CLI commands on the worker host | Config row | DB | — |

---

## 9. Frontend architecture

### 9.1 Routes (Next.js App Router)

| Route | Screen | Rendering | Wallet needed |
|---|---|---|---|
| `/` | S-01 Landing | Server-rendered + client stats refresh | No |
| `/positions` | S-03 Positions | Client | Yes |
| `/cover/new?asset=&side=&position=` | S-04 Builder | Client | Yes |
| `/cover/manual` | S-11 Manual cover | Client | Yes |
| `/covers` | S-07 My covers | Client | Yes |
| `/covers/[market]` | S-08 Cover detail | Client | Yes |
| `/proof/[market]` | S-09 Market proof | Server-rendered (shareable) | No |
| `/stats` | S-10 Stats | Server-rendered + refresh | No |
| `/settings` | S-12 Alerts & settings | Client | Yes |
| `/how-it-works` | S-13 How it works & risks | Static | No |

S-02 (connect), S-05 (review) are bottom sheets; S-06 (tx status) is a full-screen overlay. Each keeps its own state; none is a route, so the browser back button closes them.

### 9.2 State

| State | Where it lives |
|---|---|
| Wallet connection | Wallet adapter context |
| Positions, ladder, quotes, covers, stats | TanStack Query (refetch: quotes 5 s, positions 15 s, covers 10 s) |
| Builder choices | URL params + browser storage for 10 min (DS-5) |
| Disclosure accepted, slippage, theme | Browser storage (DS-5) |
| Config (`buyingPaused`, caps) | `/config` via TanStack Query, 30 s |

### 9.3 Frontend rules
- All maths through `packages/core` — the web app never re-implements fees or sizing.
- Wallet/date-dependent UI renders client-side only (avoids hydration errors).
- No secret ever in the browser. Only `NEXT_PUBLIC_*` env vars reach the bundle, and none of them may contain an API key.
- Components follow `DESIGN.md Part B` (C-01–C-24) and `DESIGN.md Part D`; screens follow `DESIGN.md Part C`; text comes from `DESIGN.md Part E` keys; numbers via `apps/web/lib/format.ts` (design system §4); tokens in `apps/web/app/globals.css` as a Tailwind v4 `@theme` block (decision Dec 1: Tailwind v4 replaces `tailwind.config.ts`).
- Custom breakpoints: `md` 480, `lg` 768, `xl` 1200, `2xl` 1536 (design system §3).
- PWA: manifest, icons, service worker caching static assets only (never quotes or balances).

---

## 10. Backend architecture

One Node.js process (`apps/worker`) with:

| Module | Trigger | Responsibility |
|---|---|---|
| `api/` | HTTP (Fastify) | Endpoints in §12; rate limiting; signature checks |
| `keeper/` | Market requests + 60 s housekeeping timer (low-balance check; marking expired/touched is the resolver's job, Feature 12) | Get-or-create + seed per D-1. **Built Feature 8 (Dec 2):** exact scheduled `end_ts` (SDK instruction builders, not `send.createMarket`, which uses the local clock); market id = hash of (asset, direction, strike, end) so the same market can never be created twice on-chain, even after a crash or retry; creations run one at a time; starting price = touch probability (decision Dec 2, option A, below); price from Phoenix's oracle until Pyth is decided (Q-16) |
| `resolver/` | Pyth stream + 10 s timer for expiries | BR-10/BR-11. **Built Feature 12 (Dec 2):** prices from Pyth's on-chain price accounts (Q-16 B; Hermes SSE stream if `PYTH_API_KEY` is set); touch = first update meeting BR-10 (age ≤ 90 s on-chain / 10 s Hermes), stored in `touch_proofs` with the raw account bytes (or signed update); NO is only sent when the market's whole life was seen live (or backfilled from Hermes history when keyed) — on mainnet an unfillable gap blocks resolution (E-16), on devnet it resolves NO with a logged warning; resolve is idempotent (reads on-chain state first) |
| `indexer/` | RPC account/log subscriptions + nightly job | DP-6. **Built Feature 11 (Dec 2):** polls each active Cushn market every 5 s with `getSignaturesForAddress(until = markets.last_indexed_sig)` instead of subscriptions (works on the free RPC and survives sleep/restart), parses buys from token-balance changes (buyer = YES up + USDC down; fee = paid − pool share), `covers.buy_tx` unique; full re-index every 24 h and `pnpm --filter worker reindex`. Each tx's own signature is used (batched RPC answers can arrive out of order, bug 2) |
| `alerts/` | Internal events | Telegram |
| `admin/` | CLI (`pnpm --filter worker admin pause`) | Kill switch, caps — **no HTTP admin endpoint**. **Built Feature 15 (Dec 2):** `pnpm --filter worker admin pause \| resume \| status` sets `config.buying_paused` using the worker's `DATABASE_URL` (only holders of the DB secret can run it). While paused: keeper `POST /markets/request` → 423, `/api/buy-tx` → 423 (fails closed if it can't read `/config`), builder buttons disabled, an E-14 banner on every app page; redeem (`/api/redeem-tx`) and viewing keep working (AC-17). **Feature 19 (Dec 3):** `admin limits` shows the seed and caps; `admin limits seed=100 cap-short=25 …` changes them (names: `seed`, `markets-per-day`, `cap-short`, `cap-long`, `cap-wallet`, `max-long-open`; positive values only). The keeper reads them on every request, so no restart is needed |

Internal events (in-process emitter): `price:tick`, `market:created`, `market:touched`, `market:expired`, `market:resolved`.

Startup order: load config → connect DB → backfill (resolver checks every live market's price history since its start; indexer catches up from last signature) → start API → start timers and streams.

---

## 11. Database and data architecture

### 11.1 Data sources and ownership

| Data | Source of truth | Cushn copy |
|---|---|---|
| Positions | Jupiter program | Not stored |
| Markets, trades, resolutions | pm-AMM program | Indexed in Postgres |
| Prices at touch | Pyth | Proof stored in Postgres |
| Config | Postgres | — |
| Telegram links | Postgres | — |
| Disclosure, preferences | Trader's browser | — |

### 11.2 Entity relationship diagram

```mermaid
erDiagram
  MARKETS ||--o| TOUCH_PROOFS : "has (if touched)"
  MARKETS ||--o{ COVERS : "bought on"
  ALERT_LINKS }o..o{ COVERS : "wallet matches (no FK)"
  MARKETS {
    bigint id PK
    text pubkey UK
    bigint market_id
    text asset
    text direction
    numeric strike
    timestamptz end_ts
    numeric seed_usdc
    text status
    text outcome
    text create_tx UK
    text resolve_tx UK
  }
  TOUCH_PROOFS {
    bigint market_id PK,FK
    text pyth_feed_id
    numeric price
    numeric conf
    timestamptz publish_time
    bytea raw_update
  }
  COVERS {
    bigint id PK
    text wallet
    bigint market_id FK
    numeric tokens
    numeric cost_usdc
    numeric fee_usdc
    text buy_tx UK
    text redeem_tx UK
    text status
    boolean is_internal
  }
  CONFIG {
    int id PK
    boolean buying_paused
    int cap_short
    int cap_long
    int cap_wallet_mkt
    numeric seed_usdc
  }
  ALERT_LINKS {
    text wallet PK
    bigint telegram_chat
  }
```

### 11.3 Schema

```sql
create table markets (
  id           bigserial primary key,
  pubkey       text unique not null,
  market_id    bigint not null,                      -- pm-AMM market id
  asset        text not null check (asset in ('SOL','ETH','BTC')),
  direction    text not null check (direction in ('down','up')),
  strike       numeric(18,6) not null,
  end_ts       timestamptz not null,
  seed_usdc    numeric(18,6) not null,
  status       text not null default 'created'
               check (status in ('created','live','touched','expired','resolved')),
  outcome      text check (outcome in ('yes','no')),
  create_tx    text unique not null,
  resolve_tx   text unique,
  reclaim_tx   text unique,                          -- keeper claimed its leftover back (D-12)
  reclaimed_usdc numeric(18,6),                      -- USDC that reclaim returned
  created_at   timestamptz not null default now(),
  unique (asset, direction, strike, end_ts)          -- no duplicate markets (D-1)
);

create table touch_proofs (
  market_id    bigint primary key references markets(id),
  pyth_feed_id text not null,
  price        numeric(18,8) not null,
  conf         numeric(18,8) not null,
  publish_time timestamptz not null,
  raw_update   bytea not null
);

create table covers (
  id           bigserial primary key,
  wallet       text not null,
  market_id    bigint not null references markets(id),
  tokens       numeric(18,6) not null,
  cost_usdc    numeric(18,6) not null,
  fee_usdc     numeric(18,6) not null,
  buy_tx       text unique not null,
  redeem_tx    text unique,
  status       text not null default 'open'
               check (status in ('open','won','lost','redeemed')),
  is_internal  boolean not null default false,       -- Cushn's own wallets (D-6)
  created_at   timestamptz not null default now()
);

create table config (
  id             int primary key default 1 check (id = 1),
  buying_paused  boolean not null default false,
  cap_short      int not null default 500,
  cap_long       int not null default 200,
  cap_wallet_mkt int not null default 1000,
  seed_usdc      numeric(18,6) not null default 20,
  max_new_markets_per_day int not null default 10,   -- 50 on devnet
  max_open_long_expiry    int not null default 2,    -- open 7d/30d markets (mainnet)
  updated_at     timestamptz not null default now()
);
-- Added Feature 14 (migration 0004, Dec 2): stats view's payouts_usdc = real traders' tokens in markets
--   resolved YES (v1 counted covers.status 'won', which nothing sets)
-- Added Feature 11 (migration 0003, Dec 2): markets.last_indexed_sig text (indexer cursor)
-- Added Feature 8 (migration 0002, Dec 2):
--   vol_sol_bps 8000, vol_eth_bps 6000, vol_btc_bps 5000  (starting-price volatility, option A)
--   defaults_for text  (cluster whose defaults were applied once: devnet seed 500, 5 new markets/day)

create table alert_links (
  wallet        text primary key,
  telegram_chat bigint not null,
  linked_at     timestamptz not null default now()
);

create index on covers (wallet);
create index on markets (status, end_ts);

create view stats as
select
  count(distinct wallet)                               as users,
  count(*)                                             as covers,
  coalesce(sum(cost_usdc), 0)                          as volume_usdc,
  coalesce(sum(fee_usdc), 0)                           as fees_usdc,
  coalesce(sum(tokens) filter (where status in ('won','redeemed')), 0) as payouts_usdc
from covers
where not is_internal;
```

**Changes from v0.2 and why**
- Removed `covers.perp_ref` and `margin_usd`: the link between a cover and a perp position isn't on-chain, so the indexer can't know it. Keeping a field nobody can fill reliably invites wrong data.
- Added `is_internal`: buys by Cushn's own wallets (e.g. the keeper's buy-on-touch) must not count as traction.
- Added `unique (asset, direction, strike, end_ts)` for D-1.

### 11.4 Validation, retention, deletion, privacy
- Validation: DB check constraints + API validation (V-rules in `PRODUCT.md Part C` §5).
- Retention: market, cover and proof rows are public chain data — kept indefinitely.
- Deletion: `alert_links` rows deleted when a user unlinks. Nothing else is personal.
- Privacy: no names, emails or IPs stored. Telegram chat IDs are never returned by the API.

---

## 12. API specifications

Base URL: `WORKER_URL` (e.g. `https://cushn-worker.up.railway.app`). JSON only. Errors use one shape:

```json
{ "error": { "code": "RATE_LIMITED", "message": "Try again in 20 s", "retryAfter": 20 } }
```

| Method & path | Purpose | Auth | Input | Response (200) | Errors |
|---|---|---|---|---|---|
| `GET /health` | Liveness | None | — | `{ ok, cluster, db, rpc, lastSlot, lastPythTs, keeper: { enabled, authority, lowBalance, sol, usdc, checkedAt } }` (Feature 7; `keeper` added Feature 8) | 503 if DB/RPC down |
| `GET /config` | Kill switch, caps, length menu | None | — | `{ buyingPaused, caps:{short,long,walletMarket}, lengths:[...], cluster, newMarkets:{today,limit} }` (`newMarkets` added Feature 8/9 for the builder's cap state) | — |
| `GET /markets` | Live markets | None | `asset`, `direction` | `[{ pubkey, asset, direction, strike, endTs, status, seedUsdc }]`, soonest end first (built Feature 8; `yesPrice` comes with the builder, Feature 9) | 400 bad params |
| `GET /markets/:pubkey` | One market | None | — | Market + status | 404 |
| `POST /markets/request` | Get-or-create a market (D-1) | Wallet signature (§15) | `{ asset, direction, strike: "143.5", expiry: unix s, wallet, nonce, signature: base64 }` | 200 `{ status: "ready", pubkey, created, market }` · 202 `{ status: "creating", pubkey }` if creation takes > 25 s (built Feature 8) | 400 `OFF_GRID` / `STRIKE_TOO_CLOSE` (with `price`) / `BAD_EXPIRY` · 401 `BAD_SIGNATURE` · 409 `DAILY_CAP` / `LONG_EXPIRY_CAP` (E-09) · 423 `BUYING_PAUSED` · 429 `RATE_LIMITED` · 503 `LOW_BALANCE` / `PRICE_UNAVAILABLE` / `KEEPER_UNAVAILABLE` / `CREATE_FAILED` |
| `GET /proof/:pubkey` | Proof page data | None | — | `{ market:{pubkey,asset,direction,strike,startTs,endTs,status,outcome,createTx,resolveTx}, rule:{maxConfBps,maxAgeSecs,feedSource}, touched, proof:{feedId,price,conf,publishTime,rawUpdateHex}? }` (built Feature 12) | 404 |
| `GET /covers?wallet=` | A wallet's covers | None (public on-chain data) | `wallet` | `[{ market:{pubkey,asset,direction,strike,endTs,status,outcome}, status, tokensRaw, costRaw, feeRaw, buys:[{tx,tokensRaw,costRaw,at}] }]`, one entry per market, newest first; `status` ∈ live · touched · resolving · ready · redeemed · expired (built Feature 11) | 400 |
| `GET /stats` | Traction | None | — | `{ users, covers, volumeRaw, feesRaw, payoutsRaw, recent:[{pubkey,asset,direction,strike,endTs,outcome}], updatedAt }` (built Feature 14; amounts as 6-dp strings; real traders only, D-6). **Feature 23 (Dec 4):** adds `reserves: { seededRaw, seededMarkets, atRiskRaw, atRiskMarkets, reclaimedRaw, reclaimedMarkets }`: seed = sum of `markets.seed_usdc` (all markets); at risk = non-internal `covers.tokens` in markets with no outcome yet ($1 each if YES); reclaimed = sum of `markets.reclaimed_usdc` where `reclaim_tx` is set. Same sums as the `evidence` summary line. **Feature 25 (Dec 3):** adds `live: [{pubkey, asset, direction, strike, endTs, covers, tokensRaw}]`: up to 10 markets with status `live`, no outcome and `end_ts` > now + 60 s (BR-14), soonest first; covers/tokens count non-internal covers only (D-6) | — |
| `GET /auth/nonce?wallet=` | One-time nonce to sign | None | `wallet` | `{ nonce, expiresAt }` | 400 |
| `POST /alerts/link-code` | Telegram deep-link code | Wallet signature | `{ wallet, nonce, signature }` | `{ deepLink }` (`https://t.me/<bot>?start=<one-time code>`, valid 10 min; built Feature 20) | 401, 429, 503 `ALERTS_UNAVAILABLE` |
| `GET /alerts/status?wallet=` | Is this wallet linked (added Feature 20) | None | `wallet` | `{ enabled, linked }` | 400 |
| `POST /alerts/unlink` | Turn alerts off (added Feature 20) | Wallet signature | `{ wallet, nonce, signature }` | `{ linked: false }` | 401, 429, 503 |

Rate limits: 60 req/min per IP on GETs; `POST` routes 1 per 30 s per wallet plus 10/min per IP.

**Web server routes (Next.js, same origin as the app):** `GET /api/positions?wallet=` (Feature 6) · `GET /api/prices` → `{SOL,ETH,BTC}` base-unit strings, Pyth if `PYTH_API_KEY` else Phoenix oracle (Feature 9) · `GET /api/quote?market=&tokens=` → `{usdcInRaw, feeRaw, expectedYesRaw, minYesRaw, priceBefore, quotedAt, endTs}`; 409 `MARKET_CLOSED` if resolved or < 60 s left (BR-14), 409 `NO_LIQUIDITY`, 404 `NO_MARKET` (Feature 9) · `POST /api/faucet { wallet }` (Feature 24, **devnet only**, 404 on mainnet) → forwards to the pm-AMM faucet (HACKATHON §5.1) → `{ ok, signature, amount }`; 429 `FAUCET_COOLDOWN` (the faucet's 1 claim per wallet per hour), 400 `BAD_WALLET`, 502 `FAUCET_UNAVAILABLE`. Server-side so the browser needn't call another site and so we can check the address; no keys, no Cushn money. The devnet markets accept only pm-AMM mUSDC `3WQ8…MEWZ`, not Circle's devnet USDC `4zMMC9…ncDU`; Positions reads the wallet's mUSDC and SOL from the markets RPC to decide whether to show the card.

**Blink routes (Feature 22, §13.5b):** `GET /actions.json` → `{ rules }` (`/blink/*` → `/api/actions/cover/*`) · `GET /api/actions/cover/[market]` → the Action card (`type: 'action'`, icon, title, description, label, `links.actions[0]` = one form: `size` radio, `custom` number, `accept` checkbox), or the card with `disabled: true` + `error.message` when buying is paused (fails closed), the market is touched, or < 60 s are left; 404/400/503 `{ message }` · `POST /api/actions/cover/[market]?size=&custom=&accept=` body `{ account }` → `{ type: 'transaction', transaction, message }` or 4xx/5xx `{ message }` · `OPTIONS` → 204. All answers carry open CORS, `X-Action-Version` and `X-Blockchain-Ids`. `/blink/[market]` is Cushn's own page for the card (S-14).

`POST /api/buy-tx` (Feature 10) → an **unsigned** buy-YES transaction for the trader's wallet `{ quote, feeLamports, tx, lastValidBlockHeight }` (`dryRun: true` = checks only). Checks V-02/V-03/V-07/V-09 and E-05 (> 1% above the shown price); the kill switch fails closed. **Bug 11 (Dec 4):** it also asks the worker's `/proof/:market` and refuses a touched market (`MARKET_TOUCHED`, BR-14), a market Cushn doesn't know (`NO_MARKET`) and, if the worker can't be reached, every buy (`BUY_UNAVAILABLE`, fail closed). The wallet only **signs** (`signTransaction`); the app sends the signed tx to the markets cluster itself, because a wallet's own send uses whatever network the wallet is set to. First buy creates the trader's YES/NO token accounts (~0.0015 SOL rent, shown as the network fee). **Fix Dec 2 (found in the Feature 10 test):** pm-AMM liquidity decays over time, so a buy quoted for "now" filled 99.85 of 100 YES a few seconds later. Quotes now price the input for `now + 60 s` (`BUY_GRACE_SECS`) and the on-chain minimum is the full token count, so a buy delivers exactly the promised payout or fails (E-05). BR-13's 1% tolerance now applies to the price check (E-05), not to the number of tokens.

`POST /api/redeem-tx` (Feature 13) → an **unsigned** claim-winnings transaction `{ payoutRaw, tx }` (`dryRun` = checks only); 409 `NOT_RESOLVED` / `NOT_A_WIN` / `NOTHING_TO_REDEEM`. Not blocked by the kill switch (AC-17). The indexer recognises `ClaimWinnings` transactions and marks that wallet's covers `redeemed` (one row carries `redeem_tx`, which is unique). Devnet-only test tool: `pnpm --filter worker dev-touch <market>` marks a live market touched with a proof labelled "manual devnet test"; refuses on mainnet.

**There is no endpoint that moves money.** Buys and redeems are transactions the trader signs and sends straight to Solana.

---

## 13. External services and sponsor integrations

### 13.1 pm-AMM by PREDICT (sponsor — core)
| | |
|---|---|
| Does | AMM for outcome tokens; Cushn's markets live here |
| Why | Required for the bounty; gives day-one liquidity for new strikes |
| Connect | `@pm-amm/sdk`, program `GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y` (devnet = mainnet) — CONFIRMED |
| Send | create (`name`, `durationSecs`/`endTs`, `initialPriceBps`), deposit, swap, resolve, redeem |
| Receive | Market accounts, pool state, tx results |
| Credentials | Market-authority keypair on the worker only |
| If unavailable | Can't trade: kill switch + banner; existing covers resolve once it's back |
| Verified facts | Creator = resolver; resolve after `end_ts` only; no pause; min 300 s; 2% fee split 50/50; redeem 1:1; no audit, single-key upgrade authority — CONFIRMED. **Verified on devnet Dec 1 (Feature 2, from our own code, twice):** create + seed, quote (matches the fill exactly), buy, resolve YES after `end_ts`, redeem 1 YES → 1 mUSDC |
| Unverified | Who may create markets (docs show no restriction — ASSUMED open); rent reclaim on close (Q-2); redemption deadline (Q-4); ~~price impact (Q-3)~~ measured Dec 1, see Q-3 |

### 13.2a Phoenix (judging partner — venue)
| | |
|---|---|
| Does | Fully on-chain perps order book on Solana (crypto, stocks, gold); Solflare's in-wallet perps use it |
| Connect | TypeScript SDK `@ellipsis-labs/rise`: `createPhoenixClient({ apiUrl: "https://perp-api.phoenix.trade", rpcUrl })` → `client.api.traders().getTraderStateSnapshot(authority, { traderPdaIndex: 0 })` — CONFIRMED in docs |
| Also useful | `GET /v1/market/{symbol}/mark-price`; `GET /v1/users/{user}/liquidation-history`; isolated "enhanced" order builders return a **liquidation estimate**; WebSocket `wss://perp-api.phoenix.trade/v1/ws` |
| Credentials | None for public reads |
| Liquidation model | Account-level risk tiers (effective collateral vs maintenance margin). Cross accounts have no single per-position liquidation price → **MVP covers isolated positions and single-position cross accounts** (same calculator; liquidation depends only on that position + the account's cash). Multi-position cross → manual input (BR-01, changed Dec 3). **Dec 3 check:** on a real cross account (leaderboard wallet `551C…9af2`, 22 positions) the calculator gave BNB $962.89 / BTC $105,325 / LIT $5.0407 vs Phoenix's $960.77 / $105,097 / $5.0253 (≤ 0.31%, prices moved between the two reads) |
| Price that liquidates | Phoenix mark price = median(adjusted oracle price, book price, external exchange price). Our touch rule uses Pyth → basis gap; show it (R-3) |
| Region | Not available in the U.S. or sanctioned jurisdictions |
| If unavailable | Positions can't load → manual cover still works (F-15) |
| Day 2 test (Q-13) | **Day 2 test result (Dec 2):** public `GET /v1/trader/state/{authority}` returns the cross account (subaccount 0) and every isolated subaccount (index ≥ 1, max 1 position each, own collateral) in one call; per position `symbol`, `basePositionLots`, `entryPriceUsd`; per subaccount `collateral` and `margin` (effective collateral, maintenance margin). **No liquidation price in the API**: compute it with the Rise SDK margin calculator (binary search for the mark price where the subaccount turns liquidatable; Hawkeye simulation is authoritative). SOL, ETH and BTC markets exist. No devnet mentioned (mainnet read-only, like Jupiter). Not yet run on a real isolated position (no address available; public RPC rate-limited the search) |
| Later | Builder codes (Flight): earn a fee on routed orders → "open Phoenix trade + cover in one tap" (roadmap) |

### 13.2 Jupiter Perps
| | |
|---|---|
| Does | Where traders hold positions |
| Connect | **Built Feature 6 (Dec 2):** derive the wallet's 9 fixed Position PDAs (`["position", wallet, pool, custody, collateralCustody, side]`) and read them in one `getMultipleAccountsInfo` call; decode at the IDL offsets (checked on a real mainnet account). Program `PERPHjGBqRHArX4DySjwM6UJHiR3sWAatqfdBS2qQJu`, pool `5BUwFW4n…Ksq`, custodies from the Jupiter docs and the linked IDL repo |
| Send / receive | Owner pubkey → position accounts |
| Credentials | None (public RPC reads) |
| If unavailable | Positions can't load → manual cover still works (F-15) |
| Unverified | Exact liquidation price formula/field and which oracle triggers liquidation (Q-6, Q-7). **Until answered, Jupiter cards show Cushn's labelled estimate: entry × (1 ∓ collateral ÷ size)**, ignoring fees and borrow interest |

### 13.3 Pyth (Hermes)
| | |
|---|---|
| Does | Price + confidence + publish time, streaming and historical |
| Connect | Hermes client in the worker; feed IDs looked up from Pyth docs (never hard-coded from memory). **Found Dec 2: Hermes now requires a Pyth API key** (`Authorization: Bearer <key>`, base `https://pyth.dourolabs.app/hermes`; the old public `hermes.pyth.network` answers 401). Key from a free Pyth Terminal account; server-side only. Feed IDs (looked up via Hermes `/v2/price_feeds`): SOL `ef0d8b6f…b56d`, ETH `ff61491a…0ace`, BTC `e62df6c8…5b43`. **Decision needed before Feature 12 (Q-16)** |
| If unavailable | Resolver pauses touch detection (E-16), backfills from history when back, alerts admin |

### 13.4 OrbitFlare (sponsor — RPC)
| | |
|---|---|
| Does | RPC + WebSocket subscriptions |
| Connect | URL with key in worker env only; browser uses a public/restricted endpoint |
| Free plan | Developer plan for 7 days from the hackathon start — CONFIRMED; claim via Discord ticket |
| If unavailable / plan expires | Fail over to a second RPC URL in env |

### 13.5 Telegram
Bot token in worker env; users link via deep link with a one-time code (§15). Failure = alerts skipped, logged. **Fallback** if Solflare notifications aren't available.

**Built Feature 20 (Dec 3), Telegram only** (no Solflare notifications access, Q-14). Bot **@cushn_bot**. The worker long-polls `getUpdates` (no webhook, so nothing to expose on Render): `/start <code>` links the wallet the code was issued to (one-time, 10 min, in memory), `/stop` unlinks. Events: touched (resolver, including touches written by `dev-touch`, seen on the next 10 s refresh), settled YES ("ready"), settled NO ("expired"), and "ending soon" (covers of 24 h or more, in the last hour, untouched, once per market per worker run). Sent to linked wallets holding non-internal covers in that market, with their total payout; texts from DESIGN Part E §7. Each send is tried 3 times, then dropped and logged. The token is never logged; Telegram errors are logged without the URL.

### 13.5b Solana Actions / Blink (Feature 22, F-20, added Dec 3)
A Solana Action ([spec](https://solana.com/docs/advanced/actions)) per Cushn market, so a shared link shows a "Buy cover" card in a wallet or Blink client. Written by hand on Next.js route handlers (no `@solana/actions` package: three small JSON shapes and a set of headers).
- **Same buy as the app.** The buy checks and the transaction moved from `/api/buy-tx` into `apps/web/lib/server/buyTx.ts`; both `/api/buy-tx` and the Action call it, so V-02/V-03/V-07/V-09, E-05 and the liquidity check can't drift apart. Cushn still never signs.
- **Exposure limits (Feature 26, Dec 7, BR-07b):** migration `0006_exposure.sql` adds `config.cap_open_side` and `cap_open_total`. Worker `GET /exposure[?asset&direction]` (public, `no-store`) sums open cover per asset + direction and returns `roomTokens`. `prepareBuyTx` (app and Blink) asks it after the touched check and refuses `EXPOSURE_FULL` (409, `extra.room`) or, if unreachable, `BUY_UNAVAILABLE`. The builder reads the same endpoint to shrink the size before quoting.
- **Outside depositors (Feature 27, Dec 7, F-25):** pm-AMM `deposit_liquidity` is permissionless and records an LP position per wallet (PDA `[lp, market, owner]`), so a depositor's money never passes through Cushn. `pm-amm-client` adds `buildDepositTx`, `buildLpClaimTx` (the reclaim steps signed by the depositor), `simulateLpClaim` (claimable USDC from the `Settled: N USDC paid` log) and `lpPositions` (one `getMultipleAccountsInfo` per 100 markets). Worker `GET /lp-markets` lists open markets and ones ended in the last 14 days. Web: `POST /api/deposit-tx` (kill switch, touched/closed, ≥ 2 min left, $1–$1,000, balances), `GET /api/backed?wallet=`, `POST /api/lp-claim-tx` (not blocked by the kill switch). Deposits deepen a market's pool but don't raise the exposure limits yet.
- **Hedge plan (Feature 28, Dec 7, F-26):** `core/hedge.ts` `hedgePlan(markets, prices)`: per untouched market, notional = open × price ÷ |price − strike| (distance floored at 1%), short for `down`, long for `up`, netted per asset, plus `costIf5pctRaw` = 5% of the net. All bigint, 6 dp. Worker `GET /exposure` adds `markets: [{asset, direction, strikeRaw, openRaw}]` (outcome null, status not `touched`, non-internal). S-10 computes the plan in the browser with `/api/prices`. No orders: Jupiter Perps has no devnet, and real orders need mainnet funds and Benjamin's go-ahead.
- **Extra checks on the Blink** (the app does these in the builder, a card can't): the per-length cap (BR-07: 500 for ≤ 24 h, 200 for 7d/30d, from the worker's `startTs`/`endTs`), the 1,000-per-wallet-per-market cap (from the wallet's YES balance on chain), and touched markets are refused (`status` from the worker's `/proof/:pubkey`).
- **Risk disclosure (F-17, BR-17).** The app stores acceptance in the browser; a wallet card can't, so the card has a **required** tick box on every buy, and the POST refuses without it before anything is built.
- **Price (E-05).** Each size option's value carries the cost shown on the card (`100:3120000`); the POST refuses if the price is now > 1% higher. A custom amount has no shown price, so only the on-chain minimum (full token count) protects it.
- **Sharing (changed Dec 3, during the Feature 22 test).** The first build shared a dial.to link, but dial.to (Dialect's Blink viewer) was paused by its owner during the test, so the Blink could not be bought anywhere. Decision (Benjamin, Dec 3): Cushn shows its own Action at **`/blink/<market>`** (S-14, public page). It reads `GET /api/actions/cover/<market>` and buys through `POST` on the same Action, so the Action endpoint is exercised end to end. S-08 "Share as Blink" shares `<origin>/blink/<market>`. `/actions.json` maps that path to the Action, so Blink clients (wallets, dial.to when it's up) can still show the card; X shows it inside a post only for domains in Dialect's Actions registry (mainnet; a Feature 19 task).
- **Network.** On S-14 the wallet only **signs**; Cushn sends the transaction to the markets cluster, like the app (§12), so the wallet's own network setting doesn't matter. In a third-party Blink client the wallet signs **and sends**, so it must be on the markets' network.

### 13.6 Solflare (judging partner — wallet surface)
| | |
|---|---|
| Wallet connect | Standard Solana wallet adapter (already planned) |
| Browse deeplink | `https://solflare.com/ul/v1/browse/<url-encoded Cushn URL>?ref=<url-encoded Cushn origin>` — opens Cushn in Solflare's in-app browser. Shown as "Open in Solflare" on mobile S-01 when not already inside a wallet browser — CONFIRMED format |
| Phantom browse deeplink | `https://phantom.com/ul/browse/<url-encoded Cushn URL>?ref=<url-encoded Cushn origin>` (docs.phantom.com › Deeplinks › Browse, checked Dec 3). With Solflare's, shown in S-02 when a phone browser has no wallet (iPhone Safari/Chrome can't connect directly) — added Dec 3 |
| Notifications | Wallet Notification Center; **unicast** to one subscribed public key, topic **Transactional**; payload title, body, icon, platform, topic, target public key (+ optional image/action URL). Auth, endpoint and subscription flow **not public** → request access (Q-14). If granted, Alerts module sends touch/ready/expired here in addition to Telegram |
| In-app browser | Must pass Design QA (Solflare is a judge) |

### 13.7 Phantom in-app browser
World ships inside Phantom, so Cushn must also work in Phantom's in-app browser (no pop-ups, same-tab links). Design QA Must.

### 13.8 World (judging partner — design input only)
No public developer API found (Dec 1), so **no integration** — a token mention would hurt more than help. What we take from it: binary $0–$1 markets and short crypto markets (we match), automatic payouts (we need one tap — pm-AMM redemption needs the holder's signature; alert + one-tap redeem), automated trusted resolution (World uses Chainlink; ours is Pyth + public proof pages). Optional: ask the World team about an API (Q-15).

---

## 14. Main system workflows

### 14.1 Buy cover (main journey, UF-02)

```mermaid
sequenceDiagram
  actor T as Trader
  participant UI as Web app
  participant J as Jupiter (mainnet)
  participant API as Worker API
  participant K as Keeper
  participant AMM as pm-AMM
  T->>UI: Connect wallet
  UI->>J: read positions (perps-adapter)
  J-->>UI: SOL long, liq 143.20, margin 100
  T->>UI: Tap "Cover"
  UI->>UI: core.pickStrike + core.size
  UI->>API: GET /markets?asset=SOL&direction=down
  alt market exists
    API-->>UI: pubkey
  else no market at that strike + expiry
    UI->>API: POST /markets/request (signed)
    API->>K: get-or-create
    K->>AMM: createMarket + deposit seed
    K-->>API: pubkey
    API-->>UI: ready, pubkey
  end
  UI->>UI: GET /api/quote (server route reads the pool)
  UI->>AMM: (server) read market account
  AMM-->>UI: cost + fee
  T->>UI: Review → Confirm
  UI->>T: wallet signature request
  T-->>UI: signed
  UI->>AMM: send buy tx
  AMM-->>UI: confirmed
  Note over API: Indexer records the buy → appears in My covers
```

| Step | Frontend | Request | Backend | External | User sees | On failure |
|---|---|---|---|---|---|---|
| Connect | Wallet adapter | — | — | Wallet | Address chip | E-01, E-03 |
| Positions | perps-adapter | RPC reads | — | Jupiter | Position cards | E-10, empty state |
| Market | — | `GET /markets` / `POST /markets/request` | API, keeper | pm-AMM | Builder with quote | E-09, E-12, E-14 |
| Quote | `GET /api/quote` (web server route using pm-amm-client; **changed Dec 2, Feature 9**: the SDK needs Node-only code, and this keeps RPC keys off the browser) | RPC reads | Next.js server | pm-AMM | Cost, fee, payout time | E-05 |
| Buy | Build tx | Wallet sign + send | — | pm-AMM | S-06 success | E-01, E-02, E-04, E-07 |
| Record | — | — | Indexer | RPC | Cover in My covers ≤ 10 s | Re-index |

### 14.2 Touch, resolve, redeem (UF-05, UF-06)

```mermaid
sequenceDiagram
  participant P as Pyth
  participant R as Resolver
  participant DB as Postgres
  participant AMM as pm-AMM
  participant A as Alerts
  actor T as Trader
  P-->>R: SOL 143.48 ± 0.06 @ 17:41:07
  R->>R: BR-10 checks (≤ strike, conf ≤ 0.5%, age ≤ 10 s, before end_ts)
  R->>DB: status = touched, store proof
  R->>A: market:touched → Telegram
  Note over R: (optional) keeper buys YES to limit pool drain (R-1)
  R->>R: wait for end_ts
  R->>AMM: read market (still unresolved?)
  R->>AMM: resolveMarket(yes)
  R->>DB: status = resolved, outcome = yes
  T->>AMM: redeem 100 YES (signed in web app)
  AMM-->>T: 100 USDC
```

### 14.3 Market lifecycle

```mermaid
stateDiagram-v2
  [*] --> Created: keeper createMarket
  Created --> Live: deposit seed
  Live --> Touched: qualifying Pyth update (off-chain state)
  Live --> Expired: end_ts, no touch
  Touched --> Resolved_YES: after end_ts
  Expired --> Resolved_NO
  Resolved_YES --> Reclaimed: keeper claims leftover (D-12)
  Resolved_NO --> Reclaimed
  Reclaimed --> [*]: traders redeem 1:1 at any time
```

---

## 15. Authentication and authorization

| Who | How they prove identity | Can do |
|---|---|---|
| Visitor | Nothing | Read public pages and GET endpoints |
| Trader | Wallet signatures (transactions; and signed messages for POST endpoints) | Buy/redeem with own funds; request markets; link Telegram |
| Keeper/resolver | Market-authority keypair on the worker | Create, seed, resolve Cushn markets |
| Admin | Shell access to the worker host | Kill switch and caps via CLI |

**Signed requests (RECOMMENDATION).** `POST /markets/request` and `POST /alerts/link-code` require: `GET /auth/nonce` → wallet signs `"Cushn request: <nonce>"` → server verifies the ed25519 signature against the wallet pubkey and that the nonce is unused and < 5 min old. This stops anyone linking Telegram to someone else's wallet and makes spam cost a signature.

No sessions, cookies or passwords. Nothing expires except nonces. **Built Feature 8:** nonces are kept in the worker's memory (single process; a restart only means asking for a new one); the signature is checked before the per-wallet rate limit, so nobody can use up another wallet's limit.

---

## 16. Security and privacy

### 16.1 Secrets

| Secret | Lives in | Never in |
|---|---|---|
| Market-authority keypair | Worker host secret (path or base58 env) | Repo, frontend, logs |
| Treasury wallet (tops up authority) | Offline / hardware wallet | Anywhere on servers |
| RPC URL with key | Worker env | Frontend bundle |
| `DATABASE_URL` | Worker env | Frontend, logs |
| `TELEGRAM_BOT_TOKEN` | Worker env | Frontend, logs |

`.gitignore` and the pre-push checks in `HACKATHON.md` §7 apply. A leaked secret = rotate immediately, move funds, clean Git history.

### 16.2 Threats and controls

| Threat | Control |
|---|---|
| Server holds user funds | It doesn't — non-custodial by design |
| Authority key stolen | Holds only a few days of rent + seed; treasury offline; low-balance alerts |
| Wrong or dishonest resolution | Deterministic BR-10 rules; public proof per market; on-chain state check before resolving |
| Price manipulation | Major assets only (SOL/ETH/BTC); confidence and staleness filters |
| Post-touch pool drain (R-1) | Short expiries, small seeds, keeper buy-on-touch, per-cover caps |
| Spam market requests | Signed requests, rate limits, strike/expiry grid validation |
| Telegram link hijack | Signed nonce |
| Input injection | Typed validation on every API input; parameterised SQL via Drizzle |
| Error leakage | Users get short messages (E-codes); stack traces only in server logs |
| Fake traction | `is_internal` flag; stats exclude Cushn wallets |
| Dependency compromise | Lockfile, `pnpm audit` in CI, pinned SDK |
| Unaudited protocol | Caps + disclosure (F-17) |

### 16.3 Must be done before the final demo
1. No secrets in repo or history (scan).
2. Signed requests + rate limits live.
3. Kill switch tested on mainnet.
4. Caps enforced in UI and keeper.
5. Disclosure shown before first purchase.
6. `is_internal` tagging verified on the stats page.

---

## 17. Error handling and reliability

- **User-facing errors:** E-01–E-16 in `PRODUCT.md Part C` §6 — short, says whether funds moved.
- **Developer errors:** structured JSON logs with `marketPubkey`, `tx`, `slot`, error code and program logs.

| Failure | Handling |
|---|---|
| Invalid input | Rejected at field level (web) and again at the API (400) |
| Unauthorised request | 401; nothing changes |
| Network / RPC failure | Retries with backoff; failover RPC; offline banner |
| DB failure | API serves cached stats with timestamp; proof falls back to on-chain read |
| External API failure | Pyth: pause + backfill; Telegram: skip; Jupiter: manual cover |
| Timeouts | Market creation > 30 s → E-09; tx confirmation > 60 s → E-07 with fresh blockhash |
| Duplicate submissions | Confirm button disabled while signing; unique tx-signature constraints; unique market key |
| Empty results | Empty states S-03, S-07, S-10 |
| Interrupted operations | Worker restart → backfill; trader refresh mid-tx → S-06 checks the signature status |

States for every data view: loading (skeleton), success, empty, error (`DESIGN.md Part B` §7).

---

## 18. Performance considerations

| Area | Approach for the MVP | Later |
|---|---|---|
| Page load | Static/SSR public pages; code-split builder | Edge caching |
| Quotes | Read pool state directly; 5 s refresh only while builder is open | — |
| API | Indexed queries; cache `/stats` 10 s | Redis |
| RPC usage | Subscriptions instead of polling in the indexer | Geyser streams |
| Market count | **The main cost driver — see D-1** | — |
| Free tiers | Worker must not sleep (choose a plan that stays awake) | Paid plan |

Expected hackathon load: tens of users, hundreds of covers. No horizontal scaling needed.

---

## 19. Deployment and infrastructure

### 19.1 Environments

| Env | Positions read from | Markets / trades on | Collateral | Purpose |
|---|---|---|---|---|
| Local dev | **Mainnet** (read-only) | Devnet | mUSDC `3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ` | Build + test |
| Demo / staging | Mainnet (read-only) | Devnet | mUSDC | Judges can try without money |
| Production | Mainnet | Mainnet | USDC | Real traction (Feature 19) |

Because Jupiter Perps has no devnet (ASSUMED), dev and staging read real positions but trade cover on devnet (D-4). Manual cover (F-15) covers testers with no mainnet position.

**Going to production (Feature 19, added Dec 3):** production uses its **own database**. The `config` table holds one row, and `markets` has no cluster column, so a mainnet worker must never share the devnet database. `pnpm --filter worker preflight` is a read-only check run with the production settings before `ALLOW_MAINNET_KEEPER=yes`. It checks that the RPC answers and serves transaction history, that the Pyth RPC answers, that the database is reachable and set up for this cluster, the limits, the kill switch, the keeper switch, and that the keeper's SOL and USDC are enough to seed at least one market. Any FAIL means not ready. `pnpm --filter worker evidence` writes `evidence/<cluster>-<date>/` (`summary.md`, `markets.csv`, `covers.csv`, `stats.json`) with an Explorer link for every signature. Its totals use the same rule as `/stats` (internal wallets excluded).

### 19.2 Environment variables (names only — values never in docs)

```
# web (public — no secrets allowed)
NEXT_PUBLIC_MARKETS_CLUSTER=devnet|mainnet-beta
NEXT_PUBLIC_MARKETS_RPC_URL=
NEXT_PUBLIC_WORKER_URL=
NEXT_PUBLIC_PM_AMM_PROGRAM_ID=GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y
NEXT_PUBLIC_USDC_MINT=

# worker / Next.js server routes (secret — never NEXT_PUBLIC_)
POSITIONS_RPC_URL=            # mainnet RPC for reading positions (OrbitFlare when claimed); /api/positions
PYTH_API_KEY=                 # optional Pyth Hermes key (paid-only since Dec 2026); without it prices come from Pyth's on-chain accounts
PYTH_RPC_URL=                 # Solana mainnet RPC for Pyth price accounts (default: RPC_URL on mainnet, else public mainnet RPC)
MARKETS_CLUSTER=
RPC_URL=                      # cluster RPC for markets, indexer and keeper; must serve transaction history (getSignaturesForAddress). Dec 3: OrbitFlare devnet does not ("Transaction history is not available from this node"), and the public devnet RPC rate-limits Render's shared IP (429) → use Helius (devnet.helius-rpc.com / mainnet.helius-rpc.com)
RPC_URL_FALLBACK=
DATABASE_URL=
AUTHORITY_KEYPAIR=            # keypair JSON ("[1,2,...]", how it's pasted into Render) or a file path; never committed. Unset → keeper off
ALLOW_MAINNET_KEEPER=         # must be "yes" before the keeper creates markets on mainnet (real money; Feature 19 only)
INTERNAL_WALLETS=             # comma-separated pubkeys excluded from stats
TELEGRAM_BOT_TOKEN=           # Feature 20: bot token from @BotFather (secret). Unset → alerts off. Set it in ONE place only (Render): two workers polling the same bot make Telegram refuse one (409)
PUBLIC_APP_URL=               # web app address for links in alerts (default: first ALLOWED_ORIGINS entry that isn't localhost; bug 10)
PYTH_HERMES_URL=
```

### 19.3 Build and deploy

| Piece | Host | Deploy |
|---|---|---|
| Web | Vercel | Push to `main` → production; PRs → preview URLs. **Project settings (Dec 1):** Root Directory `apps/web`, Framework Preset Next.js, build/output/install on defaults. Without these Vercel builds as a static site and fails with `STATIC_BUILD_NO_OUT_DIR`. Live: https://cushn-web-6euh.vercel.app |
| Worker | **Render, free Web Service** (decision Dec 2) | Build `corepack enable && pnpm install --frozen-lockfile`, start `pnpm --filter worker start`; health check `/health`. Free services sleep after ~15 min idle, so a free uptime pinger (UptimeRobot / cron-job.org) calls `/health` every 5 min (R-11; UptimeRobot, set up Dec 2). Live: https://cushn-worker.onrender.com |
| DB | **Neon** (decision Dec 2) | Plain SQL migrations (`packages/db/migrations/*.sql`, copied from §11.3) run on every worker start, once each (`_migrations` table); Drizzle schema mirrors them for typed queries. Tests use PGlite (in-memory Postgres) |
| CI | GitHub Actions | install → lint → typecheck → test → build on every push |

Rollback: redeploy the previous commit on Vercel/Railway; migrations are additive only during the hackathon. Recovery: re-index script rebuilds the DB from chain.

---

## 20. Testing strategy

| Level | Tool | What | Examples |
|---|---|---|---|
| Unit | Vitest | `core` maths (100%), validators, BR-10 filter | AC-03, AC-12, worked example |
| Integration | Vitest + devnet | pm-amm-client full cycle; keeper get-or-create; resolver touch/no-touch | AC-06, AC-07, AC-08, AC-15 |
| API | Vitest + Fastify inject | Every endpoint incl. 400/401/423/429 | `/markets/request` signature + rate limit |
| Database | Vitest + test DB | Migrations on empty DB; unique constraints; stats view excludes internal | AC-11 |
| End-to-end | Playwright (wallet stubbed) | Main journey on desktop and 375 px | UF-02, UF-06 |
| Manual journey | Me, per `BUILD.md Part B` | Real wallet on devnet, then mainnet | Every feature |
| Forms | Playwright + manual | Manual cover inputs (empty, letters, wrong side, huge) | V-10, V-11 |
| Mobile | My phone + Lighthouse | Phantom/Solflare in-app browsers, portrait/landscape | Lighthouse ≥ 90 |
| Accessibility | axe in Playwright + manual keyboard pass | WCAG 2.2 AA | `DESIGN.md Part F` |
| Security | Secret scan, `pnpm audit`, review checklist | Before every push + before submission | §16.3 |
| Performance | Lighthouse, API timing logs | Quote ≤ 1 s, touch ≤ 2 s | §4.3 |

**Feature acceptance** = the "Done when" in `BUILD.md Part A` + its AC-IDs pass + my hands-on approval (`BUILD.md Part B`).

---

## 21. Technical risks and limitations

| ID | Risk | Impact | Mitigation |
|---|---|---|---|
| R-1 | After a touch the market keeps trading until `end_ts`; anyone can buy near-certain YES cheaply | Seed liquidity lost | Short expiries, small seeds, keeper buy-on-touch, ask pm-AMM team (Q-1) |
| R-2 | Payout only after `end_ts` | A trader liquidated early waits | Default short lengths; show payout time everywhere |
| R-3 | Basis risk: strike ≠ exact liquidation price; Jupiter may use a different oracle; Phoenix liquidates on its own mark price (oracle + book + external) and at account level | Cover misses or overpays | Strike at/above liq; isolated Phoenix positions only; show the gap; resolve from the same source later if possible (Q-6) |
| R-14 | Pyth Hermes needs a (paid) API key (found Dec 2); the resolver's touch rule (BR-10) depends on Pyth | A wick shorter than the on-chain update gap (seconds to ~1 min) can be missed | Resolved with Q-16 B (on-chain accounts); risk stated on the proof page (age ≤ 90 s) and in the FAQ's risks. No price history on-chain, so a mainnet coverage gap blocks automatic NO (E-16) — UptimeRobot keeps the worker awake |
| R-15 | Phoenix Rise SDK 0.11.1's data loaders expect older API shapes than the live API (found Dec 2) | Positions break on an SDK/API change | Cushn fetches Phoenix data itself and uses only the SDK's pure margin maths; unit tests pin the shapes |
| R-13 | Phoenix test fails (no usable position/liq data) | Lose the Phoenix/Solflare story | Jupiter stays first venue; Phoenix moves to roadmap in the pitch; Solflare link + browser testing still ship |
| R-4 | pm-AMM unaudited, single upgrade key | Protocol risk | Caps, disclosure |
| R-5 | Centralised resolution | Trust | Public proofs, deterministic rules |
| R-6 | Worker downtime | Missed touches | Backfill from Pyth history on boot |
| R-7 | Hackathon rules unclear | Compliance | Questions sent (Q-8–Q-11) |
| R-8 | Market count cost (v0.2 ladder ≈ 930 markets/day) | Budget blown | Solved by D-1: ≤ 10 new markets/day on mainnet |
| R-9 | Thin seed → high price impact on 100-token buys | Cover looks expensive | **Confirmed Dec 1 (Q-3):** at $20 seed, 100 YES costs $81.63 (16× fair at 5%). Needs a decision on seed size / cover cap / budget before Feature 8 |
| R-10 | Liquidation price computed wrong | Wrong strike suggested | Cross-check with jup.ag in Feature 6; show user the liq price to confirm |
| R-11 | Free-tier worker sleeps | Missed touches | Render free + uptime pinger every 5 min (Dec 2); resolver backfills from price history on wake (R-6). Upgrade to an always-on plan if pings prove unreliable |
| R-12 | Deadline: too many features | Unfinished demo | Cut line in `BUILD.md Part A` |

---

## 22. Technical decisions and trade-offs

### D-1 · Demand-driven markets on a fixed grid — **APPROVED (Nov 17)**

**Problem found in review.** The v0.2 design kept every rung always live. Counting it out:

1. Live at once: 3 assets × 2 directions × 3 always-live lengths × 5 rungs = **90 markets**.
2. Seed: 90 × $25–$50 = **$2,250–$4,500** locked.
3. Daily markets created by rolling:
   - 1h: 30 rung-slots × 24 per day = 720
   - 4h: 30 × 6 = 180
   - 24h: 30 × 1 = 30
   - Total **930 markets/day**
4. Rent: 930 × ~0.05 SOL ≈ **46.5 SOL/day** (unless rent can be reclaimed — Q-2).

That's far beyond a hackathon budget, and most of those markets would never get a trade.

**Proposal.**
- **Fixed expiry schedule:** markets end at set clock times — 5m and 15m on the matching UTC boundary, 1h on the hour, 4h at 00/04/08/12/16/20 UTC, 24h at 00:00 UTC, 7d on Mondays 00:00 UTC, 30d on the 1st of the month. A trader's chosen length maps to the **next scheduled expiry at least that far away** (e.g. "1h" at 14:20 → 16:00 expiry). Traders choosing similar covers share a market.
- **Fixed strike grid:** SOL every $0.50, ETH every $5, BTC every $50 (same rounding as BR-03). The suggested strike is the nearest grid level at or above the liquidation price (long) / at or below (short).
- **Created on first request:** a market for (asset, direction, strike, expiry) is created the first time a trader asks for it, then reused by everyone (unique key in §11.3).
- **Cushn pays rent and seed** for the hackathon (no creation fee for traders), with a daily cap on new markets in `config`: **10/day on mainnet, 5/day on devnet** (devnet changed from 50 on Dec 2 with the $500 devnet seed, Q-3); at most 2 open 7d/30d markets on mainnet.

**Cost check:** 10 markets/day × 0.05 SOL = **0.5 SOL/day maximum** on mainnet, and only when real traders show up. Seed per market is partly returned to the LP as liquidity winds down (pm-AMM design), so it isn't all lost.

**Starting price (decision Dec 2, option A).** A new market starts at the chance that price touches the strike before the end: `P = 2 · N(−|ln(strike/price)| / (σ·√T))`, σ = yearly volatility per asset (SOL 80%, ETH 60%, BTC 50%, stored in `config`), T = years to the end, clamped to 1%–99%. Example: SOL $140, strike $135: 24 h → ~38%; 1 h → 1% (floor). The volatility values are a Dec 2 proposal, not measured; adjust in `config`.

**Trade-offs:** the first trader on a new strike waits for creation (≤ 30 s); expiries are less flexible (a "1h" cover may last 1h–2h). Benefit: cost scales with real demand, and every market has a reason to exist.

**Applied (Nov 17):** BR-03, BR-05, BR-06, BR-09, V-12, E-09, AC-06, AC-14, AC-15 in `PRODUCT.md Part C`; UF-04 in `PRODUCT.md Part B`; S-04 and C-08 in the design docs; DP-4 in `TDD.md Appendix A`; Features 8 and 17 merged in `BUILD.md Part A`.

### D-2 · No custom Solana program (was ADR-001) — CONFIRMED decision
Compose pm-AMM + Jupiter from client and worker. Avoids holding funds in unaudited code. Trade-off: opening the perp and buying cover are separate transactions.

### D-3 · Touch markets as named binary markets resolved from Pyth (ADR-002)
The pm-AMM has no touch type, but the creator resolves. Trade-off: trust rests on Cushn → public proofs.

### D-4 · Dual-cluster development — RECOMMENDATION
Read positions from mainnet, trade cover on devnet until Feature 19. Alternative (mock positions) would hide real-data bugs. Trade-off: two RPC configs.

### D-5 · Modular monolith, one worker (ADR-004)
Simple to run. Trade-off: single point of failure → auto-restart + backfill.

### D-6 · Stats exclude Cushn's own wallets — RECOMMENDATION
Judges score real traction; counting our own buys would be misleading. `INTERNAL_WALLETS` env + `is_internal` column.

### D-7 · Signed POST requests, CLI-only admin — RECOMMENDATION
Proves wallet ownership without accounts; no admin surface on the internet.

### D-8 · Mobile-first PWA (ADR-007)
One codebase, no app-store review. Trade-off: some native features wait.

### D-10 · Phoenix as a venue (judging partner) — APPROVED (Dec 1); **Phoenix first, Jupiter second — approved Dec 2**

**Decision (Dec 2):** after the Day 2 test (Q-13), Benjamin approved Phoenix as the first venue with Jupiter as the fallback. Fallback rule: if the SDK liquidation estimate fails on a real isolated position in Feature 6, Jupiter goes first (R-13).

Add a Phoenix adapter using `@ellipsis-labs/rise`. **Day 2 test:** read a wallet's isolated Phoenix position (size, entry, margin, liquidation estimate). If it works → Phoenix first, Jupiter second. If not → Jupiter first, Phoenix on the roadmap. Reason: Phoenix and Solflare (two of three judges) are linked through Phoenix perps. Trade-off: +1–2 h test; account-level liquidation limits us to isolated positions.

### D-11 · Solflare wallet surface — APPROVED (Dec 1)
"Open in Solflare" browse deeplink + Solflare/Phantom in-app browser as Design QA Must + Solflare notifications **if** access is granted (Telegram otherwise). No custom Solflare SDK needed (wallet adapter covers it). World: design input only (§13.8), no integration.

### D-12 · Reclaim the seed after resolution — APPROVED (Dec 3)
The keeper's seed is the money that pays winners; whatever is left in the pool after resolution belongs to the keeper as LP. pm-AMM refuses `withdraw_liquidity` once a market is resolved (`MarketAlreadyResolved`, checked by simulation on devnet), but allows `claim_lp_residuals` at any time. So after each market resolves, the resolver sends one transaction: `claim_lp_residuals` (pool's YES+NO to the keeper) + `claim_winnings` (winning side → USDC, rest burned). It is simulated first, so a failure costs nothing; at most 3 per tick; a failed or foreign market is logged once and retried after a restart. Stored as `markets.reclaim_tx` / `reclaimed_usdc` (migration 0005). Traders' tokens stay fully backed (devnet check, Dec 3: after the reclaim the touched market still held 522.62 USDC for 522.62 YES). Without this, every market's seed stays locked and the mainnet budget lasts only a few markets.

### D-9 · Postgres as index, chain as truth (ADR-005)
Fast pages; rebuildable. Trade-off: migrations and a re-index script.

---

## 23. Implementation dependencies

Maps this design to `BUILD.md Part A` features.

| Feature | Needs from this TDD | Blocked by |
|---|---|---|
| 0 Setup | §7 tools, §19.2 env names | — |
| 1 Skeleton | §5.1 layout, §9.1 routes, §19.3 CI | 0 |
| 2 pm-AMM script | §13.1 | Devnet SOL + mUSDC; answers Q-2, Q-3 measured here |
| 3 core | §8, BR-03/04/05/07/08/15 (grid + expiry schedule) | 1 |
| 4 UI kit | `DESIGN.md Part B`, `DESIGN.md Part A` | 1 |
| 5 Wallet | §9, §15 | 4 |
| 6 Positions | §13.2a, §13.2, D-4, D-10 | Day 2 Phoenix test (Q-13); Q-6/Q-7 |
| 7 DB + worker | §10, §11, §12 (`/health`, `/config`) | 1 |
| 8 Keeper (get-or-create) | §10, D-1 | 2, 7 |
| 9 Builder | §9, §14.1 | 3, 6, 8 |
| 10 Buy | §14.1. **Requirement found in Feature 2 (Dec 2):** pm-AMM liquidity decays every second, so a buy that lands a few seconds after its quote gets slightly fewer YES (99.89 instead of 100 on Benjamin's PC). The buy must guarantee **≥ N tokens** (quote a few seconds ahead and/or add a small input buffer, minOutput = N) so "100 cover = $100" holds | 9 |
| 11 Indexer + covers | §10, §11 | 7, 10 |
| 12 Resolver + proof | §13.3, §14.2 | 8, 11 |
| 13 Redeem | §14.2 | 12 |
| 14 Stats | §11.3 view, D-6 | 11 |
| 15 Kill switch | §10 admin, D-7 | 7, 9 |
| 16 Manual cover | §9.1 | 9 |
| 17 On-demand | Merged into 8 (D-1) | — |
| 18 PWA polish | §9.3 | 1–14 |
| 19 Mainnet | §16.3, §19.1 | All Musts; **your approval to spend** |
| 20 Alerts (Solflare notifications or Telegram) | §13.5, §13.6, §15 | 12; Solflare access (Q-14) |

---

## 24. Open questions and items needing confirmation

### 24.1 Decisions (all approved by Benjamin, Nov 17)
| # | Decision | Result |
|---|---|---|
| A-1 | D-1 demand-driven markets, fixed grid, Cushn pays rent | ✅ Approved |
| A-2 | D-4 mainnet positions + devnet cover during development | ✅ Approved |
| A-3 | D-6 exclude own wallets from stats | ✅ Approved |
| A-4 | D-7 signed POST requests, CLI-only admin | ✅ Approved |
| A-5 | Mainnet budget | ✅ **2 SOL + $400 USDC** (calculation below) |

**A-5 budget calculation** (3-day mainnet window, build days 5–7)
1. Rent: 10 new markets/day × 0.05 SOL × 3 days = **1.5 SOL**
2. Tx fees, priority fees, buffer: **0.5 SOL** → total **2 SOL**
3. Seed per market: **$20** → up to 10 × $20 = $200 on day 1
4. Days 2 and 3: another $200/day goes in, but expired markets hand back part of their seed (pm-AMM LPs keep roughly half in expectation) → about $100 net new per day
5. Seed total ≈ $200 + $100 + $100 = **$400 USDC**, which also covers the 2 long-expiry markets ($40) and the keeper's buy-on-touch
6. Check after Feature 2: if a 100-YES buy moves the price too much at $20 seed (Q-3), raise the seed and lower the daily cap so the total stays ≈ $400. **Result (Dec 1): it does: 100 YES costs 16× fair at $20 seed. Budget and seed decision pending; see Q-3.**

### 24.2 Need answers from outside
| # | Question | Ask | Affects |
|---|---|---|---|
| Q-1 | Can a market resolve early or stop swaps after the outcome is known? | @mathis_btc / GitHub issue | R-1, R-2 |
| Q-2 | Can market accounts be closed to reclaim rent after resolution? | @mathis_btc | D-1 cost |
| Q-3 | Price impact of a 100-YES buy at $25/$50 seed? | ✅ **Measured Dec 1** (`pnpm --filter pm-amm-client measure`, fresh 1h markets, fee included): 100 YES at 5% start (fair $5.10) costs $81.63 at $20 seed · $51.60 at $50 · $23.80 at $100 · $11.86 at $200 · $7.20 at $500 · $6.06 at $1,000. At 10% start (fair $10.20): $81.63 · $52.50 · $28.85 · $17.92 · $12.86 · $11.46. $20/$25/$50 are real devnet markets; larger seeds are scaled from the real $20 market (checked against the real ones: ≤ 0.11% off). **The approved $20 seed is too thin. Decision pending (Benjamin) before Feature 8: deeper/fewer markets, smaller cover cap, bigger budget, or a mix** **Decided Dec 2 (devnet):** option B: seed **$500** per devnet market, **5 new markets/day** (100 YES at a 5% start ≈ 1.4× fair). Mainnet seed and cap stay open until Feature 19; they're settings in `config`, not code. | Seed size, R-9, §24.1 |
| Q-4 | Is there a redemption deadline? | @mathis_btc | BR-12 |
| Q-5 | Any limit on markets per creator? | @mathis_btc | D-1 |
| Q-6 | Which oracle triggers Jupiter liquidations? | Jupiter dev Discord | R-3, BR-10 |
| Q-7 | Where is the liquidation price — account field, formula, or Jupiter perps API? | Jupiter docs / Discord | F-02, R-10 |
| Q-8 | Hackathon start time, deadline time + timezone | ✅ Live Dec 1; deadline Dec 8, 4:00 PM ET | Plan |
| Q-9 | Solo entries allowed? | ✅ Yes | Plan |
| Q-10 | AI-use policy? | Not addressed — disclose in README | README disclosure |
| Q-11 | Code written before the start allowed? | ✅ No; build during the event, disclose open-source parts | Plan |
| Q-12 | Does Jupiter Perps have a devnet deployment? | Jupiter Discord | D-4 |
| Q-13 | Does Phoenix's trader snapshot give per-position size, entry, margin and a liquidation estimate for isolated positions? Is there a Phoenix devnet? | ✅ Mostly answered Dec 2 (see §13.2a): size/entry/margin yes; liquidation price computed via the SDK margin calculator; no devnet. **Still open after Feature 6 (approved Dec 2, option A):** compare Cushn's liquidation price with phoenix.trade on a real isolated position (first real position or a tester's, by Feature 19) | D-10 |
| Q-14 | How does an app get Solflare Notifications access (auth, endpoint, user opt-in)? | Email Solflare | D-11, F-11 |
| Q-15 | Does World have a developer API or partner program? | World team on X | §13.8 |
| Q-16 | Resolver price source now that Hermes needs a key: free Pyth Terminal key, or Pyth's on-chain price accounts? | ✅ **Decided Dec 2: B, Pyth's on-chain price accounts** (Benjamin first chose A, then found Pyth API keys are paid-only and Pyth isn't a hackathon partner). Read from Solana mainnet every 2 s; the freshest of 8 shard accounts per feed (Dec 2: SOL shard 0, ETH/BTC shard 7; updates every few seconds to ~1 min). BR-10 age limit 90 s for this source. Hermes (`PYTH_API_KEY`) stays supported if a key is ever available | BR-10, Feature 12, R-14 |

---

## 25. References

| Topic | Link |
|---|---|
| Hackathon page | https://hackathons.solana.com/hackathons/perps-and-prediction-markets |
| Hackathon rules ("How it works") | https://hackathons.solana.com/how-it-works |
| pm-AMM site | https://predict-pm-amm.dev |
| pm-AMM builder kit | https://predict-pm-amm.dev/hackathon.md |
| pm-AMM agent reference | https://predict-pm-amm.dev/llms.txt |
| pm-AMM repo + API reference | https://github.com/sparkfun-labs/pm-amm (`doc/api-reference.md`) |
| Phoenix docs index | https://docs.phoenix.trade/llms.txt |
| Phoenix Rise SDK | https://docs.phoenix.trade/sdk/rise.md |
| Phoenix API (OpenAPI) | https://docs.phoenix.trade/openapi/phoenix-public-api.json |
| Phoenix liquidations / mark price | https://docs.phoenix.trade/phoenix/margin-and-risk/liquidations.md · …/mark-price.md |
| Phoenix builder codes | https://docs.phoenix.trade/builder-codes.md |
| Solflare docs index | https://docs.solflare.com/solflare/llms.txt |
| Solflare browse deeplink | https://docs.solflare.com/solflare/technical/deeplinks/other-methods/browse |
| Solflare notifications | https://docs.solflare.com/solflare/technical/solflare-notifications.md |
| Jupiter Perps docs | https://docs.jup.ag/user-docs/trade/perps |
| Jupiter position account | https://developers.jup.ag/docs/perps/position-account |
| Jupiter TS samples | https://github.com/julianfssen/jupiter-perps-anchor-idl-parsing |
| Pyth docs | https://docs.pyth.network |
| OrbitFlare docs | https://docs.orbitflare.com |
| Solana CLI install | https://docs.anza.xyz/cli/install |

---

## Appendix A — Data flow

> Source: formerly `TDD.md Appendix A`

> Owner: Business analyst + software architect · Related: [04 SRS](PRODUCT.md#part-c--software-requirements-srs) (rules, errors) · [TDD](#) (schema §8, API §9) · [02 UX](PRODUCT.md#part-b--ux-design) (flows)
>
> Home document for `DP-` (process) and `DS-` (data store) IDs.

---


---

### 1. External entities

| ID | Entity | Gives Cushn | Gets from Cushn |
|---|---|---|---|
| X-1 | Trader (wallet) | Public key, signatures, manual inputs | Positions view, quotes, unsigned transactions |
| X-2 | Jupiter Perps program | Position accounts (entry, size, collateral, side) | — (read only) |
| X-3 | pm-AMM program | Pool state, market accounts, tx results | Create / deposit / buy / resolve / redeem instructions |
| X-4 | Pyth (Hermes) | Price, confidence, publish time, signed update bytes | — |
| X-5 | OrbitFlare RPC | Account data, subscriptions, tx submission | Requests |
| X-6 | Telegram | Chat ID on link | Alert messages |
| X-7 | Public viewer / judge | — | Stats, proofs |
| X-8 | Admin | Kill switch, caps | Alerts |

---

### 2. Level 0 — context diagram

```mermaid
flowchart LR
  X1([X-1 Trader]) -- pubkey, signatures, inputs --> SYS[Cushn]
  SYS -- positions, quotes, unsigned txs --> X1
  X2[(X-2 Jupiter Perps)] -- positions --> SYS
  X3[(X-3 pm-AMM)] <-- markets, trades, resolutions --> SYS
  X4[(X-4 Pyth)] -- prices --> SYS
  SYS -- alerts --> X6([X-6 Telegram])
  SYS -- stats, proofs --> X7([X-7 Public])
  X8([X-8 Admin]) -- kill switch, caps --> SYS
```

---

### 3. Level 1 — processes

```mermaid
flowchart TB
  X1([Trader])
  X2[(Jupiter Perps)]
  X3[(pm-AMM)]
  X4[(Pyth)]
  X6([Telegram])
  X7([Public])

  DP1[DP-1 Read positions]
  DP2[DP-2 Quote cover]
  DP3[DP-3 Sign & submit<br/>buy / redeem]
  DP4[DP-4 Keep ladder]
  DP5[DP-5 Watch & resolve]
  DP6[DP-6 Index activity]
  DP7[DP-7 Serve API & pages]
  DP8[DP-8 Send alerts]

  DS1[(DS-1 markets)]
  DS2[(DS-2 covers)]
  DS3[(DS-3 touch_proofs)]
  DS4[(DS-4 config)]
  DS5[(DS-5 browser storage)]
  DS6[(DS-6 alert links)]

  X1 --> DP1
  X2 --> DP1
  DP1 --> DP2
  DS1 --> DP2
  X3 --> DP2
  DS4 --> DP2
  DS5 <--> DP2
  DP2 --> DP3
  X1 -- signature --> DP3
  DP3 --> X3
  DS4 --> DP4
  DP4 --> X3
  DP4 --> DS1
  X4 --> DP5
  DS1 --> DP5
  DP5 --> DS3
  DP5 --> DS1
  DP5 --> X3
  X3 --> DP6
  DP6 --> DS2
  DP6 --> DS1
  DS1 & DS2 & DS3 & DS4 --> DP7
  DP7 --> X7
  DP7 --> X1
  DP5 --> DP8
  DS6 --> DP8
  DP8 --> X6
```

---

### 4. Data stores

| ID | Store | Where | Holds | Written by | Read by | Retention |
|---|---|---|---|---|---|---|
| DS-1 | `markets` | Postgres | Market pubkey, asset, direction, strike, end_ts, status, outcome, txs | DP-4, DP-5, DP-6 | DP-2, DP-5, DP-7 | Forever (public data) |
| DS-2 | `covers` | Postgres | Wallet, market, tokens, cost, fee, buy/redeem tx, status | DP-6 | DP-7 | Forever (public data) |
| DS-3 | `touch_proofs` | Postgres | Pyth feed, price, conf, publish_time, raw update | DP-5 | DP-7 | Forever |
| DS-4 | `config` | Postgres (single row) | `buying_paused`, caps, seed amounts, length menu | Admin (X-8) | DP-2, DP-4, DP-7 | Current + change log |
| DS-5 | Browser storage | Trader's browser | Disclosure accepted (per wallet + version), last builder choices (10 min), slippage, theme | Web app | Web app | User-controlled |
| DS-6 | `alert_links` | Postgres | Wallet pubkey ↔ Telegram chat ID | DP-8 link flow | DP-8 | Until the user unlinks |
| — | Chain | Solana | Source of truth for markets, trades, resolutions | X-3 | DP-6 | Permanent |

Schema for DS-1 to DS-3: [TDD §11.3](#113-schema). DS-4 and DS-6 are added there in v0.2.

---

### 5. Process details

#### DP-1 Read positions (F-01, F-14)
| | |
|---|---|
| Input | Wallet pubkey (X-1) |
| Source | Jupiter position accounts via RPC (X-2, X-5) |
| Processing | Decode accounts → normalise to `PerpPosition` ([TDD §12](#12-api-specifications)); compute liquidation price if not stored |
| Output | Position list to S-03 |
| Runs in | Browser (perps-adapter) |
| Stored | Not stored (always re-read) |

#### DP-2 Quote cover (F-02, F-03, F-10, F-12, F-15)
| | |
|---|---|
| Input | Position or manual input; chosen length, coverage %, strike |
| Source | Live ladder (DS-1 via `/markets`), pool state (X-3), config (DS-4) |
| Processing | `core.pickStrike` (BR-03) + `core.nextExpiry` (BR-05) → `core.size` (BR-04, BR-07) → pool quote → add fee (BR-08) and creation fee if on-demand (BR-09) → basis gap (BR-15) |
| Output | Quote object (cost, fee, payout, payout time, gap, expiresAt +15 s) |
| Runs in | Browser |
| Stored | Last choices in DS-5 for 10 min |

#### DP-3 Sign & submit (F-04, F-07)
| | |
|---|---|
| Input | Valid quote (V-01…V-09) or a redeemable cover |
| Processing | Build pm-AMM buy or redeem tx → wallet signs (X-1) → send via RPC → confirm |
| Output | Tx signature, status to S-06 |
| Runs in | Browser + wallet |
| Stored | Nothing directly; DP-6 indexes the result from chain |

#### DP-4 Keep ladder (F-05, F-13)
| | |
|---|---|
| Input | Market requests (`POST /markets/request`, signed), DS-4 config |
| Processing | Validate grid strike + scheduled expiry (BR-03, BR-05) → return the existing market if any → else check daily cap (BR-06) → create + deposit seed (BR-07) within 30 s; the unique key prevents duplicates when two traders ask at once |
| Output | Create/deposit txs to X-3; rows in DS-1 |
| Runs in | Worker (keeper) |

#### DP-5 Watch & resolve (F-06)
| | |
|---|---|
| Input | Pyth stream (X-4); live markets (DS-1) |
| Processing | Filter updates (BR-10) → mark Touched + store proof (DS-3) → after end_ts check on-chain state → resolve YES/NO (BR-11) |
| Output | Resolve txs to X-3; status updates to DS-1; events to DP-8 |
| Runs in | Worker (resolver) |

#### DP-6 Index activity (F-09)
| | |
|---|---|
| Input | pm-AMM account changes and logs for Cushn markets (X-3 via X-5) |
| Processing | Parse buy/redeem/resolve → upsert with `on conflict do nothing` on tx signature |
| Output | DS-2, DS-1 updates |
| Runs in | Worker (indexer) |

#### DP-7 Serve API & pages (F-08, F-09, F-16)
| | |
|---|---|
| Input | HTTP requests |
| Processing | Read DS-1…DS-4; aggregate stats view |
| Output | JSON to the web app; public pages S-09, S-10 |
| Runs in | Worker API + web app |

#### DP-8 Send alerts (F-11)
| | |
|---|---|
| Input | Events `market:touched`, `market:resolved`, `market:expiring` (DP-5); DS-6 links; DS-2 holders |
| Output | Telegram messages (X-6) |
| Runs in | Worker |

---

### 6. Data dictionary

Answers, for each key data item: where it comes from, who provides it, where it's stored, who can access it.

| Data item | Origin | Provided by | Format | Stored in | Access |
|---|---|---|---|---|---|
| Wallet pubkey | Wallet | Trader | base58 | DS-2 (from chain), DS-6 | Public (on-chain) |
| Position (entry, size, collateral, side) | Jupiter program | External | on-chain account | Not stored | Browser only |
| Liquidation price | Jupiter / `core` | System | USD, 6 dp | Not stored (manual: DS-5 briefly) | Browser only |
| Manual inputs | Trader | Trader | USD numbers | DS-5 (10 min) | Browser only |
| Strike, length, end_ts | Keeper | System | USD, unix time | DS-1 + chain | Public |
| Pool price / quote | pm-AMM | External | USDC base units | Not stored | Browser |
| Cover purchase | pm-AMM tx | Trader via wallet | tx signature | DS-2 + chain | Public |
| Pyth price update | Pyth | External | price, conf, expo, publish_time, bytes | DS-3 (touch only) | Public |
| Resolution | Resolver tx | System | yes / no + tx | DS-1 + chain | Public |
| Kill switch, caps | Admin | Admin | booleans, integers | DS-4 | Read: public API; write: admin only |
| Telegram chat ID | Telegram | Trader | integer | DS-6 | Worker only; never exposed by API |
| Disclosure acceptance | Trader | Trader | `{wallet, version, ts}` | DS-5 | Browser only |

**Personal data:** none beyond public keys and an optional Telegram chat ID. No names, emails, IPs stored (rate limiting uses in-memory counters).

---

### 7. Failure and invalid-data handling

| Point | Invalid / failure case | Handling | Error ID |
|---|---|---|---|
| DP-1 | RPC down; undecodable account | Retry with backoff; show cached list greyed; skip bad account and log | E-10 |
| DP-1 | Position closed between load and buy | Re-read before building tx | E-08 |
| DP-2 | Pool state unavailable | Disable confirm, keep retrying every 5 s | E-10 |
| DP-2 | Quote older than 15 s | Mark expired, re-quote | E-05 |
| DP-2 | Manual input out of range | Block at field level | E-11 |
| DP-3 | Signature rejected | Return to S-05 | E-01 |
| DP-3 | Blockhash expired / tx dropped | Rebuild with fresh blockhash + quote | E-07 |
| DP-4 | Create/deposit tx fails | Retry 3× with backoff, then fail the request and alert admin | E-09 |
| DP-4 | Keeper SOL/USDC low | Stop creating new markets; alert admin | — |
| DP-5 | Pyth stale > 30 s or wide confidence | Ignore updates; alert admin; on recovery backfill history for the gap before resolving | E-16 |
| DP-5 | Worker restarted mid-market | On boot, backfill Pyth history from market start for every live market | — |
| DP-5 | Resolve tx fails | Retry until success; check on-chain state first (idempotent) | E-15 |
| DP-6 | Duplicate events | Unique tx signature constraint; ignore duplicates | — |
| DP-6 | Missed events | Nightly re-index from signatures | — |
| DP-7 | DB down | Serve last cached stats with timestamp; proofs fall back to on-chain lookup | E-10 |
| DP-8 | Telegram API error | Retry 3×, then drop and log (alerts are best-effort) | — |
