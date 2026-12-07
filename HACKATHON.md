# HACKATHON.md — Briefing for Claude Code

> Read this whole file before doing anything in this repo. It is the single source of truth for the hackathon, the project, the rules you must follow, and how to set up my computer.
> Product docs live in `HACKATHON.md (Appendix: documentation index)` → `TDD.md Appendix A`; the technical blueprint is `TDD.md`. When files disagree, ask me.
>
> **How we build:** follow `BUILD.md Part B` exactly, using the feature order in `BUILD.md Part A`. Record each finished feature in `BUILD.md Part E (Feature guide)` (create it after the first approved feature).
>
> Last updated: Nov 17, 2026 · Owner: Benjamin Ugochukwu (GitHub/hackathon handle: @softalpha)

---

## Contents

1. [How to work with me](#1-how-to-work-with-me)
2. [The hackathon](#2-the-hackathon)
3. [Rules, judging and compliance checklist](#3-rules-judging-and-compliance-checklist)
4. [The project: Cushn](#4-the-project-cushn)
5. [Technologies and docs](#5-technologies-and-docs)
6. [Environment setup (beginner, step by step)](#6-environment-setup-beginner-step-by-step)
7. [MANDATORY: GitHub backup, security and README](#7-mandatory-github-backup-security-and-readme)
8. [Repo standard](#8-repo-standard)
9. [Build plan](#9-build-plan)
10. [Hackathon playbook rules](#10-hackathon-playbook-rules)
    - [Development protocol](#development-protocol)
11. [Open questions (do not invent answers)](#11-open-questions-do-not-invent-answers)
12. [First prompts to give Claude Code](#12-first-prompts-to-give-claude-code)

---

## 1. How to work with me

1. **I'm a beginner with tooling.** Explain every command in plain language before running it: what it does, why we need it, what success looks like.
2. **One step at a time.** Do one step, confirm it worked (show the check command and its output), then move on. Never chain ten installs and hope.
3. **My machine:** Windows, PowerShell. Give PowerShell commands, not bash, unless we're inside WSL.
4. **Ask before anything destructive or irreversible:** deleting files, overwriting a repo or remote, force-pushing, spending real SOL/USDC on mainnet, changing a deployed contract.
5. **Plan first, then build.** For each feature: short plan → build → test like a user → commit and push.
6. **Do not invent requirements, prices, addresses or rules.** If something isn't in the 5 project docs (`HACKATHON.md`, `PRODUCT.md`, `DESIGN.md`, `TDD.md`, `BUILD.md`) or official docs you've read, say so and ask.
7. **Full files over snippets** when you show me code.
8. **Writing voice:** plain and human. No hype words ("revolutionary", "seamless", "leverage cutting-edge"). Trim AI-sounding text in anything public (README, pitch, posts).
9. **Stuck 30 minutes?** Stop and tell me. Options: simpler approach, ask the sponsor, or cut the feature.
10. **One feature at a time, and never move on without my approval** (`BUILD.md Part B`). Never build the whole app in one go.
11. **Check `TDD.md` before any important technical decision.** If the implementation changes, update `TDD.md` in the same commit. Never mark planned work as built.

---

## 2. The hackathon

| Item | Detail |
|---|---|
| Name | **Perps and Prediction Markets** |
| Platform | hackathons.solana.com — https://hackathons.solana.com/hackathons/perps-and-prediction-markets |
| Organizer | Solana Foundation (awards the main track; platform © Solana Foundation) |
| Theme | "The market never closes." Build perpetuals and prediction markets on Solana. |
| Format | Online |
| Status | **Live since Tue Dec 1, 2026** (checked Dec 1) |
| Deadline | **Tue Dec 8, 2026, 4:00 PM ET = 10:00 PM Lagos (WAT).** Late submissions aren't accepted. Plan to submit by **Mon Dec 7** |
| Judging | Until Dec 15; winners announced on the site |
| Judging partners (main track) | **World** (world.xyz) — on-chain prediction market on Solana, embedded in the Phantom wallet · **Phoenix** (phoenix.trade) — fully on-chain perps order book on Solana by Ellipsis Labs (crypto, stocks, gold; not available in the US) · **Solflare** (solflare.com) — Solana wallet whose in-wallet perps run on Phoenix's order book. See §3.7 |
| Official resource | Solana Playground (playground.solana.com) — browser IDE for Solana programs. **Not needed for Cushn** (no custom program, TDD D-2) |
| Registered | Yes, as @softalpha |
| Platform rules page | https://hackathons.solana.com/how-it-works |

### 2.1 Prizes and tracks

| Track | Prize | Judged by | Notes |
|---|---|---|---|
| Main track (perps **and** prediction markets together) | **$50,000:** 1st $9,900 · 2nd $9,000 · 3rd $8,500 · 4th $8,000 · 5th $7,500 · 6th $7,100 | Solana Foundation with judging partners World, Phoenix, Solflare | Covers all submissions (changed from $100K / 3 places on Dec 1) |
| Best use of the pm-AMM by PREDICT (sponsor: Spark) | $1,000 **investment** (not a grant) + Spark support to raise up to $25,000 on Backable | Sponsor judges | No winner if nobody meets the bar. Funded by the $PREDICT treasury (futarchy proposal #002) |
| OrbitFlare free RPC | Developer plan ($49/mo) free for 7 days from the start | Not judged | Mention OrbitFlare in the submission if it helped |

Total pool: **$51,000** (was $101,000). You can enter up to 3 sponsor tracks per submission.

### 2.2 Payouts
- Main-track winners are contacted by the Solana Foundation.
- Sponsor bounties are paid from an on-chain USDC escrow to the winning wallet.
- Sponsor bounties are judged and paid by each sponsor (Spark judges the pm-AMM bounty).

### 2.3 Contacts

| For | Where |
|---|---|
| Hackathon rules, dates | No contact listed. Try @SolanaDevs on X and the site's notification bell |
| pm-AMM technical | Telegram @mathis_btc (https://t.me/mathis_btc), GitHub issues on `sparkfun-labs/pm-amm` |
| pm-AMM bounty questions | Spark Telegram https://t.me/sparkdotfun/4496 · https://justspark.fun · X @Predict_PM_AMM, @JustSparkIdeas |
| OrbitFlare RPC | Sign up at https://orbitflare.com after the start → open a ticket at https://discord.gg/orbitflare with account email + hackathon name |
| Phoenix (venue) | Docs https://docs.phoenix.trade (index: /llms.txt) · Rise SDK `@ellipsis-labs/rise` · API https://perp-api.phoenix.trade |
| Solflare (wallet) | Docs https://docs.solflare.com/solflare (index: /llms.txt) · notifications access: email Solflare |
| World | world.xyz · X — ask about a developer API (optional) |

---

## 3. Rules, judging and compliance checklist

### 3.1 Submission form (read from the live submit page, Dec 1)

5 steps. Nothing is sent until "Submit Project" on step 5; "Save Draft" stores it on the server; edits allowed until the deadline.

| Step | Fields | Limits / notes |
|---|---|---|
| 1 Project info | Project name · Short description · Full description (Markdown, rendered for judges) | Short: **280 characters** · Full: **5,000 characters** |
| 2 Links | GitHub repository · Demo URL · Pitch video URL · Technical video URL | At least **one** required; **no video length limit shown** (keep pitch ≤ 3 min, walkthrough ≤ 5 min anyway) |
| 3 Team & contact | How judges can reach you (private) · team lead · invite teammates by username | Prize money goes to **the wallet linked to @softalpha** — check it's a wallet you control |
| 4 Bounty tracks | Up to 3: tick **Spark pm-AMM** and **OrbitFlare** | Bounty brief and criteria shown here match §3.2–3.3 |
| 5 Review & submit | Summary + checklist | Required: name, ≥ 1 link, contact |

- The pm-AMM bounty still needs a **public repo + short demo** even though the platform only requires one link.
- Write the 280-character short description and the 5,000-character Markdown description in advance (Day 6): lead with the problem, then what works, links to `/stats` and a proof page, and disclose AI assistance + open-source parts.

### 3.2 pm-AMM bounty eligibility (hard requirements)
1. The pm-AMM must be a **core part of the product**, not a side feature or a mock.
2. Working code, a public repo, and a short demo.

### 3.3 pm-AMM bounty judging (in order of weight)
1. **Traction (biggest weight):** real on-chain users, trades, volume and fees on the pm-AMM. "Show us the numbers." Plans and projections don't count.
2. **Why the pm-AMM:** show you understand it; explain why it beats an order book, LMSR, constant-product AMM, parimutuel for this product.
3. **Narrative:** why it matters, why now, why people will care.
4. **Depth of integration:** how central and well built.
5. **Product today:** works end to end.
6. **Standalone potential:** could it continue after the hackathon?

### 3.4 Main track judging (from the page's "How to win", Dec 1)
The question judges ask: **"Could this be a real product that people will actually use?"** No weights published. They look for:

| Criterion | How Cushn answers it |
|---|---|
| A real user and problem | Leveraged traders wiped out by one wick (P-1, P-2); real testers from Spicenet/Telegram |
| A working end-to-end demo | UF-02 → UF-06 on devnet, then mainnet with caps; live link + video |
| A reason it belongs on Solana | Jupiter Perps positions + pm-AMM outcome markets + Pyth, all on Solana; cheap, fast transactions make small $5–$10 covers possible |
| Quality of execution | Development-protocol gates (`BUILD.md` Part B), Design QA, tests, public proof pages |

- Judges score **only what's built during the hackathon**; if extending a project, say what's new (Cushn is new).
- Themes listed include **"liquidations and keepers"** (perps), **"AMMs and market makers"** and **"resolution and oracles"** (prediction markets) and **"mobile trading"** — Cushn touches all four. The page's advice: **"Pick one wedge and make it excellent."** Our wedge = liquidation cover.
- Earlier the platform described scoring as 1–10 by Foundation-selected judges; the Foundation has also said it wants fully on-chain perps and derivatives, so keep what's on-chain visible and verifiable.
- **Not on the page:** video length, repo requirements, prohibited items, AI policy, disqualification rules → check the submit form before Day 7.

### 3.5 Rules confirmed on Dec 1
- **Solo allowed.** Individuals and teams; one submission per team
- **Work must be built during the hackathon.** New projects and new features on existing projects are both fine; open-source components allowed **if disclosed**; if extending a project, describe what was added. → Our commit history from Dec 1 is the evidence; keep the docs commit separate and dated
- **AI use:** not addressed. → Disclose AI-assisted development in the README (assumption, safe default)
- **Prohibited tech:** none listed

### 3.7 Judging partners in Cushn (approved Dec 1 — TDD D-10, D-11)

| Partner | How Cushn uses it | Status |
|---|---|---|
| **Phoenix** | **Venue:** read the trader's isolated Phoenix position with `@ellipsis-labs/rise` (public API, no auth) and set the strike from its liquidation estimate | ✅ **Phoenix first, Jupiter second** (Day 2 test done, approved Dec 2; TDD D-10) |
| **Solflare** | **Wallet surface:** "Open in Solflare" browse deeplink; must work perfectly in Solflare's in-app browser; touch/payout alerts in the wallet's Notification Center if Solflare grants access (else Telegram) | Deeplink + browser: Must. Notifications: email Solflare today |
| **World** | **Design input only** (no public API): works in Phantom's in-app browser where World lives; one-tap redeem + alerts; public proof pages answer "who decides?" | No integration — don't fake one |

**Pitch line:** "Open your Phoenix trade in Solflare, cover it with Cushn in 30 seconds."

Flow: trader in Solflare/Phantom → Open in Solflare → Cushn reads Phoenix position → buys pm-AMM cover → alert in Solflare (or Telegram) → one-tap redeem → proof page.

### 3.6 Compliance checklist (keep updating through the build)
- [x] Confirmed start (Dec 1) and deadline (Dec 8, 4:00 PM ET / 10:00 PM Lagos)
- [x] Solo allowed · [x] AI use disclosed in README (Dec 1, README v1)
- [ ] Open-source components and AI assistance disclosed in the submission (README credits done Dec 3; the submission text draft includes it)
- [x] Built on Solana (pm-AMM program, Pyth on-chain prices, Phoenix/Jupiter positions, Solana Actions)
- [x] pm-AMM used as the core of the product: create, buy, resolve, redeem and reclaim all go through it (Features 8–13, 19)
- [x] Public GitHub repo by submission (github.com/softalpha0/Cushn is public, checked Dec 3; `main` created Dec 4 and set as the default branch)
- [x] Live demo link works on phone over mobile data (Solflare in-app browser on Benjamin's iPhone over LTE, Dec 4: bought, touched and checked covers)
- [ ] Real on-chain traction: users, covers, volume, fees. **Devnet:** 2 traders, 21 covers, $176.74 volume, $3.53 fees, $705.89 paid out (Dec 7, in README with Explorer links; `pnpm --filter worker evidence` writes `evidence/` locally). **Mainnet:** not planned for now (Benjamin, Dec 4: stay on devnet); the submission shows devnet numbers and says so
- [ ] Pitch video ≤ 3:00 (aim 2:50) (script drafted Dec 3)
- [ ] Walkthrough video ≤ 5:00 (aim 4:50) (script drafted Dec 3)
- [ ] Sponsor tracks selected (pm-AMM; mention OrbitFlare)
- [x] No secrets in the repo or git history (Dec 3 scan: no `.env`, `keys/` or keypair file ever committed; no keys, tokens or passwords in any diff)
- [x] README matches the finished project (final README Dec 3; update again after mainnet and the videos)
- [ ] Submitted at least a day early; every link opened from a private window

---

## 4. The project: Cushn

**One-liner:** Cushn — liquidation cover for Solana perps.

**Problem:** A leveraged perp trader can lose their whole margin to one wick, even if price recovers a minute later.

**Solution:** The trader buys YES on a pm-AMM market "price touches $X before time T", where X is at or near their liquidation price. If it touches, each YES token pays 1 USDC at expiry. Cover size = their margin.

**Worked example**
1. 10x long SOL at $150, margin $100 → liquidation ≈ $150 × (1 − 1/10) = $135
2. Buy 100 YES at $0.08 = $8.00, plus 2% fee $0.16 → **$8.16**
3. Liquidated → receives $100 → net loss $8.16 instead of $100
4. Cushn earns half the fee: $0.08

**Scope (MVP)**
- Assets: SOL, ETH, BTC (Jupiter Perps JLP markets: SOL, ETH, wBTC)
- Venues: **Phoenix** (isolated positions) + **Jupiter Perps** behind one adapter; Day 2 test decides which is first (TDD D-10)
- Solflare: "Open in Solflare" deeplink, in-app browser support, optional wallet notifications (TDD D-11)
- Cover lengths: 5m, 15m, 1h, 4h, 24h, 7d, 30d, mapped to a fixed UTC expiry schedule
- Strike grid: SOL $0.50, ETH $5, BTC $50 steps (TDD D-1)
- Resolution from Pyth with public proof pages
- Mobile-first PWA
- **No custom Solana program** (TDD D-2)
- **Markets (approved, TDD D-1):** created the first time a trader needs one, on a fixed strike grid (SOL $0.50, ETH $5, BTC $50) and fixed UTC expiry schedule, then shared; max 10 new markets/day on mainnet
- **Mainnet budget (approved):** 2 SOL + $400 USDC, $20 seed per market

**Roadmap after the hackathon:** one-transaction "open perp + cover" program → Drift adapter → native app → memecoin perps with built-in cover.

**Product docs (read when relevant):**

| File | Use it for |
|---|---|
| `HACKATHON.md (Appendix: documentation index)` | Map, ID conventions, traceability |
| `PRODUCT.md Part A` | Goals, scope, done statement |
| `PRODUCT.md Part B` | Personas, flows (UF-), screens (S-) |
| `DESIGN.md Part A` | Brand, voice, banned words (never "insurance") |
| `DESIGN.md Part B` | Tokens, breakpoints, formatting, components (C-) |
| `DESIGN.md Part C` | Every screen: wireframe, actions, states, responsive |
| `DESIGN.md Part D` | Feature components (meter, quote, strike stepper…) |
| `DESIGN.md Part E` | All interface text by key |
| `DESIGN.md Part F` | WCAG 2.2 AA requirements |
| `DESIGN.md Part G` | Design checklist used in every approval |
| `PRODUCT.md Part C` | Requirements (F-), business rules (BR-), validation (V-), errors (E-), acceptance tests (AC-) |
| `TDD.md Appendix A` | Processes (DP-), data stores (DS-) |
| `TDD.md` | Technical design: architecture, stack, schema, API, integrations, security, deployment, testing, risks, decisions (D-), open questions |

**Done statement:** "A trader on their phone sees their Jupiter SOL long, buys liquidation cover in under 30 seconds, and if SOL touches the strike, redeems USDC after expiry with a public proof of why."

---

## 5. Technologies and docs

### 5.1 pm-AMM by PREDICT (core — required for the bounty)

| Item | Value |
|---|---|
| What | Open-source Solana implementation of Paradigm's pm-AMM, an AMM for outcome tokens. Live on mainnet, MIT licence |
| Program ID (devnet = mainnet) | `GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y` |
| Devnet mUSDC mint (6 decimals) | `3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ` |
| Devnet RPC | `https://api.devnet.solana.com` |
| Mainnet collateral | Real USDC — **always double-check the cluster before sending** |
| Reference app (devnet) | https://pm-amm-devnet.vercel.app |
| Faucet | `POST https://pm-amm-devnet.vercel.app/api/faucet` body `{"wallet":"<pubkey>"}` → 1,000 mUSDC, 1 claim per wallet per hour |
| Install | `pnpm add @pm-amm/sdk @solana/web3.js @anchor-lang/core @solana/spl-token` |
| Quickstart | Download `index.cjs` + `package.json` from https://predict-pm-amm.dev/quickstart/ → `npm install && node index.cjs` (creates a devnet wallet, a 50 mUSDC market, buys YES) |
| Builder kit | https://predict-pm-amm.dev/hackathon.md |
| Agent reference | https://predict-pm-amm.dev/llms.txt |
| Repo | https://github.com/sparkfun-labs/pm-amm (`doc/api-reference.md`, `packages/sdk/README.md`) |

**Facts that shape the design (from the docs):**
- `client.send.createMarket({ name, durationSecs, initialPriceBps?, depositUsdc? })` → `{ marketId, marketPda, signature }`. Low-level: `client.ix.initializeMarket({ authority, marketId, endTs, name, initialPriceBps })`.
- The signer that creates a market becomes `market.authority` — **the only key that can resolve it**.
- `resolveMarket(market, "yes" | "no")` works **only after `end_ts`**. No early resolution.
- **No pause.** Swaps work while not resolved and time remains.
- Seed liquidity isn't required at creation (`l_zero = 0`); add with `deposit_liquidity` / `depositUsdc`.
- Minimum market duration **300 s** (in practice **≥ 330 s**: exactly 300 s fails with `InvalidDuration`, measured Dec 1). Names 1–64 bytes. Rent ≈ 0.04–0.05 SOL per market (measured: **0.0278 SOL** to create + seed, Dec 1).
- Fees: 2% on the USDC leg, split 50% protocol / 50% market creator. YES↔NO swaps free. Redeem 1 winning token = 1 USDC, free.
- No oracle, no dispute process, single-key upgrade authority, **no audit** → disclose in README and UI.
- Market types: binary, multi-outcome group (2–32 legs), commitment vaults, bet vaults. No native touch/barrier type — Cushn uses binary markets with a touch rule.

### 5.2 Jupiter Perps (where traders' positions live)

| Item | Value |
|---|---|
| What | Oracle-priced perps against the JLP pool; SOL, ETH, wBTC (plus beta order-book markets) |
| Docs | https://docs.jup.ag/user-docs/trade/perps · position account: https://developers.jup.ag/docs/perps/position-account |
| TS samples | https://github.com/julianfssen/jupiter-perps-anchor-idl-parsing |
| Community SDK | `jupiter-perps-sdk` (not official — verify before relying on it) |
| Open question | Which oracle Jupiter uses for liquidations (Cushn should resolve from the same source) |

### 5.3 Pyth (prices for resolution)
- Hermes streaming API for SOL/USD, ETH/USD, BTC/USD with price, confidence and publish time. **Found Dec 2: Hermes now needs a free Pyth API key** (Pyth Terminal account; server-side only) — see TDD §13.3, Q-16.
- Docs: https://docs.pyth.network — look up current feed IDs there; **don't hard-code IDs from memory**.

### 5.3b Phoenix (judging partner — venue)
- TypeScript SDK: `pnpm add @ellipsis-labs/rise` · Rust crate `phoenix-rise`
- Client: `createPhoenixClient({ apiUrl: "https://perp-api.phoenix.trade", rpcUrl })`; trader state: `client.api.traders().getTraderStateSnapshot(authority, { traderPdaIndex: 0 })`
- Public reads need no auth. Mark price: `GET /v1/market/{symbol}/mark-price`. WebSocket: `wss://perp-api.phoenix.trade/v1/ws`
- Liquidation is **account-level** (risk tiers); cover **isolated** positions; the isolated "enhanced" order endpoints return a liquidation estimate
- Mark price = median(adjusted oracle, book, external exchanges) → basis gap vs our Pyth touch rule
- Not available in the US or sanctioned jurisdictions
- Details: TDD §13.2a

### 5.3c Solflare (judging partner — wallet surface)
- Browse deeplink: `https://solflare.com/ul/v1/browse/<url-encoded url>?ref=<url-encoded origin>`
- Notifications API (unicast, "Transactional" topic) — access not public; request from Solflare
- Details: TDD §13.6

### 5.4 OrbitFlare (RPC)
- Low-latency Solana RPC + WebSockets, free Developer plan for 7 days from the hackathon start.
- Docs: https://docs.orbitflare.com · SDKs in Rust, TypeScript, Go.
- Claim on day 1 (see §2.3). Keep the RPC URL in `.env`, never in the browser bundle.

### 5.5 App stack (from `TDD.md` §7)

| Layer | Choice |
|---|---|
| Monorepo | pnpm workspaces + Turborepo |
| Frontend | Next.js (App Router) + Tailwind + Solana wallet adapter; PWA; Mobile Wallet Adapter |
| Worker | Node.js 22.12+ / TypeScript (keeper, resolver, indexer, API). 22.12+ because Vitest 5 requires it (Dec 1) |
| Database | Postgres (Neon or Supabase) + Drizzle ORM |
| Tests | Vitest |
| Quality | ESLint, Prettier, GitHub Actions CI |
| Hosting | Vercel (web), Railway or Render (worker) |

---

## 6. Environment setup (beginner, step by step)

**Claude Code: do these in order on my Windows/PowerShell machine.** For each step: explain it, check if it's already installed, install only if missing, run the check command, show me the output, then continue.

| # | Tool | Why we need it | Check command | Install if missing (Windows) |
|---|---|---|---|---|
| 1 | Git | Tracks every change and lets us back up to GitHub | `git --version` | `winget install --id Git.Git -e` |
| 2 | GitHub CLI | Logs in to GitHub and creates the repo from the terminal | `gh --version` then `gh auth status` | `winget install --id GitHub.cli -e` then `gh auth login` |
| 3 | Node.js LTS (22.12 or newer — Vitest 5 requires it) | Runs JavaScript/TypeScript, Next.js and the pm-AMM SDK | `node -v` and `npm -v` | `winget install --id OpenJS.NodeJS.LTS -e` |
| 4 | pnpm | Faster package manager that handles the monorepo | `pnpm -v` | `corepack enable` then `corepack prepare pnpm@latest --activate`. **Note (Dec 1):** Node 25+ may no longer ship corepack; pnpm 10.28.0 was already installed here |
| 5 | Solana CLI | Creates devnet keypairs, checks balances, airdrops devnet SOL | `solana --version` | Follow the official install guide for Windows at https://docs.anza.xyz/cli/install (read it first; don't guess the URL of the installer). **What worked (Dec 1):** the guide's installer version `v4.5.0-rc.1` returned 404 and the installer's own downloader couldn't connect, so we used the guide's "Download Prebuilt Binaries" method: `curl` the v4.3.2 `solana-release-x86_64-pc-windows-msvc.tar.bz2` from the Agave GitHub release → `tar -xjf … -C $HOME` → add `$HOME\solana-release\bin` to the **user** PATH |
| 6 | Devnet wallet for the keeper | Server key that creates/resolves markets in development | `solana address -k .\keys\devnet-authority.json` | `solana-keygen new -o .\keys\devnet-authority.json` (folder `keys/` is git-ignored) |
| 7 | Devnet SOL + mUSDC | Pays rent/fees and seeds markets on devnet | `solana balance -u devnet -k .\keys\devnet-authority.json` | **faucet.solana.com** (the RPC airdrop `solana airdrop` returns "faucet is closed on this cluster" as of Dec 1), then the pm-AMM faucet (§5.1). Extra test wallets can be funded from the authority with `solana transfer <address> <amount> -u devnet -k .\keys\devnet-authority.json --allow-unfunded-recipient` |
| 8 | Browser wallet | To act as a trader | Open Phantom or Solflare, switch to devnet | Install the browser extension; create a **separate test wallet** |
| 9 | VS Code (optional) | Editor | `code -v` | `winget install --id Microsoft.VisualStudioCode -e` |
| 10 | pm-AMM quickstart | Proves the SDK works on my machine before we build | Script prints a market link | §5.1 quickstart, run in a scratch folder outside the repo |

**Rules during setup**
- After installing anything with winget, close and reopen PowerShell so the new command is found. **If the terminal runs inside VS Code, quit VS Code completely and reopen it** — its terminals keep the old PATH until VS Code restarts (found Dec 1).
- If a command isn't found, check `PATH` before reinstalling.
- If PowerShell blocks scripts, explain `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` before suggesting it.
- Never paste or print private keys or seed phrases. Keypair files stay in `keys/` (ignored).
- Anchor and Rust are **not** needed for the MVP (no custom program). Don't install them unless I ask.

---

## 7. MANDATORY: GitHub backup, security and README

These requirements apply from the first hour of the project until final submission.

### 7.1 Git and GitHub setup
- Check whether Git is installed and whether this folder is already a Git repository.
- Create a repository if needed and connect it to my GitHub (`gh repo create`). ~~Use a **private** repo until we're ready to submit~~ **Decision Dec 1:** the repo `softalpha0/Cushn` already existed as **public** and stays public (the pm-AMM bounty needs it public anyway).
- **Branches (decision Dec 1):** cloud Claude Code sessions push to their `claude/...` branch; it's merged to `main` later. Never push to `main` without my permission.
- Check authentication and remote configuration (`git remote -v`).
- Explain every command in beginner-friendly language.
- **Never overwrite an existing repository or remote without checking with me first.**

### 7.2 Frequent backups

| When | Action |
|---|---|
| First hour | `git init`, first commit, push |
| After project setup | Commit + push |
| After each major feature | Commit + push |
| After an important bug fix | Commit + push |
| Before a big change | Checkpoint commit (or a branch) |
| End of every working session | Commit + push |

- Clear commit messages: "Initial project setup", "Integrate wallet connection", "Add pm-AMM market creation", "Fix quote expiry handling", "Improve mobile layout".
- Never: "update", "changes", "fix stuff", "final", "final final".
- **A commit is not a backup until it's pushed.** Verify every push (`git status`, `git log origin/main -1`). Never claim a backup exists online without confirming it.

### 7.3 Keep secrets out of GitHub
Create and maintain `.gitignore` from the first commit:

```
.env
.env.*
!.env.example
keys/
*.json.key
node_modules/
dist/
build/
.next/
.turbo/
coverage/
*.log
.DS_Store
```

Never commit: `.env` files with real values, API keys, RPC URLs with keys, database passwords, private keys / keypair JSON, wallet seed phrases, auth tokens, any user data.

Create `.env.example` with names and placeholders only. **Variable names follow `TDD.md` §19.2** (decision Dec 1; the repo's `.env.example` is the working copy), for example:

```
NEXT_PUBLIC_MARKETS_CLUSTER=devnet
NEXT_PUBLIC_MARKETS_RPC_URL=https://api.devnet.solana.com
NEXT_PUBLIC_PM_AMM_PROGRAM_ID=GV1FMGHRYBjQLaghE5fnGuYCuCcpdt3GD5xEX3TwN16y
NEXT_PUBLIC_USDC_MINT=3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ
RPC_URL=<orbitflare-url-with-key>
DATABASE_URL=<postgres-connection-string>
AUTHORITY_KEYPAIR=./keys/devnet-authority.json
TELEGRAM_BOT_TOKEN=<token>
```

**Before every push:**
1. `git status` and `git diff --staged` — read what's staged.
2. Confirm no `.env`, `keys/` or keypair files are staged.
3. Confirm `.env` is ignored: `git check-ignore .env` should print `.env`.
4. Never print real credentials in terminal output, logs or docs.

**If a secret is exposed:** stop, tell me immediately, recommend revoking/rotating it (new keypair, new API key, move funds), and clean the Git history. Deleting it in a new commit is not enough.

### 7.4 README.md — first-hour requirement
Within the first hour create a real `README.md` starting with the project name and a one-sentence problem. Then: overview, problem, solution, how it works, main features, tech stack, project structure, installation, environment variables, how to run, testing. It must grow into the full repo standard in §8.

### 7.5 Maintain one README
Update the **same** README whenever a feature lands, the stack changes, setup changes, or behaviour changes. Never create a second README. Don't create other new documentation files unless I ask (the existing `docs/` set is approved).

### 7.6 Final verification before submission
- Repo up to date and pushed; push verified.
- No secrets anywhere in the history.
- README describes the finished project accurately.
- Another developer can follow the README in a fresh folder and run the app.

**Golden rules:** back up before major work · commit after meaningful progress · push regularly · descriptive messages · never expose secrets · README in the first hour · update the same README · verify every backup.

---

## 8. Repo standard

Structure (from `TDD.md` §5.1, modelled on github.com/Enoch208/cadence):

```
cushn/
├── apps/
│   ├── web/            # Next.js PWA
│   └── worker/         # keeper, resolver, indexer, API
├── packages/
│   ├── core/           # pure maths: liq price, strike grid, expiry schedule, sizing, fees (+ tests)
│   ├── pm-amm-client/  # @pm-amm/sdk wrapper
│   ├── perps-adapter/  # PerpPosition interface + Jupiter implementation
│   ├── db/             # Drizzle schema + migrations
│   └── config/         # shared eslint / tsconfig / prettier
├── evidence/           # tx signatures, proofs, screenshots, traction numbers
├── .github/workflows/ci.yml
├── .env.example
├── .gitignore
├── HACKATHON.md        # this file: rules, judging, setup, Git rules, prompts + documentation index
├── PRODUCT.md          # PRD (Part A), UX flows & screens (Part B), SRS rules/errors/tests (Part C)
├── DESIGN.md           # brand, design system, UI spec, components, UX writing, accessibility, design QA
├── TDD.md              # technical design (+ Appendix A data flow) — check before technical decisions
├── BUILD.md            # build plan (A), dev protocol (B), debugging (C), landing/tooling (D), feature guide (E)
├── CLAUDE.md           # short pointer so Claude Code sessions load these rules (approved Dec 1)
└── README.md           # created in the first hour
```

**Final README sections (in order):** one-line pitch · demo video + live links at the top · contents · problem · what it does · try it (steps) · how it works · Mermaid architecture / flow / state diagrams · guarantees table · verified on-chain evidence · tech stack · run it yourself · testing · project layout · known limitations · build log · credits (mention pm-AMM/Spark and OrbitFlare). Add a CI badge.

**Code standards:** TypeScript strict · money in integer base units inside `core` · `core` is pure and fully unit-tested · one feature per commit · `main` always works · keeper/resolver jobs are idempotent (check on-chain state first) · structured logs.

---

## 9. Build plan

### Before the start (now → start date)
1. Environment setup (§6).
2. Run the pm-AMM quickstart on devnet.
3. Create the GitHub repo, `.gitignore`, `.env.example`, README v1, push.
4. Scaffold the monorepo; deploy a hello-world web app to Vercel.
5. Spike: read a Jupiter position from a wallet (devnet or mainnet read-only).
6. Line up 20–30 perp traders to test on mainnet later.

### Build week (Dec 1 → Dec 8)

| Day | Goal | Push |
|---|---|---|
| 1 · Tue Dec 1 | Claim OrbitFlare. Create, trade and resolve a pm-AMM market from our own code (riskiest piece) | ✓ |
| 2 · Wed Dec 2 | `core` maths + tests; **Phoenix test (1–2 h)** → first adapter (Phoenix or Jupiter); positions screen | ✓ |
| 3 · Thu Dec 3 | Cover builder + buy flow on devnet; live on Vercel; test in Solflare + Phantom in-app browsers | ✓ |
| 4 · Fri Dec 4 | Keeper (get-or-create), resolver + proof page, redeem | ✓ |
| 5 · Sat Dec 5 | Mainnet with caps; stats page; onboard traders. **Feature freeze** | ✓ |
| 6 · Sun Dec 6 | Bugs, mobile polish, README with on-chain evidence | ✓ |
| 7 · Mon Dec 7 | Pitch (≤ 3 min) and walkthrough (≤ 5 min) videos; **submit** |
| Buffer · Tue Dec 8 | Fix links, final edits only; submissions close 10:00 PM Lagos | ✓ |

Reserve the last fifth of the time for polish and submission.

---

## 10. Hackathon playbook rules

1. Read the rules before building; make the theme connection obvious.
2. Use sponsor tech only where it does real work — here the pm-AMM *is* the product.
3. Let judging weight decide where hours go: **traction is the biggest weight** for the bounty, so mainnet users matter more than extra features.
4. Judges want five answers fast: what problem, who has it, does it work, why better, would someone use it. Put them at the top of the README and in the first 30 s of the video.
5. Build the riskiest part first. Be online early and redeploy often.
6. Keep a parking lot of new ideas instead of adding them mid-build.
7. After feature freeze: main journey works on phone and desktop, demo data ready, live link tested on mobile data, no secrets exposed.
8. Video: problem (20–30 s, start with a person and a moment) → solution (15 s) → demo (~90 s, one real journey) → how it works (20–30 s) → what's next (10–15 s). Captions on, notifications off, finish 10 s under the limit.
9. Submit hours early, select all tracks, open every link in a private window.
10. After: retrospective within two days; decide whether to continue based on user evidence, not ranking.

---

### Development protocol

`BUILD.md Part B` is mandatory. Short version:

**BUILD → EXPLAIN → TEST TECHNICALLY → LET ME TEST → BREAK IT → FIX IT → REVIEW IT → UPDATE BUILD.md Part E (Feature guide) → GET MY APPROVAL → COMMIT → PUSH → NEXT FEATURE**

- Feature order, tests and "done when" criteria: `BUILD.md Part A`. Update its status column and progress log as we go.
- Phone testing: run the Next.js dev server with `-H 0.0.0.0`, find my laptop's Wi-Fi IP with `ipconfig` (IPv4 Address), open `http://<that-ip>:3000` on my phone on the same Wi-Fi, and allow Node through Windows Firewall on private networks only.
- Never spend real SOL/USDC (Feature 19) without my explicit approval.
- Bugs: I report with the template in `BUILD.md Part C` §1; you follow its rules and reply with the fix report in §4. A fix goes through the same approve → commit → push gate.

---

## 11. Open questions (do not invent answers)

| Question | Who to ask | Status |
|---|---|---|
| Exact start date/time; deadline time + timezone; one week or 14 days? | Site | ✅ Answered Dec 1 (§2) |
| Solo entries allowed? Team size? | Site | ✅ Solo allowed |
| AI-use policy and disclosure? | Same | Open |
| Code written before the start allowed? | Site | ✅ No — work must be built during the hackathon (§3.5) |
| Can a pm-AMM market resolve early or stop swaps after the outcome is known? | @mathis_btc / GitHub issue | Open |
| Any limit on markets created per wallet per day? | @mathis_btc | Open |
| Redemption deadline after resolution? | @mathis_btc | Open |
| Which oracle Jupiter uses for liquidations? | Jupiter developer Discord | Open |

When an answer arrives, update this table and the affected doc (`PRODUCT.md`, `DESIGN.md`, `TDD.md` or `BUILD.md`).

---

## 12. First prompts to give Claude Code

Paste these one at a time.

**Prompt 1 — orientation**
> Read HACKATHON.md fully (including its Appendix: documentation index), then skim PRODUCT.md, DESIGN.md, TDD.md and BUILD.md. Summarise the hackathon, the project, the mandatory GitHub/security/README rules and the open questions in 10 bullet points. Don't change anything yet.

**Prompt 2 — environment**
> I'm a beginner preparing for the Solana Perps and Prediction Markets hackathon. Using HACKATHON.md §6, check what's already installed on my computer, then install anything else this project needs, one step at a time. Explain each step in plain language and confirm it works before moving on.

**Prompt 3 — repo and first-hour rules**
> Following HACKATHON.md §7 and §8: set up Git, create a private GitHub repo called cushn, add .gitignore and .env.example, write README v1, commit with a clear message, push, and verify the push. Check staged files for secrets before pushing.

**Prompt 4 — start the protocol**
> Read BUILD.md Part B and BUILD.md Part A. Check BUILD.md Part A against HACKATHON.md and the codebase and tell me if anything should change. Then explain Feature 1 (Step 1 of the protocol) and wait for my go-ahead before building.

**Prompt 5 — every feature after that**
> Next feature from BUILD.md Part A. Follow BUILD.md Part B: explain first, build only this feature, run the checks, give me a hands-on test guide including phone steps, then stop and wait for my approval.

**Prompt 6 — when something breaks**
> Debug this using BUILD.md Part C. Here's my bug report: [paste the filled-in template from BUILD.md Part C §1]

---

## Appendix — Documentation index & traceability

Cushn's documentation is **5 files**. They share one set of IDs, so a requirement can be followed from the business need to the screen, the rule, the data and the code. An ID is defined in exactly one place; other places link to it.

### 1. Document map

| File | Parts | Owner roles | Answers |
|---|---|---|---|
| `HACKATHON.md` | Rules, judging, partners, setup, Git/security/README rules, playbook, open questions, prompts, this index | Hackathon strategist, PM | What must we satisfy, and how do we work? |
| [`PRODUCT.md`](PRODUCT.md) | A Product requirements · B UX design (personas, journeys, flows, screens) · C SRS (requirements, business rules, validation, errors, acceptance tests) | PM, UX designer, business analyst | What are we building, for whom, and exactly how must it behave? |
| [`DESIGN.md`](DESIGN.md) | A Brand · B Design system · C UI spec · D Component spec · E UX writing · F Accessibility · G Design QA | Brand, UI, design-system, a11y, design-QA roles | How does it look, read and behave on every screen? |
| [`TDD.md`](TDD.md) | Architecture, stack, components, schema, API, integrations (pm-AMM, Phoenix, Jupiter, Pyth, OrbitFlare, Solflare), security, deployment, testing, risks, decisions · Appendix A data flow | Architect, tech lead | How is it built technically? |
| [`BUILD.md`](BUILD.md) | A Build plan · B Development protocol · C Debugging · D Landing page & frontend tooling · E Feature guide | Tech lead, QA | In what order do we build, how do we test/approve, and what's been built? |

**Reading order for Claude Code:** `HACKATHON.md` → `PRODUCT.md` → `DESIGN.md` → `TDD.md` → `BUILD.md`. When building a feature, open its row in `BUILD.md` Part A and follow its Refs.

### 2. Shared ID conventions

| Prefix | Meaning | Defined in |
|---|---|---|
| `G-` | Product goal | PRODUCT.md Part A |
| `P-` | Persona | PRODUCT.md Part B |
| `UF-` | User flow | PRODUCT.md Part B |
| `S-` | Screen | PRODUCT.md Part B (inventory), DESIGN.md Part C (full spec) |
| `C-` | UI component | DESIGN.md Part B (feature components detailed in Part D) |
| `F-` | Functional requirement | PRODUCT.md Part C (summarised in Part A and TDD) |
| `BR-` | Business rule | PRODUCT.md Part C |
| `V-` | Validation rule | PRODUCT.md Part C |
| `E-` | Error / system response | PRODUCT.md Part C (exact wording: DESIGN.md Part E) |
| `AC-` | Acceptance criterion | PRODUCT.md Part C |
| `DP-` | Data-flow process | TDD.md Appendix A |
| `DS-` | Data store | TDD.md Appendix A |
| `D-` | Technical decision (old `ADR-` IDs map to D-2…D-9) | TDD §22 |
| `R-` | Risk | TDD §21 |

**Rule:** an ID is defined in exactly one document. Other documents link to it and never redefine it. If a value changes (e.g. a cap), change it in its home document, then search the set for the ID.

---

### 3. Key product constants

These are defined in [PRODUCT.md Part C](PRODUCT.md#3-business-rules) and repeated here for quick reference only.

| Constant | Value | Rule |
|---|---|---|
| Assets | SOL, ETH, BTC (wBTC) | BR-01 |
| Venues | Phoenix (isolated) + Jupiter Perps; order set by Day 2 test (TDD D-10) | BR-01 |
| Judging partners | Phoenix (venue) · Solflare (deeplink, in-app browser, alerts) · World (design input) | TDD §13 |
| Payout | 1 USDC per YES token | BR-02 |
| Strike grid | SOL $0.50 · ETH $5 · BTC $50 steps | BR-03 |
| Cover lengths | 5m, 15m, 1h, 4h, 24h, 7d, 30d | BR-05 |
| Expiries | Fixed UTC schedule; markets created on first request, shared after | BR-05, BR-06 |
| New-market cap | 10/day mainnet, 50/day devnet | BR-06 |
| Coverage options | 50%, 75%, 100% of margin | BR-04 |
| Swap fee | 2% of the USDC leg (1% to Cushn as market creator) | BR-08 |
| Per-cover cap | 500 YES (≤ 24h), 200 YES (7d, 30d) | BR-07 |
| Touch rule | Pyth price crosses strike before expiry; conf ≤ 0.5%, age ≤ 10 s | BR-10 |
| Quote validity | 15 s | BR-13 |

---

### 4. Traceability matrix

| Requirement | User flow | Screens | Business rules | Data-flow process | Component (TDD §8) |
|---|---|---|---|---|---|
| F-01 Connect wallet, read positions | UF-01 | S-01, S-02, S-03 | BR-01 | DP-1 | Web app, perps-adapter |
| F-02 Compute liq price, strike, size | UF-02 | S-04 | BR-03, BR-04 | DP-2 | core |
| F-03 Quote cost incl. fee | UF-02 | S-04, S-05 | BR-08, BR-13 | DP-2 | pm-amm-client |
| F-04 Buy YES (user-signed) | UF-02 | S-05, S-06 | BR-07, BR-14 | DP-3 | Web app, pm-AMM |
| F-05 Get-or-create markets | UF-02, UF-04 | S-04 | BR-03, BR-05, BR-06 | DP-4 | Keeper, API |
| F-06 Detect touch, resolve | UF-05, UF-08 | S-08, S-09 | BR-10, BR-11 | DP-5 | Resolver |
| F-07 Redeem payout | UF-06 | S-08, S-06 | BR-02, BR-12 | DP-3 | Web app, pm-AMM |
| F-08 Public proof page | UF-08 | S-09 | BR-10 | DP-7 | API, Web app |
| F-09 Public stats | UF-08 | S-10 | — | DP-6, DP-7 | Indexer, API |
| F-10 Coverage % selector | UF-02 | S-04 | BR-04 | DP-2 | core |
| F-11 Telegram alerts | UF-05 | S-12 | — | DP-8 | Worker |
| F-12 Choose cover length | UF-02 | S-04 | BR-05 | DP-2 | Web app |
| F-13 Market status in builder (merged into F-05) | UF-04 | S-04 | BR-06, BR-09 | DP-4 | Web app |
| F-14 Phoenix + Jupiter adapters | UF-01 | S-03 | BR-01 | DP-1 | perps-adapter |
| F-18 Open in Solflare | UF-01 | S-01 | — | — | Web app |
| F-15 Manual cover | UF-03 | S-11, S-04 | BR-03, BR-15 | DP-2 | Web app |
| F-16 Buying kill switch | — (admin) | S-04 banner | BR-16 | DS-4 | API, config |
| F-17 Risk disclosure | UF-01, UF-02 | S-13 | BR-17 | DS-5 | Web app |

---

### 5. Change log

| Version | Date | Change |
|---|---|---|
| 0.1 | Nov 17, 2026 | Architecture draft (as "Wickguard") |
| 0.2 | Nov 17, 2026 | Renamed to Cushn; added ETH/BTC, trader-chosen length, mobile-first; full doc set 00–06 |
| 0.3 | Nov 17, 2026 | 06 replaced by root `TDD.md`; D-1 demand-driven markets approved and applied |
| 0.4 | Nov 17, 2026 | Design pack: Brand, Design System (replaces 03 UI Design Spec), UI Spec, Component Spec, UX Writing, Accessibility (WCAG 2.2), Design QA |
| 0.5 | Dec 1, 2026 | Hackathon live: dates, prizes, rules, judging partners; Phoenix + Solflare integration (TDD D-10, D-11) |
| 0.6 | Dec 1, 2026 | **Consolidated 19 files into 5:** HACKATHON, PRODUCT, DESIGN, TDD, BUILD |

### 6. Open items that affect several docs

0. ~~D-1 demand-driven market model~~ — **approved Nov 17**; BR-03, BR-05, BR-06, BR-09, AC-06, AC-15 and UF-04 updated.
1. Can a pm-AMM market resolve early or stop swaps after a touch? → affects BR-11, UF-06, R-1. Ask Mathis (@mathis_btc).
2. Which oracle does Jupiter use for liquidations? → affects BR-10, R-3. Ask the Jupiter dev Discord.
3. ~~Hackathon start time, solo entries, prior code~~ — answered Dec 1 (§2, §3.5). AI use still not addressed → disclose in README.
4. Phoenix position data for isolated positions (TDD Q-13) → ✅ Day 2 test done (Dec 2): data available, liquidation price via SDK margin calculator; verify on a real isolated position in Feature 6.
5. Solflare notifications access (TDD Q-14) → email Solflare.
