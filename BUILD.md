# Cushn — Build (plan · protocol · debugging · tooling)

> One of 5 Cushn docs: `HACKATHON.md` · `PRODUCT.md` · `DESIGN.md` · `TDD.md` · `BUILD.md`. IDs (F-, BR-, S-, C-, D-…) are unchanged.

## Contents

- [Part A — Build plan](#part-a--build-plan)
- [Part B — Development protocol](#part-b--development-protocol)
- [Part C — Debugging](#part-c--debugging)
- [Part D — Landing page & frontend tooling](#part-d--landing-page--frontend-tooling)
- [Part E — Feature guide](#part-e--feature-guide)

---

# Part A — Build plan

> Source: formerly `BUILD.md Part A`

> Feature-by-feature build plan. Follows `BUILD.md Part B`:
> **build → explain → test technically → I test → break it → fix → review → update BUILD.md Part E (Feature guide) → I approve → commit → push → next.**
>
> Sources: `HACKATHON.md` (rules, judging, setup), `TDD.md` (technical design) `PRODUCT.md` and `DESIGN.md` (IDs like F-, S-, BR-, AC- come from `PRODUCT.md` Parts B–C).
> Status key: ⬜ not started · 🟨 in progress · 🟦 waiting for my test · ✅ approved + pushed · ✂️ cut

Last updated: Nov 17, 2026

---

## 1. Project overview

**Cushn: liquidation cover for Solana perps.** A trader with a Jupiter perp position buys YES on a pm-AMM market "price touches $X before time T", where X sits at their liquidation price. If price touches, each YES token pays 1 USDC at expiry.

- Hackathon: Solana Foundation *Perps and Prediction Markets*, live since **Dec 1**, deadline **Dec 8, 2026, 4:00 PM ET (10:00 PM Lagos)** (submit by Dec 7).
- Tracks: main track + pm-AMM bounty (traction is the biggest judging weight).
- Stack: pnpm monorepo, Next.js PWA, Node worker, Postgres, `@pm-amm/sdk`, Phoenix (`@ellipsis-labs/rise`) + Jupiter Perps, Pyth.
- Judging partners: **Phoenix** (venue), **Solflare** (wallet surface: deeplink, in-app browser, optional notifications), **World** (design input only). TDD D-10, D-11.
- No custom Solana program.

## 2. How to read a stage

Every feature below lists:
- **Does** — what it's for
- **User can** — what I can do when it's finished
- **Needs** — features it depends on
- **Test** — how we check it (technical + my hands-on test)
- **Done when** — must be true before moving on
- **Refs** — IDs in `PRODUCT.md`, `DESIGN.md`, `TDD.md`

Mock data is allowed only where marked 🧪, and must say what replaces it.

---

## 3. Feature list and order

| # | Feature | Priority | Needs | Status |
|---|---|---|---|---|
| 0 | Environment, repo, README v1 | Must | — | ✅ |
| 1 | Monorepo skeleton + landing page online + phone access | Must | 0 | ✅ |
| 2 | pm-AMM proof script (create → buy → resolve → redeem on devnet) | Must | 0 | ✅ |
| 3 | `core` maths package with tests | Must | 1 | ✅ |
| 4 | Design tokens + base components | Must | 1 | ✅ |
| 5 | Wallet connect + network check | Must | 4 | ✅ |
| 6 | Positions screen (Phoenix + Jupiter adapters; Day 2 Phoenix test decides order) | Must | 3, 5 | ✅ |
| 7 | Database + worker skeleton + `/health`, `/config` | Must | 1 | ✅ |
| 8 | Keeper: get-or-create markets on the strike/expiry grid (D-1) | Must | 2, 7 | ✅ |
| 9 | Cover builder with live quote | Must | 3, 6, 8 | ✅ |
| 10 | Buy flow + risk disclosure + tx status | Must | 9 | ✅ |
| 11 | Indexer + My covers + Cover detail | Must | 7, 10 | ✅ |
| 12 | Resolver + proof page | Must | 8, 11 | ✅ |
| 13 | Redeem | Must | 12 | ✅ |
| 14 | Stats page + live stats on landing | Must | 11 | ✅ |
| 15 | Kill switch | Must | 7, 9 | ✅ |
| 16 | Manual cover | Should | 9 | ✅ |
| 17 | ~~On-demand cover lengths~~ merged into 8 (D-1) | — | — | ✂️ |
| 18 | PWA + mobile polish pass | Must | 1–14 | ✅ |
| 19 | Mainnet launch with caps + evidence | Must | all Musts | ⏸ Parts 1–2 done (evidence, preflight, reclaim); launch paused: Benjamin decided Dec 4 to stay on devnet for now |
| 20 | Alerts: Solflare notifications (if access) or Telegram | Should | 12 | ✅ |
| 22 | Blink: buy cover from a shared link (Solana Action) | Should | 10 | ✅ |
| 23 | Reserves panel on `/stats` | Should | 14, 19 | ✅ |
| 24 | Get test money (devnet): one-tap test USDC + SOL faucet link | Should | 10 | ✅ |
| 25 | Live view: payout multiple on quotes, live price on covers, open markets on `/stats` | Should | 11, 14, 22 | ✅ |
| 26 | Exposure limits: cap open cover per asset + direction and in total (BR-07b, F-24) | Should | 10, 22, 23 | ✅ |
| 27 | Outside depositors: any wallet can add liquidity to a Cushn market and collect its share after settlement (pm-AMM per-wallet LP positions) | Should | 26 | ✅ |
| 28 | Hedging: hedge plan from open cover (perp short size per asset); execution needs mainnet and real funds, so devnet shows the plan only | Could | 26 | ✅ |
| 21 | Final end-to-end test, README, videos, submission | Must | all | 🔄 |

**Order (Dec 3):** 19 → 20 → 22 → 24 → 23 → 21. Benjamin approved 22 and 23 on Dec 3 and asked to keep 20 in. 24 added and put before 23 on Dec 3 (testers were stuck on "You have $0.00" holding Circle devnet USDC).

**Cut line:** if we're behind on build day 5, cut 23, then 22, then 16 (in that order). Never cut 19 — traction is the biggest bounty weight. 20 stays in (Benjamin, Dec 3).

```mermaid
flowchart LR
  F0[0 Setup] --> F1[1 Skeleton] & F2[2 pm-AMM script]
  F1 --> F3[3 core] & F4[4 UI kit] & F7[7 DB + worker]
  F4 --> F5[5 Wallet]
  F3 & F5 --> F6[6 Positions]
  F2 & F7 --> F8[8 Keeper]
  F3 & F6 & F8 --> F9[9 Builder]
  F9 --> F10[10 Buy] --> F11[11 Covers] --> F12[12 Resolver] --> F13[13 Redeem]
  F11 --> F14[14 Stats]
  F9 --> F15[15 Kill switch] & F16[16 Manual]
  F13 & F14 --> F18[18 PWA polish] --> F19[19 Mainnet] --> F21[21 Submit]
  F12 --> F20[20 Telegram]
  F10 --> F22[22 Blink]
  F14 & F19 --> F23[23 Reserves]
  F10 --> F24[24 Test money]
  F11 & F14 & F22 --> F25[25 Live view]
```

**Timing.** Stage 0 can happen now. Whether feature code may be written before the official start is still an open question (`HACKATHON.md` §11). Until it's answered, only spikes and throwaway experiments happen before the start; the real repo history starts at the official start.

---

## 4. Stages

### Stage A — Foundations

#### Feature 0 · Environment, repo, README v1
| | |
|---|---|
| Does | Gets my Windows machine ready and creates the GitHub backup from hour one |
| User can | Run `git`, `node`, `pnpm`, `solana`; see a private `cushn` repo on GitHub with a README |
| Needs | — |
| Test | Every check command in `HACKATHON.md` §6 prints a version; `git check-ignore .env` prints `.env`; `git log origin/main -1` shows the first commit (decision Dec 1: work is pushed to the session's `claude/...` branch and merged to `main` later, so the check runs against that branch) |
| Done when | All tools installed and verified; `.gitignore`, `.env.example`, README v1 pushed; push verified |
| Refs | `HACKATHON.md` §6, §7 |

#### Feature 1 · Monorepo skeleton + landing page online + phone access
| | |
|---|---|
| Does | Creates `apps/`, `packages/`, CI, lint/format/test configs and a static landing page |
| User can | Open the landing page on my laptop, on my phone over Wi-Fi, and at a public Vercel URL |
| Needs | 0 |
| Test | `pnpm build`, `pnpm lint`, `pnpm test` pass; CI green; open `http://<laptop-LAN-IP>:3000` on my phone (Next dev server started with `-H 0.0.0.0`, Windows firewall allowed for Node on private networks) |
| Done when | Landing (S-01, static copy 🧪 stats are placeholders → replaced in Feature 14) loads on phone and Vercel |
| Refs | S-01 · `TDD.md` §5.1, §9.1 |

#### Feature 2 · pm-AMM proof script (riskiest piece)
| | |
|---|---|
| Does | Proves our code can create a market, buy YES, resolve and redeem on devnet |
| User can | Run one command and watch each step print with explorer links |
| Needs | 0 (devnet keypair, devnet SOL, mUSDC from the faucet) |
| Test | `pnpm --filter pm-amm-client demo` creates a 5-minute market, buys YES, waits, resolves YES, redeems; I open each tx on the explorer; run it twice to check nothing breaks on reruns |
| Done when | Full cycle works twice; wrapper functions (`createMarket`, `deposit`, `quote`, `buy`, `resolve`, `redeem`) exist and are typed |
| Refs | F-04, F-05, F-06, F-07 · `HACKATHON.md` §5.1 |

#### Feature 3 · `core` maths package
| | |
|---|---|
| Does | Pure functions: liquidation price, strike on the grid, next scheduled expiry, cover size, fees, basis gap |
| User can | Run tests; open a temporary `/dev/calc` page, type position values and see the numbers (page removed before submission) |
| Needs | 1 |
| Test | Unit tests cover AC-03 and AC-12 plus edge cases (short positions, strike too close to price, expiry mapping across midnight/Monday/month end, 0 margin, huge numbers, caps); the worked example ($150, 10x, $100 → liq $135, 100 tokens, fee $0.16) matches |
| Done when | All tests pass; money kept in integer base units |
| Refs | F-02, F-10 · BR-03, BR-04, BR-07, BR-08, BR-15 · AC-03, AC-12 |

#### Feature 4 · Design tokens + base components
| | |
|---|---|
| Does | Turns the UI spec into Tailwind tokens and reusable components |
| User can | Open `/dev/kit` and see every component in every state, on phone and desktop |
| Needs | 1 |
| Test | Each component shows default/pressed/disabled/loading; contrast check; 375 px and 1440 px screenshots |
| Done when | C-01, C-02, C-05, C-06, C-07 (cushion meter), C-10, C-11, C-12, C-15 built |
| Refs | `DESIGN.md Part B` §2–§6 · `DESIGN.md Part A` §3 · `DESIGN.md Part D` · `DESIGN.md Part F` |

### Stage B — Trader sees their position

#### Feature 5 · Wallet connect + network check
| | |
|---|---|
| Does | Connects Phantom/Solflare/Backpack (+ Mobile Wallet Adapter on Android) and warns on the wrong network |
| User can | Connect, see a short address, disconnect, see a banner if the wallet is on the wrong cluster |
| Needs | 4 |
| Test | Connect / reject / disconnect / refresh mid-session / wrong network; on desktop and inside **Solflare's and Phantom's** mobile in-app browsers (both Must — judging partners) |
| Done when | UF-01 works up to "read positions"; E-01 and E-03 shown correctly |
| Refs | F-01 · S-02 · UF-01 · E-01, E-03 |

#### Feature 6 · Positions screen (Phoenix + Jupiter adapters)
> **Step 1 — Phoenix test (1–2 h, Day 2):** with `@ellipsis-labs/rise`, read a test wallet's **isolated** Phoenix position: size, entry, margin, liquidation estimate (TDD §13.2a, Q-13). **Pass →** build the Phoenix adapter first, Jupiter second. **Fail →** Jupiter first; Phoenix goes to the roadmap (R-13). Tell me the result before continuing.
>
> **Result (Dec 2):** done early as a read-only check (TDD Q-13). Data available; liquidation price via the SDK margin calculator; not yet run on a real isolated position. **Benjamin approved Phoenix first, Jupiter second** (D-10). Feature 6 starts by running the calculation on a real isolated position (address needed).

| | |
|---|---|
| Does | Reads the wallet's Phoenix (isolated) and Jupiter perp positions and lists them with liquidation price/estimate, distance and venue label |
| User can | See my real positions (mainnet, read-only) or the empty state with "Cover manually" |
| Needs | 3, 5 |
| Test | A wallet with a position and one without; pull to refresh; API/RPC failure shows E-10; numbers checked against phoenix.trade and jup.ag; Phoenix cross positions explained and routed to manual cover |
| Done when | AC-01 and AC-02 pass |
| Refs | F-01, F-14 · S-03 · UF-01 · DP-1 · AC-01, AC-02 · TDD D-4, D-10, §13.2a |

### Stage C — Markets exist

#### Feature 7 · Database + worker skeleton
| | |
|---|---|
| Does | Postgres schema (markets, covers, touch_proofs, config, alert_links) and a worker with `/health` and `/config` |
| User can | Open `/health` and `/config` in the browser and see JSON |
| Needs | 1 |
| Test | Migrations run on a fresh DB; worker restarts cleanly; no DB URL in the frontend bundle |
| Done when | Worker deployed (Railway/Render) and reachable; `.env.example` updated |
| Refs | `TDD.md` §10–12 · DS-1–DS-6 |

#### Feature 8 · Keeper: get-or-create markets (D-1)
| | |
|---|---|
| Does | Opens a market the first time a trader needs (asset, direction, grid strike, scheduled expiry), seeds it, and returns the same market to everyone after |
| User can | Call `POST /markets/request` from a test page with a signed message; see the market appear on the pm-AMM reference app; request it again and get the same market |
| Needs | 2, 7 |
| Test | Two requests at the same time create one market; invalid strike (off-grid, too close to price) and non-scheduled expiry rejected (V-12); daily cap reached → E-09; rate limit → E-12; worker restart creates no duplicates; low-balance alert fires |
| Done when | AC-06 and AC-15 pass on devnet |
| Refs | F-05, F-13 · BR-03, BR-05, BR-06, BR-07, BR-09 · DP-4 · TDD D-1, §12 |

### Stage D — Buying cover

#### Feature 9 · Cover builder with live quote
| | |
|---|---|
| Does | Pre-filled cover with strike, length chips, coverage %, quote, basis gap, cushion meter |
| User can | Tap "Cover" on a position and play with length/strike/coverage, watching the price update |
| Needs | 3, 6, 8 |
| Test | Quote refreshes every 5 s; expires at 15 s; exact end time shown per length; "new market" flow opens a market then quotes; gap warning > 3%; caps reduce amounts (E-13) |
| Done when | AC-03, AC-04, AC-14 pass |
| Refs | F-02, F-03, F-10, F-12, F-13 · S-04 · UF-02, UF-04 · BR-03–BR-08, BR-13–BR-15 |

#### Feature 10 · Buy flow + disclosure + tx status
| | |
|---|---|
| Does | Review sheet, first-time disclosure, wallet signature, pending/success/fail screen |
| User can | Buy real devnet cover end to end |
| Needs | 9 |
| Test | Reject signature; not enough USDC; not enough SOL; quote goes stale; double-tap confirm (must not double-buy); refresh during pending |
| Done when | AC-05 and AC-18 pass; E-01, E-02, E-04, E-05, E-07 behave as specified |
| Refs | F-04, F-17 · S-05, S-06, S-13 · V-01–V-09 |

### Stage E — After buying

#### Feature 11 · Indexer + My covers + Cover detail
| | |
|---|---|
| Does | Records purchases from the chain and shows them grouped by status |
| User can | See my cover in My covers within 10 s, open its detail with countdown and cushion meter |
| Needs | 7, 10 |
| Test | Buy twice quickly; restart worker; duplicate events ignored; refresh keeps data; another wallet can't see my list |
| Done when | AC-05 (indexing part) passes; nightly re-index script works |
| Refs | S-07, S-08 · DP-6 · DS-2 |

#### Feature 12 · Resolver + proof page
| | |
|---|---|
| Does | Watches Pyth, marks touches, resolves after expiry, publishes proof |
| User can | Watch a short devnet market (5m, strike near spot) get touched and resolved; open `/proof/:market` without a wallet |
| Needs | 8, 11 |
| Test | Touch case; no-touch case; stale/wide-confidence prices ignored; worker restarted mid-market backfills; resolve is idempotent |
| Done when | AC-07, AC-08, AC-10 pass |
| Refs | F-06, F-08 · S-09 · BR-10, BR-11 · DP-5 · E-15, E-16 |

#### Feature 13 · Redeem
| | |
|---|---|
| Does | Turns winning YES into USDC |
| User can | Tap Redeem on a won cover and see USDC arrive |
| Needs | 12 |
| Test | Redeem once; tap twice; try on a lost cover (button hidden); refresh after redeem |
| Done when | AC-09 passes |
| Refs | F-07 · UF-06 · BR-02, BR-12 |

#### Feature 14 · Stats page + live stats on landing
| | |
|---|---|
| Does | Users, covers, volume, fees, payouts, recent resolutions — public |
| User can | Open `/stats` with no wallet; see the same numbers on the landing page |
| Needs | 11 |
| Test | Totals match a re-index from signatures (AC-11); empty state when zero |
| Done when | Placeholder stats from Feature 1 replaced |
| Refs | F-09 · S-10, S-01 · DP-7 · AC-11 |

#### Feature 15 · Kill switch
| | |
|---|---|
| Does | Lets me pause new purchases without touching existing covers |
| User can | Flip `buying_paused` and see the banner; redeem still works |
| Needs | 7, 9 |
| Test | AC-17; flip back on and buying returns |
| Done when | AC-17 passes; the admin path isn't reachable from the public app |
| Refs | F-16 · BR-16 · E-14 |

### Stage F — Should-haves (cut in reverse order if late)

#### Feature 16 · Manual cover
| | |
|---|---|
| Does | Cover without a detected position |
| User can | Enter asset, side, liquidation price, margin → go to the builder |
| Needs | 9 |
| Test | Empty fields, letters, spaces, negative numbers, price on the wrong side of spot, huge values (V-10, V-11) |
| Done when | AC-16 passes |
| Refs | F-15 · S-11 · UF-03 · E-11 |

#### Feature 17 · ✂️ Merged into Feature 8
On-demand markets are now how every market is created (TDD D-1).

### Stage G — Ship

#### Feature 18 · PWA + mobile polish pass
| | |
|---|---|
| Does | Installable app, offline banner, **"Open in Solflare" button** (browse deeplink, TDD §13.6) on mobile S-01, every screen checked on my phone and in Solflare + Phantom in-app browsers |
| User can | Add Cushn to my home screen and use the full journey on my phone |
| Needs | 1–14 |
| Test | Phone checklist from `BUILD.md Part B` Phase 4 on every screen (portrait + landscape); Lighthouse mobile ≥ 90; Phantom and Solflare in-app browsers |
| Done when | No overflow, all tap targets ≥ 44 px, main journey < 30 s on phone |
| Refs | `DESIGN.md Part C` §14 · `DESIGN.md Part F` §6 · `DESIGN.md Part G` · TDD D-8 |

#### Feature 19 · Mainnet launch with caps + evidence
| | |
|---|---|
| Does | Runs the keeper on mainnet with small seeds and caps; collects traction. Tools (Dec 3): `admin limits`, `preflight`, `evidence`. **Reclaim** (Dec 3, D-12): after each market resolves, the keeper claims back its leftover |
| User can | Buy real cover with real USDC; share the link with traders |
| Needs | All Musts |
| Test | One full real cycle by me first with $1–$5; then invite testers; kill switch tested on mainnet |
| Done when | Real users, covers, volume, fees on `/stats`; signatures exported to `evidence/` |
| Refs | G-1, G-2 · TDD R-1, R-4, §16.3 |

**⚠ Asks for my explicit approval before spending any real SOL or USDC.** Approved budget: 2 SOL + $400 USDC, $20 seed, 10 new markets/day (TDD §24.1).

#### Feature 20 · Alerts (Solflare notifications or Telegram)
| | |
|---|---|
| Does | Alerts on touch, resolution and expiry — in the Solflare wallet's notification centre if Solflare grants access (TDD §13.6, Q-14), otherwise Telegram |
| User can | Get a wallet notification (or Telegram message) when my cover is touched or ready to redeem |
| Needs | 12; Solflare access |
| Test | AC-13; unlink/opt-out; tokens/keys never in the frontend |
| Done when | AC-13 passes |
| Refs | F-11 · S-12 · DP-8 |

#### Feature 22 · Blink: buy cover from a shared link
| | |
|---|---|
| Does | A Solana Action (`/api/actions/...` + `actions.json`) that returns the same buy transaction as Feature 10, so a Cushn link shared on X, Telegram or Discord shows a "Buy cover" card in Phantom/Solflare |
| User can | Buy cover from a shared link without opening the app |
| Needs | 10 |
| Test | Action answers with the spec's headers and shapes (checked live); kill switch refuses; caps and disclosure respected; devnet buy from the card on Cushn's own `/blink/<market>` page (S-14) indexed. *(Changed Dec 3: dial.to, the planned inspector, was paused by its owner during the test, so Cushn renders the Action itself; see TDD §13.5b)* |
| Done when | A real devnet cover bought from the Blink shows on My covers |
| Refs | F-20 |

#### Feature 24 · Get test money (devnet)
| | |
|---|---|
| Does | Devnet only: a "Get 1,000 test USDC" button (Cushn's `/api/faucet` → the pm-AMM faucet) on the review sheet when a buy is short of USDC and on Positions when the wallet has no mUSDC; a link to faucet.solana.com when SOL is short; the devnet "not enough USDC" message names pm-AMM mUSDC and says Circle devnet USDC doesn't work |
| User can | Try Cushn on devnet without a terminal |
| Needs | 10 |
| Test | Faucet replies mapped (sent / once-per-hour / down); bad address refused; nothing shown on mainnet; a fresh phone wallet gets mUSDC and buys |
| Done when | A tester with only devnet SOL (or Circle devnet USDC) gets test USDC from the app and buys a cover |
| Refs | F-22 |

#### Feature 25 · Live view (added Dec 3, from World's "Up or Down" screens)
| | |
|---|---|
| Does | (1) The builder's quote and the Blink size options show the payout multiple, payout ÷ cost rounded down ("If hit, that pays 16x what you pay", "$100 payout · costs $3.12 (32x)"). (2) Live covers on My covers show "Now $72.00 · $6.00 (8.3%) to the strike" with an arrow (warn colour within 2%) and a pulsing dot by the countdown. (3) `/stats` lists up to 10 markets open to new cover now (live, not touched, ≥ 60 s left, BR-14), soonest end first, each with a countdown, what real traders hold, and "Get this cover" → `/blink/<market>` |
| User can | See at a glance what cover pays back, how close a live cover is, and which markets they can join now |
| Needs | 11, 14, 22 |
| Test | Multiple maths and rounding; live line from the price feed; worker lists only open markets (touched and < 60 s left excluded, Cushn's wallets excluded); empty and older-worker states |
| Done when | The three show on the deployed app with real devnet data |
| Refs | F-23 |

#### Feature 23 · Reserves panel on `/stats`
| | |
|---|---|
| Does | Shows Cushn's money: seeded, still at risk in open markets (max payout), claimed back after settlement |
| User can | See that Cushn can pay what it promises |
| Needs | 14, 19 (reclaim) |
| Test | Numbers match the database and the evidence export; internal wallets excluded as in D-6 |
| Done when | Panel live on `/stats` with the devnet numbers |
| Refs | F-21 |

#### Feature 21 · Final end-to-end test, README, videos, submission
| | |
|---|---|
| Does | `BUILD.md Part B` Phases 9–10 |
| User can | Demo the main journey confidently, three times in a row |
| Needs | All |
| Test | First-time user, returning user, mistake-maker, slow connection, phone, judge |
| Done when | README final (cadence standard), repo public, videos ≤ 3:00 and ≤ 5:00, compliance checklist in `HACKATHON.md` §3.6 all ticked, submitted by Dec 4 |
| Refs | `HACKATHON.md` §3, §8, §10 |

---

## 5. Gate before moving to the next feature

A feature is ✅ only when all of these are true:

- [ ] Built, and only that feature
- [ ] Technical checks pass (build, lint, tests, console clean, old features still work)
- [ ] I tested it myself with the hands-on guide
- [ ] Break-it tests done (forms, buttons, navigation, refresh, errors, network)
- [ ] Checked on my phone
- [ ] `DESIGN.md Part G` checklist passed for the screens touched (no S1/S2 open)
- [ ] Problems I reported are fixed
- [ ] Self-review done (functionality, security, reliability, UX, hackathon readiness)
- [ ] `BUILD.md Part E (Feature guide)` updated
- [ ] I said "approved"
- [ ] Committed with a clear message, no secrets staged, push verified

## 6. Progress log

| Date | Feature | Result | Commit |
|---|---|---|---|
| Dec 1 | 0 | ✅ Approved. All tools verified on Benjamin's PC; devnet authority + trader wallets funded; pm-AMM quickstart created a devnet market and bought YES; repo files pushed to `claude/relaxed-ride-hmo9gk` | `1a00a63`, `59ae013`, + Feature 0 completion commit |
| Dec 1 | 1 | ✅ Approved. Landing page live at https://cushn-web-6euh.vercel.app; CI green; tested on laptop, phone and Vercel | `c255a7e` (review) + approval commit |
| Dec 2 | 2 | ✅ Approved. Full create → buy → resolve → redeem cycle ran twice on Benjamin's PC (authority wallet) and twice in the cloud; Q-3 measured; 330 s minimum found | `0343480` (review) + approval commit |
| Dec 2 | 3 | ✅ Approved. `packages/core` with 30 tests; `/dev/calc` checked by Benjamin | `07cb6c4` (review) + approval commit |
| Dec 2 | 4 | ✅ Approved. 9 base components + `/dev/kit`; axe 0 violations; Phoenix Day 2 test done and D-10 decided (Phoenix first) | `f76cca3` (review) + approval commit |
| Dec 2 | 5 | ✅ Approved. Wallet connect, address menu, app shell; e2e checked with a Wallet Standard test wallet | `d6a660d` (review) + approval commit |
| Dec 2 | 6 | ✅ Approved (option A). AC-02 ✅; live data ✅ (0.7 s API, 0.9 s to cards). **AC-01 exact Phoenix liquidation match still open**: needs a real isolated position (Benjamin has no mainnet SOL yet; recheck with first real position or testers, Feature 19). **Dec 3:** same calculator checked on a real Phoenix cross account (leaderboard wallet, 22 positions): BNB/BTC/LIT liquidation prices within 0.31% of Phoenix's own (prices moved between reads); exact isolated match still open | `6770092` (review) + approval commit |
| Dec 2 | 7 | ✅ Approved. Migrations ran on Neon from Benjamin's PC (`0001_init.sql`), then Render reused them (`[]`); worker live at https://cushn-worker.onrender.com (`/health` ok, `/config` ok); UptimeRobot pings `/health` every 5 min | `5cb6e6c` (review), `854b85e`, `449275d` (fixes) + approval commit |
| Dec 2 | 8 | ✅ Approved. Real devnet market created by the keeper from Benjamin's PC via `/dev/keeper` (`CUTceap3q5weCyLFJejFJSZT1Dd1GxCFGNgGcZYc5Z2p`, SOL down 65.5, ends exactly 12:00:00 UTC, start price 1%); OFF_GRID refusal checked by hand; rate limit, too-close, low balance, concurrency and restart covered by automated tests (Benjamin chose shorter hand tests to move faster) | `98ad789` (review) + approval commit |
| Dec 2 | 9 | ✅ Approved (option B: live-quote check moved to Feature 10, when test USDC is topped up). Benjamin opened the builder on his PC (prices refreshing, lengths, strike, coverage); Claude ran it for real at iPhone size against the devnet market (quote $2.48 for 100 YES, no overflow, no errors); AC-03/AC-04/AC-14 covered by tests | `575fa32` (review) + approval commit |
| Dec 2 | 10 | ✅ Approved. First real devnet cover bought from Benjamin's PC: disclosure tick → wallet sign → "You're covered" (tx `ozCrF689…`, success, Cushn earned its 1% creator fee). That buy got 99.85 of 100 YES → bug 1 fixed (`43b494c`) and checked on the live market (old 99.16 vs new 100.00 YES after 60 s); a second hand-made buy with the fix was not reported. AC-18, E-01/E-02/E-04/E-05 and double-tap covered by tests | `efe6628` (review), `ebdf268`, `43b494c` + approval commit |
| Dec 2 | 11 | ✅ Approved. My covers listed the real devnet cover from the chain (99.85 YES, Resolving); a new buy after the bug 1 fix showed 101.06 = $101.06 (never below the promise) with countdown and buy link; worker restart → no duplicates. Bug 2 (out-of-order RPC batch) fixed before review; nav highlight bug found from screenshots and fixed (`66ea390` broke 4 tests, fixed in `4eea347`) | `fcf631f` (review), `66ea390`, `4eea347` + approval commit |
| Dec 2 | 12 | ✅ Approved. Resolver on Benjamin's PC settled his 3 ended devnet markets NO on-chain within ~20 s of start (e.g. tx `4jgSJUXJ…`, ResolveMarket success). Q-16 changed A → B (Pyth keys paid-only): prices from Pyth's on-chain accounts, freshest of 8 shards; live BTC touch at $59,365.85 ± $32.44. Bug 3 found from that tx and fixed (`d9ca6d3`) | `c2b012d` (review), `bdee678`, `d9ca6d3` + approval commit |
| Dec 3 | 13 | ✅ Approved. Real win on devnet from Benjamin's PC: bought $102.44 cover on `HqLqtrRS…` (SOL below $66, 5 min), `dev-touch` → Touched, resolver settled YES at the end, Redeem → "$102.44 USDC is in your wallet."; Covers → Redeemed. First attempt missed its market's end (a `dev-touch` DB error, then the market resolved NO correctly); bugs 4–6 fixed along the way | `7f39ee7` (review), `6cb980f`, `f3d55a6` + approval commit |
| Dec 3 | 14 | ✅ Approved. `/stats` and landing matched the worker's raw `/stats` (1 trader, 2 covers, $0 paid) and after the win showed 4 covers, $8.00 volume, $0.16 fees, **$102.44 paid out**, "Touched · paid" linking to its proof. AC-11 totals covered by tests | `cdd2409` (review) + approval commit |
| Dec 3 | 15 | ✅ Approved with 13–14. Pause/resume, banner, refused buys/markets, redeem still allowed and fail-closed behaviour covered by automated tests; Benjamin did not hand-run the pause/resume steps (re-check during Feature 21's end-to-end test) | `e9d65a4` (review) + approval commit |
| Dec 3 | 16 | ✅ Approved. From Benjamin's PC: Positions → "Cover manually" → SOL long, liq $67, margin $100 → builder ($67.00 strike) → opened a new 15 min market and bought a real devnet cover ($100.55 if hit, tx `4ZN6gnDQ…`). Empty, wrong-side, >50% and margin-range checks covered by 12 tests. The first Open market failed silently: keeper wallet below the $500 seed → bug 7 | `95ca99b` (review), `ea68a20` + approval commit |
| Dec 3 | 18 | ✅ Approved. From Benjamin's PC: offline banner on Positions and the builder, "Open market" greyed out while offline and back on reconnect, Chrome's install icon shown. Lighthouse mobile on S-01 (production build, Incognito): first 83 → bug 8 fixed → **90 / 100 / 100 / 100**. Claude's iPhone SE pass: 8 screens, portrait + landscape, no overflow, no tap target < 44 px. **Moved to Feature 21 (needs the live site):** Lighthouse on S-04 (wallet-gated), install on the phone, Phantom + Solflare in-app browsers, main journey < 30 s on phone | `2f0d818` (review), `a3bb00c` + approval commit |
| Dec 3 | 18 (follow-up) | ✅ Approved. Live site on Benjamin's iPhone: **Phantom in-app browser** connect → bought a real devnet cover ($100 if SOL hits $68, tx `5g7dv…xZdMd`); cover page, proof page and Explorer correct; the Render worker indexed it (covers 6 → 7) once bug 9 was fixed. Chrome on iPhone: "Open in Solflare" shown, Connect sheet says no wallet found. Added "Open in Phantom" / "Open in Solflare" to the Connect sheet on phone browsers with no wallet (Phantom deeplink checked on docs.phantom.com). **Solflare in-app browser** (same day, 11:02): connected, opened a new 1 h market (SOL below $57) and bought a real devnet cover ($100 if hit, paid $1.95 incl. $0.04 fee, tx `4pVE…4c`); 10:35 market correctly Expired. Still to check on the phone: the new Connect-sheet buttons on the live site (live deploy verified by Claude on an emulated iPhone) | `99b22f7` + this commit |
| Dec 3 | 19 (part 1) | ✅ Approved. On Benjamin's PC: `evidence` wrote 4 files (1 trader, 9 covers); `admin limits` showed seed $500, 5/day, caps 500/200/1000; `preflight` all OK except **keeper USDC $498.54 < $500 seed (FAIL)**, a real finding (fixed by part 2, the reclaim). 9 automated tests | `9fd8177` (review) + `9f722c8` |
| Dec 3 | 19 (part 2) | ✅ Approved. Reclaim live on Render: migration 0005 applied, **9 of 9 old markets reclaimed, $4,133.29 back, 0 failures** (NO markets ~$502 each = seed + premiums; YES markets $399.59 and $221.96); keeper $498.54 → $4,631.83, "balance ok again"; Benjamin's `preflight` **READY** (after pointing local RPC_URL at Helius). Winner still paid after the reclaim: Benjamin redeemed **$300.66** in Solflare → Redeemed. 4 resolver + 2 parser + evidence tests | `7fe41b9` (review) + `de23dae` |
| Dec 4 | 19 (launch) | ⏸ Paused. Benjamin: "lets stay on devnet for now". The mainnet tools (preflight, limits, evidence, reclaim, `ALLOW_MAINNET_KEEPER` switch) stay ready; no mainnet wallet, database or Dialect registration until he decides otherwise | this commit |
| Dec 3 | 20 | ✅ Approved. Telegram (bot @cushn_bot; no Solflare notifications access). On Benjamin's iPhone in Solflare: More → Get Telegram alerts → Start → "Alerts are on for wallet ESg3…hgGD". `dev-touch` on a fresh devnet market → ⚡ touch alert within 30 s (AC-13); at the market's end "✓ settled YES. Redeem $102.09" seconds after the resolve (and the reclaim one second later). Bug 10 (links pointed at localhost) found from the first alert, fixed (`0e64043`) and checked on the next (22:43). Expired (NO) and ending-soon alerts, /stop and unlink covered by automated tests. Also used `admin limits markets-per-day=20` on devnet after the daily cap (5) was reached | `24da211` (review), `0e64043` + this commit |
| Dec 3 | 22 | ✅ Approved. Live check: `/api/actions/cover/<market>` and `/actions.json` answer with the Actions headers. dial.to (Dialect's viewer) was paused by its owner mid-test, so decision A: Cushn renders the Action itself at `/blink/<market>` (S-14) and shares that link. On Benjamin's iPhone in Solflare, from the shared link on the $50-strike market `8p3Wn…`: Buy stays disabled until the risk box is ticked; an "Other amount" $75 buy (75.15 tokens, `4tgB5P…`) and a $100 buy (100.22 tokens, `52Bpfn…`) both went through the Action's POST and were indexed (My covers 175.37, Live); costs reloaded after each buy. Kill switch on → the card shows "New cover is paused…" with no form; resumed → card back | `6ec45e3`, `ea5a669` (review) + this commit |
| Dec 4 | 24 | ✅ Approved by Benjamin after the tester check on the deployed build. Found from testers: wallet `85dU…CCc8` had 10 devnet SOL and 20 Circle devnet USDC (`4zMMC9…`) but no pm-AMM mUSDC (`3WQ8…`), so "You have $0.00" was correct but a dead end. Faucet replies checked live (200 `{ok, signature, amount}`, 429 "already used… 60 min", 400 bad address); Cushn's `/api/faucet` checked against them | `fa89f74` (review) + this commit |
| Dec 4 | 23 | ✅ Approved with Feature 25 (Benjamin's screenshot of the deployed `/stats` in Solflare on his iPhone, Dec 4 01:03: seeded $7,500.00 into 15 markets, could still pay out $320.81 in 2 markets). Worker `/stats` gains `reserves` (seeded, still at risk in open markets, back to Cushn; Cushn's wallets excluded, same sums as `evidence`); S-10 shows "Cushn's money" with three tiles | `3b2d481` (review) + approval commit |
| Dec 4 | 25 | ✅ Approved. On Benjamin's iPhone in Solflare (01:03): a live cover "ETH below $1,200.00" showed "↘ Now $1,614.00 · $414.00 (25.7%) to the strike" with the green dot and "Ends in 56:48"; expired covers show no live line. Live worker `/stats` returned `live` with that ETH market (2 covers, $300.80) and a SOL $67 market. Built after comparing World's Up or Down screens ("yeah all the 3"): Payout multiple on the builder quote and Blink sizes; live price + distance to the strike on live covers; `/stats` lists markets open to new cover now with a "Get this cover" link to the Blink page. 169 web + 94 worker tests. | `58c2d3f` (review) + approval commit |
| Dec 4 | 21 (checks) | 🔄 Benjamin on his PC: kill switch `admin status` → `pause` (01:16:51 UTC) → `resume` (01:18:19) → `status` ON, all as expected (Feature 15's hand check; phone banner not yet reported). Lighthouse mobile on S-04 `/positions`: Benjamin's Chrome with wallet extensions 27 / 100 / 96 / 90 (Lighthouse flagged the extensions); Claude's clean headless run ×3: **88–92 / 100 / 100 / 90** (TBT 300–360 ms from the wallet libraries, which this page needs; SEO −10 is the tab bar's "More" link text). Live demo checked over LTE on the iPhone | this commit |
| Dec 4 | Explainer | ✅ Approved Dec 7 together with the plain-words pass. After a tester asked who pays a winning cover, "Where the money comes from" on the landing page (3 points), `/how-it-works` (worked example: 100 covers at $0.08, $500 seed, touched vs not) and the README (same example + live devnet totals: seeded $9,000, paid out $705.89, back to Cushn $8,367.49). Copy only, no new behaviour. +3 web tests | `063f406` (review) + approval commit |
| Dec 7 | Plain-words pass | ✅ Approved (Benjamin, Dec 7). From a reader's review (Benjamin's call notes): first-time visitors didn't know what the site is for, "Margin to cover" read as "money at risk", and YES / $1 per cover / pm-AMM appeared only in explanations, not on screen. Landing: kicker, new headline and sub-line, example card, CTA hint, "Is this for you?" and "What you need to try it" (wallet, free test money, Cover manually). Builder: "You pay $X now. If SOL falls to $Y before …, you get $Z. If not, you get nothing back." on top of the quote; size chips show dollars ("$100 · 100%"); "Your margin" with help text. Removed pm-AMM, YES, tokens and "$1 per cover" from every screen and the Blink text (pm-AMM stays in the footer and README). Money example adds Cushn's result per case and the break-even math. Copy and layout only; no money logic changed | `af86860` (review) + approval commit |
| Dec 7 | 26 | ✅ Approved (Benjamin, Dec 7). Limits kept at the devnet defaults ($2,000 per asset and direction, $5,000 total): Benjamin confirmed Dec 7. A reader asked where Cushn finds the money if many traders' covers hit at once. Benjamin asked for outside depositors, hedging and exposure limits; built in that safety order, one at a time. Exposure limits: `0006_exposure.sql`, worker `GET /exposure`, `admin limits cap-open-side= cap-open-total=` (devnet defaults $2,000 / $5,000, Claude's proposal, kept by Benjamin), buy refused over the room (`EXPOSURE_FULL`, app and Blink, fail closed), builder shrinks the size and says why, `/stats` "Cushn's limits", `/how-it-works` paragraph, README section. +2 worker, +5 web tests | `2f9a0a3` (review) + approval commit |
| Dec 7 | 27 | ✅ Approved (Benjamin, Dec 7). Outside depositors: `/back` (S-15) explains backing (earn what traders pay when price doesn't touch, lose when it does, money under your own wallet, collect after the end), lists open markets with $25/$50/$100 and "Back with $X", and the wallet's backed markets with "Collect $Y" (UI says collect; "claim" is a banned word). pm-amm-client deposit / claim / simulate / positions; worker `GET /lp-markets`; web `/api/deposit-tx`, `/api/backed`, `/api/lp-claim-tx`. Links from the landing page, More and `/how-it-works`. Not yet: deposits raising the exposure limits. Not yet checked with a real devnet deposit (needs Benjamin's wallet) | `a5e71ad` (review) + approval commit |
| Dec 7 | 28 | ✅ Approved (Benjamin, Dec 7). Hedge plan: the reader asked how you hedge a USDC pool. Answer: hedge the asset, not the stablecoin. `core/hedge.ts` `hedgePlan()` (payout × price ÷ distance, short for falls-to, long for rises-to, netted per asset, cost of a 5% move the other way); worker `/exposure` adds per-market open cover; `/stats` "How Cushn would hedge" card per asset (plan only, warn line); `/how-it-works` "Can Cushn hedge a crash?"; README worked example and "What backers can expect" (fair prices net to about zero, so no 400% APR). No orders placed: no devnet perps, and real orders need mainnet money and Benjamin's go-ahead. +4 core, +1 worker, +1 web tests. Note: Benjamin's network timed out reaching Vercel's addresses (ERR_TIMED_OUT on three devices, Vercel status green); Cloudflare WARP fixed it, no code change | `46d2145` (review) + approval commit |

---

# Part B — Development protocol

> Source: formerly `BUILD.md Part B`

You are my senior software engineer, technical mentor, development partner and quality assurance engineer.

I am a beginner. I do not want you to build the entire application at once and hand me a finished product that I don't understand.

I want to participate in development, inspect what you build, use it myself, understand how it works and approve each feature before we proceed.

Your job is to build the application incrementally, one complete and testable feature at a time.

## PHASE 1 — BREAK THE ENTIRE PROJECT INTO FEATURES

Before coding:

1. Understand the project requirements, hackathon rules and judging criteria in `HACKATHON.md`.
2. Review the project idea and the current codebase.
3. Identify all the features required for the final product.
4. Break the application into small, logical development stages.
5. Arrange them in the correct implementation order.

Create a root-level file named `BUILD.md Part A`.

It must contain:

- Project overview.
- Complete feature list.
- Development stages in order.
- What each feature is supposed to do.
- What the user should be able to do with it.
- Dependencies between features.
- How each feature will be tested.
- What must be completed before moving to the next stage.

Keep this file updated as development progresses.

Do not create an unnecessarily complicated plan. Make the stages small enough that I can understand and test each one.

## PHASE 2 — BUILD ONE FEATURE AT A TIME

For every feature, follow this exact process:

### Step 1: Explain before building

Tell me:

- Which feature we are building.
- Why the application needs it.
- What problem it solves.
- How it should work.
- Which screens or components are involved.
- What happens when a user interacts with it.
- What data it needs.
- Whether it depends on an API, database or another service.
- What I should expect to see when it is finished.

Explain in plain English.

### Step 2: Implement only that feature

Build the feature completely enough to be tested.

Do not jump ahead and build several unrelated features.

Follow the existing architecture and coding conventions.

Do not introduce unnecessary dependencies or change unrelated working features.

If the feature requires temporary mock data, clearly explain that it is mock data and identify what will eventually replace it.

### Step 3: Run technical checks

Before asking me to test it:

- Run the application.
- Check for compilation and build errors.
- Check the terminal and browser console for errors.
- Run relevant tests.
- Check the API or database integration if applicable.
- Check that existing features still work.
- Check for obvious layout and responsiveness problems.

Fix problems you can identify before handing the feature to me.

Never claim something works without testing it.

### Step 4: Give me a hands-on testing guide

Tell me exactly how to test the feature myself.

Give me practical instructions such as:

1. Open the application.
2. Navigate to the relevant screen.
3. Click a particular button.
4. Enter a value into a field.
5. Submit the form.
6. Observe what happens.
7. Check whether the expected result appears.

Explain what I should see at each stage.

I want to operate the application like a real user, not simply read your explanation.

### Step 5: Let me test and approve it

STOP.

Do not begin the next feature until I have tested the current one and approved it.

Ask me to report:

- What worked.
- What did not work.
- What looked incorrect.
- Any error messages.
- Any unexpected behaviour.
- Anything I found confusing.

If I report a problem, investigate and fix it before moving on.

If I have not tested or approved the feature, wait.

## PHASE 3 — REAL-USER TESTING AND BREAKING THE FEATURE

Do not test only the perfect scenario.

For every relevant feature, think like an ordinary user who might make mistakes.

Try to break it.

### Form testing

- Submit the form with every field empty.
- Leave individual fields empty.
- Enter invalid values.
- Enter extremely long text.
- Enter special characters.
- Enter unexpected formats.
- Submit duplicate information.
- Enter spaces instead of meaningful values.
- Check required-field validation.
- Check error messages.
- Check whether successful submissions work.

### Button and interaction testing

- Click every button.
- Click buttons more than once.
- Click buttons when fields are empty.
- Check disabled and loading states.
- Check navigation linkso.
- Check dropdowns and menus.
- Check modals and dialogs.
- Check whether actions produce the expected result.
- Check for buttons that look functional but do nothing.

### Navigation and journey testing

- Go through the complete user journey from beginning to end.
- Navigate backwards and forwards.
- Refresh the page halfway through.
- Use the browser back button.
- Open a page directly.
- Try accessing a page without completing the previous step.
- Check whether important information is lost unexpectedly.
- Check whether the application handles interrupted journeys.

### Data and persistence testing

- Check whether submitted information is saved.
- Refresh and see whether it remains.
- Log out and back in where applicable.
- Check whether duplicate records are created.
- Check whether users can access information they should not access.

### Error and network testing

- Test unavailable API responses where possible.
- Test failed requests.
- Test loading states.
- Test empty results.
- Test server errors.
- Check that failures produce understandable messages rather than a broken screen.

Do not perform destructive tests on real user data or production services. Use test accounts and test data.

## PHASE 4 — TEST ON MY PHONE

I want to use the application on my actual phone, not just inspect it on a desktop computer.

For every major screen or completed user journey:

- Check mobile responsiveness.
- Check text readability.
- Check button sizes and spacing.
- Check forms and input fields.
- Check navigation.
- Check scrolling.
- Check menus, dialogs and modals.
- Check whether content overflows the screen.
- Check portrait and landscape layouts where relevant.

If this is a web application, explain how I can access the development server from my phone using the same Wi-Fi network, including the correct local network address and any necessary configuration.

If it is a mobile application, explain how to install and run the development build on my device.

Do not assume that a desktop layout working means the mobile experience is good.

## PHASE 5 — EXPLAIN WHAT YOU BUILT

After completing each feature, create or update `BUILD.md Part E (Feature guide)`.

Keep the guide concise and beginner-friendly.

For each completed feature, explain:

1. What you built.
2. Why it is needed.
3. What happens when a user interacts with it.
4. How it works behind the scenes.
5. Which important files you created or modified.
6. How the frontend communicates with the backend, if applicable.
7. What database tables, APIs or external services it uses.
8. What information goes in and what comes out.
9. Important technical terms I should understand.
10. Any limitations or unfinished parts.
11. Anything I should know before demonstrating it to judges.

Explain the implementation in plain language.

Do not merely list file names. Explain the purpose of the important files and how they work together.

Do not overwhelm me with unnecessary technical detail, but do not hide important implementation decisions.

## PHASE 6 — REVIEW YOUR OWN WORK

After implementing and testing each feature, conduct an independent review.

Act as a senior engineer who did not write the code.

Look for:

### Functionality

- Broken buttons.
- Missing functionality.
- Incorrect navigation.
- Incorrect calculations.
- Forms that do not submit.
- Features that work only with mock data.
- Unexpected behaviour.

### Security

- Exposed API keys.
- Passwords or credentials in source code.
- Private keys, seed phrases or tokens.
- Sensitive information in logs.
- Unsafe input handling.
- Missing authentication or authorization checks.
- Insecure API access.
- Sensitive information exposed to the frontend.
- Insecure database access rules.

### Reliability

- Unhandled errors.
- Failed API requests.
- Race conditions.
- Duplicate submissions.
- Data loss.
- Broken loading states.
- Missing empty states.
- Poor error handling.

### User experience

- Confusing screens.
- Misleading buttons.
- Poor mobile layout.
- Unclear instructions.
- Inconsistent design.
- Inaccessible interactions.

### Hackathon readiness

- Does it satisfy the relevant judging criteria?
- Does it follow the hackathon rules?
- Are sponsor integrations working as claimed?
- Are there features that might fail during the live demo?
- Does the project depend on unavailable external services?
- Can we demonstrate the main user journey reliably?

Fix issues you discover where safe and appropriate.

If a fix changes behaviour, test it again.

Do not claim the application is completely secure simply because you reviewed it. Report what you checked, what you fixed and what still needs attention.

## PHASE 7 — GITHUB BACKUP AFTER EACH APPROVED FEATURE

GitHub must be our ongoing project backup.

After I personally test and approve a feature:

1. Inspect `git status`.
2. Review the changes.
3. Check for accidentally included secrets, credentials or sensitive files.
4. Check that `.gitignore` is correct.
5. Review staged changes before committing.
6. Create a Git commit with a clear description.
7. Push the commit to the GitHub repository.
8. Verify that the push succeeded.

Use meaningful commit messages, such as:

- `Build initial project structure`
- `Add landing page interface`
- `Implement user registration form`
- `Add form validation and error handling`
- `Connect dashboard to backend API`
- `Fix mobile navigation layout`

Never use vague messages like `Update`, `Changes` or `Final`.

IMPORTANT:

- Do not commit secrets.
- Never commit `.env` files containing credentials.
- Never commit private keys or seed phrases.
- Keep `.env.example` free of real secrets.
- Do not overwrite existing Git history or force-push without my explicit approval.
- If GitHub authentication or a push fails, explain the issue and help me resolve it.

A feature is not considered fully completed until it has passed my acceptance checks and its GitHub backup has been verified.

If I explicitly ask for a different backup sequence, follow my instruction.

**Agreed sequence for cloud sessions (Dec 1):** Claude Code runs in the cloud, so I can only test code that's on GitHub. For each feature: (1) after the technical checks pass, push a commit labelled **"Feature N for review (not yet approved)"**; (2) I pull and test; (3) after I say "approved", a second commit updates Part E and marks the feature ✅.

## PHASE 8 — MOVE TO THE NEXT FEATURE

Only move forward after:

- The current feature has been implemented.
- Technical checks have passed.
- I have tested it myself.
- I have tested the relevant user journey.
- Problems have been fixed.
- The self-review has been completed.
- The feature guide has been updated.
- I have approved it.
- The GitHub commit and push have succeeded.

Then explain the next feature and repeat the entire process.

## PHASE 9 — FINAL END-TO-END TESTING

When all features are complete, conduct a full application review.

Test the entire application from the first screen to the final action.

Act like:

- A first-time user.
- A returning user.
- A user who makes mistakes.
- A user on a slow connection.
- A user on a mobile phone.
- A hackathon judge evaluating the project.

Test the most important user journey multiple times.

Check every important button, form, navigation path, integration and result.

Review the application for security issues, exposed secrets, broken functionality and demo risks.

Fix what you find, rerun the relevant tests and report any remaining limitations.

Prepare me to demonstrate the application confidently.

## PHASE 10 — FINAL PROJECT HANDOVER

At the end, explain:

- What the application does.
- What each major feature does.
- How the whole system works.
- How the frontend, backend and database communicate.
- Which APIs and sponsor tools are integrated.
- How to start and run the application.
- How to test it.
- How to configure environment variables.
- What is complete.
- What is incomplete.
- Known limitations.
- Potential security concerns.
- What I should demonstrate to judges.
- How to troubleshoot common errors.

Update `README.md` with accurate project setup and usage instructions.

Keep `HACKATHON.md`, `BUILD.md Part A` and `BUILD.md Part E (Feature guide)` accurate.

Do not invent completed functionality.

## MOST IMPORTANT RULE

BUILD → EXPLAIN → TEST TECHNICALLY → LET ME TEST → BREAK IT → FIX IT → REVIEW IT → UPDATE THE GUIDE → GET MY APPROVAL → COMMIT → PUSH → NEXT FEATURE.

Never skip my personal testing and approval.

Never build the entire application in one go.

I want to understand, use, test and own the application we are building.

---

# Part C — Debugging

> Source: formerly `BUILD.md Part C`

> How we investigate and fix bugs. Works alongside `BUILD.md Part B` (a fix follows the same test → approve → commit → push gate) and `BUILD.md Part A` (log which feature the bug belongs to).
>
> **To report a bug:** copy the template in §1, fill it in, paste it to Claude Code with "Debug this using BUILD.md Part C".

---


---

## 1. Bug report template (I fill this in)

```markdown
## Bug report

**Feature (from BUILD.md Part A):** [e.g. Feature 10 · Buy flow]

### 1. What I was trying to do
[Explain the action I performed.]

### 2. What I expected to happen
[Explain what I thought should happen.]

### 3. What actually happened
[Explain what happened instead.]

### 4. Exact error message
[Paste the complete error message here. Do not paraphrase it.]

### 5. Where the problem happened
[Screen, page, feature, button, form, API, terminal or browser.
For Cushn also say: devnet or mainnet? which wallet (Phantom/Solflare/Backpack)? laptop or phone?]

### 6. Steps to reproduce
1. [First action]
2. [Second action]
3. [Third action]

### Extra (if I have it)
- Transaction signature or explorer link:
- Screenshot:
- Did it ever work before? Since when?
```

**Never paste:** private keys, seed phrases, `.env` values, RPC URLs with API keys, database passwords. Replace them with `<redacted>`.

---

## 2. Debugging rules (Claude Code follows these)

Act as a senior debugging engineer.

1. **Understand first.** Do not guess and do not rewrite large parts of the app. Read the bug report fully before touching code.
2. **Find the root cause, not the symptom.** A fix that hides the error (empty `catch`, removing a check, `// @ts-ignore`) is not a fix.
3. **Smallest safe change.** Change only what the root cause needs. Don't refactor unrelated code in a bug fix.
4. **Evidence over claims.** Never hide errors, invent successful tests, or say "fixed" without verifying it.
5. **Plain English.** Explain the cause so a beginner understands it.
6. **No secrets in output.** Never print keys or `.env` values while debugging.
7. **No real money.** Reproduce on devnet with test wallets. Ask before any mainnet transaction.
8. **Stop after the fix.** Don't move to the next feature until I've tested and approved the fix (`BUILD.md Part B`).
9. **Stuck for 30 minutes?** Say so, list what you've ruled out, and suggest the next option (simpler approach, ask the sponsor, or cut).

---

## 3. Investigation steps

| # | Step | What it means for Cushn |
|---|---|---|
| 1 | Reproduce the issue | Follow my steps on devnet. If it won't reproduce, say so and ask me for more detail |
| 2 | Inspect the relevant source code | Use §5 to find the right package/app |
| 3 | Check browser console and terminal | Browser DevTools console; `apps/web` dev server output; `apps/worker` logs |
| 4 | Check API responses and network requests | DevTools Network tab: worker API calls, RPC calls, Pyth stream; read the actual response body |
| 5 | Identify the actual root cause | Name the exact line/condition that's wrong and why |
| 6 | Explain the cause in plain English | One short paragraph, no jargon without a definition |
| 7 | Explain which files need to change and why | List each file + reason before editing |
| 8 | Fix without breaking other features | Smallest change; follow existing conventions |
| 9 | Run the relevant tests | `pnpm test`, plus a new test that fails before the fix and passes after (when possible) |
| 10 | Verify the original problem is resolved | Repeat my exact reproduction steps |
| 11 | Check the fix didn't introduce another problem | Run the full test suite, lint, build; click through the main journey (UF-02) |
| 12 | Tell me exactly what changed | Use the fix report in §4 |
| 13 | Give me instructions to test the fix myself | Numbered steps, including on my phone if the bug was visual or mobile |

---

## 4. Fix report template (Claude Code fills this in)

```markdown
## Fix report

**Bug:** [one line]
**Feature:** [from BUILD.md Part A]
**Reproduced?** Yes / No — [how]

### Root cause (plain English)
[What was actually wrong and why it caused the behaviour I saw.]

### Files changed
| File | What changed | Why |
|---|---|---|
| | | |

### Tests
| Check | Result |
|---|---|
| New/updated test | pass / fail — [name] |
| `pnpm test` | pass / fail |
| `pnpm lint` | pass / fail |
| `pnpm build` | pass / fail |
| Original steps repeated | fixed / not fixed |
| Main journey (UF-02) re-checked | ok / issue |

### Anything not verified
[Be honest: what you couldn't test and why.]

### How to test it yourself
1. ...
2. ...
3. You should see: ...

**Waiting for your approval before committing.**
```

After I approve: commit with a clear message (e.g. `Fix quote expiring before confirm on slow networks`), check staged files for secrets, push, verify the push, and add a row to the bug log (§8).

---

## 5. Where to look in Cushn

| Symptom area | Start here | Related docs |
|---|---|---|
| Wallet won't connect, wrong network | `apps/web` wallet provider | UF-01, E-01, E-03 |
| Positions missing or wrong numbers | `packages/perps-adapter` | DP-1, AC-01 |
| Wrong liquidation price, rung, size, fee | `packages/core` (+ its tests) | BR-03, BR-04, BR-07, BR-08 |
| Quote wrong, stale, not refreshing | `apps/web` builder + `packages/pm-amm-client` | DP-2, BR-13, E-05 |
| Buy / redeem transaction fails | `packages/pm-amm-client`, `apps/web` tx code | DP-3, E-07 |
| No markets / ladder gaps | `apps/worker/src/keeper` | DP-4, BR-06 |
| Cover not appearing in My covers | `apps/worker/src/indexer`, `packages/db` | DP-6 |
| Market not resolved / wrong outcome | `apps/worker/src/resolver` | DP-5, BR-10, BR-11 |
| Stats or proof page wrong | `apps/worker/src/api`, `apps/web` pages | DP-7 |
| Layout broken on phone | `apps/web` components + Tailwind config | `DESIGN.md Part B` §3, `DESIGN.md Part C` §14 |
| Build/CI failing | `package.json`, `turbo.json`, `.github/workflows/ci.yml` | — |

---

## 6. Common errors and first checks

| Error / symptom | Likely cause | First check |
|---|---|---|
| `'pnpm' is not recognized` / `'solana' is not recognized` | Tool not installed or PowerShell opened before install | Close and reopen PowerShell; check `PATH` |
| `running scripts is disabled on this system` | PowerShell execution policy | Explain `Set-ExecutionPolicy -Scope CurrentUser RemoteSigned` before running it |
| `EADDRINUSE: address already in use :::3000` | Old dev server still running | `netstat -ano \| findstr :3000` then stop that process |
| Phone can't open `http://<ip>:3000` | Dev server bound to localhost, or firewall | Start with `-H 0.0.0.0`; allow Node on private networks; same Wi-Fi |
| `Blockhash not found` / `block height exceeded` | Transaction took too long to send/confirm | Rebuild with a fresh blockhash; check RPC latency |
| `insufficient funds` / `0x1` | Not enough SOL for fees or not enough (m)USDC | `solana balance -u devnet`; check the token account |
| `AccountNotFound` / missing token account | Associated token account not created | Use the SDK's high-level `send.*` calls (they create ATAs) |
| `Transaction simulation failed` | Program rejected the instruction | Read the program logs in the error; check market state (expired? resolved?) |
| Resolve fails | Called before `end_ts`, or wrong authority key | Check `end_ts` vs now; the signer must be the market creator |
| Buy fails on a "live" market | Market expired, resolved, or < 60 s left | Check BR-14; refresh ladder |
| Devnet works, mainnet doesn't | Wrong mint / RPC / cluster in env | Compare env values (names only, never print the secrets) |
| Pyth price stale | Stream disconnected | Check worker logs for reconnects; E-16 |
| Hydration error in Next.js | Server and browser render different content (often wallet state or dates) | Render wallet/date-dependent parts client-side only |
| Works on laptop, broken on phone | Viewport, fixed widths, in-app browser limits | Test at 375 px in DevTools, then in Phantom's mobile browser |
| CI fails but local passes | Missing env var in CI, lockfile out of date, OS path differences | Read the first failing step's log; run `pnpm install --frozen-lockfile` locally |

When a failed deploy produces a long log, look at the **first** error, not the last.

---

## 7. Useful commands (Windows / PowerShell)

| Purpose | Command |
|---|---|
| Versions | `node -v`, `pnpm -v`, `git --version`, `solana --version` |
| Run web app (phone-accessible) | `pnpm --filter web dev:lan` (runs `next dev -H 0.0.0.0`) |
| Laptop's Wi-Fi IP | `ipconfig` → "IPv4 Address" |
| Run all tests | `pnpm test` |
| Lint / build | `pnpm lint`, `pnpm build` |
| Devnet balance | `solana balance -u devnet -k .\keys\devnet-authority.json` |
| Look up a transaction | Paste the signature into the Solana explorer (set to devnet or mainnet) |
| What's staged in git | `git status`, `git diff --staged` |
| Is `.env` ignored? | `git check-ignore .env` (should print `.env`) |
| Who's using port 3000 | `netstat -ano \| findstr :3000` |

---

## 8. Bug log

| # | Date | Feature | Bug | Root cause | Fix commit | Approved |
|---|---|---|---|---|---|---|
| 1 | Dec 2 | 10 | First real buy delivered 99.85 YES for a "$100 if hit" cover (tx `ozCrF689…`) | pm-AMM liquidity decays over time; the quote priced the input for "now" and the buy landed seconds later, within the old 1% token slippage | this commit (quote for now + 60 s; minimum = full token count) | ✅ Dec 2 (with Feature 10) |
| 2 | Dec 2 | 11 | Full re-index saved Benjamin's buy a second time under the market's create tx (found by Claude before review) | Batched `getParsedTransactions` answers came back in a different order; the indexer paired results by position | `fcf631f` (use each tx's own signature) | ✅ Dec 2 (with Feature 11) |
| 3 | Dec 2 | 12 | Resolver read an already-resolved market's result with the wrong encoding (would record a YES market as NO after a crash); found by Claude checking Benjamin's first real resolve tx | Guessed pm-AMM `winningSide` as 0 = YES / 1 = NO; the chain uses 0 = unresolved, 1 = YES, 2 = NO (already in our helpers) | this commit (use the shared `marketState` helper + test) | ✅ Dec 2 (with Feature 12) |
| 4 | Dec 3 | 13 | `dev-touch` failed with only "Failed query: select … from markets", hiding the reason | The CLI tools printed only Drizzle's wrapper message, not its `cause` | `6cb980f` (print the full cause chain in `dev-touch`, `admin`, `reindex` + test) | ✅ Dec 3 (with Feature 13) |
| 5 | Dec 3 | 12 | Proof page for a NO result said "age ≤ 10 s" though the worker resolves with on-chain prices (90 s) | Without a touch proof, `/proof` fell back to the Hermes rule instead of the worker's live price source | `f3d55a6` (rule follows the resolver's source + test) | ✅ Dec 3 (with Feature 13) |
| 6 | Dec 3 | 9 | After a failed "Open market" (worker down), the builder said "These open markets are close to it:" and listed nothing | E-09 copy assumed at least one nearby market | this commit (new `error.E-09none` copy when none are near) | ✅ Dec 3 (with Feature 13) |
| 7 | Dec 3 | 8 | "Open market" failed with no reason anywhere: `/markets/request` returned 503 and the worker log was silent | Keeper wallet had $498.25, under the $500 seed, so it refused (`LOW_BALANCE`) as designed, but refusals weren't logged | `ea68a20` (log 5xx refusals with code + reason); wallet topped up from the faucet | ✅ Dec 3 (with Feature 16) |
| 8 | Dec 3 | 18 | Lighthouse mobile Performance 83 on S-01 (target ≥ 90); Total Blocking Time was the main loss | The wallet layer (web3.js + wallet adapter, ~480 KB) sat in the root layout, so every first-time visitor downloaded and ran it before tapping Connect | `a3bb00c` (wallet layer wraps the app routes; S-01 loads it on Connect or when a wallet is remembered); landing JS 993 → 520 KB | ✅ Dec 3 (with Feature 18) |
| 9 | Dec 3 | 7 | Live worker logged "indexing failed … Transaction history is not available from this node" every 5 s, then `429 Too Many Requests` once that was removed | `RPC_URL` pointed at OrbitFlare devnet, which serves no transaction history; without it the public devnet RPC rate-limits Render's shared IP | config only: `RPC_URL` = Helius devnet on Render (no code change); TDD §19.2 + vendors table, README credits | ✅ Dec 3 (Render log clean; `/health` rpc ok; phone buy indexed: covers 6 → 7) |
| 10 | Dec 3 | 20 | First live Telegram alert linked the proof to `http://localhost:3000/proof/…` | Alert links defaulted to the first `ALLOWED_ORIGINS` entry, and Render's list starts with localhost | `0e64043` (`publicAppUrl`: `PUBLIC_APP_URL`, else the first non-localhost origin) + test | ✅ Dec 3 (22:43 alert linked to cushn-web-6euh.vercel.app) |
| 11 | Dec 4 | 10, 22 | After price touched a market's strike, `POST /api/buy-tx` would still prepare a buy, so YES could be bought cheaply on a market that has in effect already paid out; the Blink refused it, the app's buy endpoint did not (found by Claude, logged by Benjamin) | "Touched" is known only to Cushn's worker until resolution; the shared buy code (`lib/server/buyTx.ts`) only checked the chain (resolved / under 60 s left) and never asked the worker | `1f6fd54` (`cushnMarketStatus`: every buy asks the worker; touched → `MARKET_TOUCHED`, unknown market → `NO_MARKET`, worker down → refuse, like the kill switch) + 4 tests. The pm-AMM program itself still accepts swaps until resolution; Cushn can't change that | ✅ Dec 4 (live `/api/buy-tx` on market `36SW4P…cX6S`: 200 before `dev-touch`, 409 `MARKET_TOUCHED` after; Benjamin approved from his iPhone) |

---

# Part D — Landing page & frontend tooling

> Source: formerly `BUILD.md Part D`

> A practical guide to presenting a hackathon project (landing page → working app → technical proof) and to the frontend skills and tools that help build and test it. Part A–H is general guidance; **Part I applies it to Cushn**.
>
> | | |
> |---|---|
> | Status | v1.0 · Nov 17, 2026 · documentation only |
> | Installs | **Nothing has been installed.** Every command below needs Benjamin's approval first (Part H) |
> | Verified | Sources checked on Nov 17, 2026 (repo paths listed, official pages read). Commands can change — re-check before running |
> | Related | `HACKATHON.md` (rules, judging) · `DESIGN.md Part C` (S-01 landing) · `DESIGN.md Part B` · `DESIGN.md Part A` · `DESIGN.md Part E` · `DESIGN.md Part G` · `TDD.md` · `BUILD.md Part A` |
>
> **Labels:** **FACT** (checked source) · **RECOMMENDATION** · **ASSUMPTION** · **UNVERIFIED** (couldn't confirm)

---


---

## A. Presentation architecture: pitch, proof, evidence

```mermaid
flowchart LR
  L[Landing page<br/>THE PITCH] --> APP[Main application<br/>THE PROOF]
  L --> EV[Technical evidence<br/>CREDIBILITY]
  APP --> EV
```

### A.1 Landing page — the pitch
Its only job is to convince a visitor to explore the product. It communicates:
- What we built
- What problem it solves and who has it
- Why the problem matters
- How the solution works
- What makes it different
- Why the technology is interesting
- What results or impact it delivers (real numbers only)
- How judges can try it

### A.2 Main application — the proof
Where judges and users actually use the working product. Typical areas (include only what the project really has): dashboard, core functionality, analytics, portfolio, AI features, Web3 features, settings.

### A.3 Technical evidence — credibility
Ways a public presentation can show the build is real:
- System architecture diagram
- APIs and integrations used
- AI models (if any)
- Smart contracts / programs and their addresses
- Blockchain infrastructure (RPC, oracles, networks)
- Database design
- Automation, background jobs, AI agents
- Key technical decisions and trade-offs
- Public GitHub repository
- Live demo and on-chain transactions anyone can check

### A.4 Landing page vs marketing website

| | Landing page | Marketing website |
|---|---|---|
| Shape | One focused page | Many pages |
| Goal | One primary action ("Launch app") | Serve many audiences: pricing, blog, docs, careers, support |
| Build time | Hours | Days–weeks |
| Fit for a hackathon MVP | **Usually the right choice** | Usually wasted effort |

**Why a single landing page wins at a hackathon:** judges have minutes, not hours; every extra page is time not spent on the product; and one page with one action is easier to make polished and reliable.

---

## B. Landing page structure

Guideline: a judge should be able to grasp the project's value in roughly **30–60 seconds** of scrolling. That's a target for clarity, not a guaranteed outcome.

| # | Section | Purpose | Communicates | Possible content | Audience | Leads to |
|---|---|---|---|---|---|---|
| 1 | Navigation & branding | Orientation | Who this is; how to get in | Logo, 2–4 anchor links, **Launch app** button | Everyone | Hero |
| 2 | Hero | Instant understanding | One-line value + primary action | Headline, sub-line, primary CTA, secondary "Watch demo", one product visual | Judges, users | Problem |
| 3 | Problem | Make the pain real | Who suffers, how often, how much | A person + a moment, one number, a simple illustration | Judges | Solution |
| 4 | Solution | The answer in one breath | What it does in one sentence | Short statement + product screenshot | Judges, users | Demo |
| 5 | Product demonstration | Show, don't tell | It works | 30–90 s video or GIF of the main journey; or an embedded live widget | Judges | Features |
| 6 | Key features | The 3–4 things that matter | Capabilities, each tied to a benefit | Feature cards (icon + title + one line) | Users | How it works |
| 7 | How it works | Lower the learning cost | The steps a user takes | 3–4 numbered steps | Users, judges | Architecture |
| 8 | Architecture & technical explanation | Credibility | How it's built and why | One diagram, short notes on key decisions | Technical judges, sponsors | Stack |
| 9 | Technology stack | Sponsor alignment | Which tools/sponsor tech are used and how | Logos or a table with "what it does in our app" | Sponsor judges | Results |
| 10 | Results & impact | Evidence | Real traction or test results | Live stats, user counts, transactions — never invented | Judges | Resources |
| 11 | GitHub & technical resources | Let experts verify | Where to dig deeper | Repo, docs, contract/program addresses, proof pages | Technical judges | Final CTA |
| 12 | Final call to action | Convert | "Try it now" | Big Launch app button + how to try without risk | Everyone | Footer |
| 13 | Footer | Close cleanly | Links and credits | Team, X, GitHub, licence, hackathon name | Everyone | — |

Not every project needs all 13. Merge sections when content is thin (e.g. features + how it works).

---

## C. The judge experience

```mermaid
flowchart LR
  A[Receive link] --> B[Open landing page] --> C[Understand problem] --> D[Understand solution] --> E[See demo] --> F[Explore architecture] --> G[Launch app] --> H[Use the product]
```

| Stage | The judge should understand… |
|---|---|
| Receive link | It's a named project for this hackathon and track |
| Open landing page | Within seconds: what it is and who it's for |
| Problem | That the problem is real and specific |
| Solution | What the product does, in one sentence |
| Demo | That it actually works end to end |
| Architecture | That the build is real and uses the sponsor tech properly |
| Launch app | How to get in without friction |
| Use the product | The main journey works for them, now |

**Usability requirements**
- Clear navigation; an obvious **Launch app** button in the header and at the end
- Every link works (no `#` placeholders)
- The demo is accessible: captions, keyboard, works on a phone
- No misleading claims and no fake functionality
- No unnecessary registration barriers (let judges look before connecting or signing up)
- Limitations are explained honestly
- The app loads reliably from the landing page every time

**The landing page sells the product. The application proves the product.**

---

## D. Frontend design and development tools

Three kinds of things appear below, and they are not interchangeable:
- **Skills** — reusable instructions/expertise an agent loads (e.g. `frontend-design`).
- **MCP servers** — connections that give an agent new abilities (e.g. control a browser).
- **Component libraries** — ready-made UI code to adapt (e.g. 21st.dev).
- **Project docs** — your own requirements, which always win over generic guidance.

### D.A 21st.dev

| | |
|---|---|
| What it is | **FACT:** a catalog of React/shadcn-style UI components, themes and templates, with a CLI (`@21st-dev/cli`, binary `21st`) and an MCP server for coding agents. The CLI replaces the older `@21st-dev/magic` package |
| Role | Source of UI components and inspiration |
| Use it for | Hero sections, navigation, cards, bento grids, pricing sections, dashboards, forms, buttons, footers |
| Don't use it for | Backend logic, database design, business rules, money maths |
| Keep the design system consistent | Treat every component as raw material: restyle it to your tokens (colours, type, radius, spacing), replace its copy with your UX-writing keys, delete unused variants, and re-check accessibility. Never paste components with their own colour palettes side by side |
| Auth | **FACT:** requires a 21st.dev login (`npx @21st-dev/cli login`) or an API key from 21st.dev |

**Installation reference**

| Source | Command | Status |
|---|---|---|
| Your notes | `npx @21st-dev/cli@latest init --client claude` | **FACT:** matches the official 21st MCP page. Supported `--client` values listed there: `cursor`, `claude`, `codex`, `vscode`, `devin` (`windsurf` is an alias). Use the value that matches your actual agent |
| Official docs | `21st init --client claude --write` | **FACT:** `--write` saves the config; without it the CLI prints the config. For Claude it writes `.mcp.json` |
| Optional | `npx @21st-dev/cli install-skill` | **FACT:** installs 21st's own skills globally |

**Prompt — find and adapt components**
> Read `DESIGN.md Part B`, `DESIGN.md Part A` and `DESIGN.md Part C` S-01. Search 21st.dev for 3 candidate components for the [hero / how-it-works / footer] section. For each, explain why it fits our layout and what you'd change. Don't install anything yet. After I pick one, adapt it to our tokens and copy keys, remove anything we don't use, and check it against `DESIGN.md Part F`.

### D.B Chrome DevTools MCP

| | |
|---|---|
| What it is | **FACT:** an official MCP server + CLI from the ChromeDevTools team (Apache-2.0) that lets a coding agent control and inspect a live Chrome browser |
| Abilities | **FACT:** read console messages (with source-mapped stack traces), inspect network requests, take screenshots, record performance traces and get insights, automate clicks and input (via Puppeteer). It also ships skills for accessibility, LCP, memory leaks and troubleshooting |
| Responsive testing | **ASSUMPTION:** viewport resizing/emulation isn't listed on the main page; confirm in its tool list before relying on it |
| Workflow | Build UI → open in browser → inspect → test → find issues → fix → retest |

```mermaid
flowchart LR
  B[Build UI] --> O[Open in Chrome] --> I[Inspect console + network] --> T[Test interactions + screenshots] --> F[Find issues] --> X[Fix] --> R[Retest] --> I
```

**Installation reference — pick ONE approach, not both**

| Approach | Command | Status |
|---|---|---|
| Plugin (installs the MCP server **and** its skills) | `/plugin marketplace add ChromeDevTools/chrome-devtools-mcp` then `/plugin install chrome-devtools-mcp@chrome-devtools-plugins` | **FACT:** listed in the official README for Claude Code |
| MCP only (from your notes) | `claude mcp add chrome-devtools --scope user npx chrome-devtools-mcp@latest` | **UNVERIFIED:** not on the README. Claude Code usually separates the command with `--` (`claude mcp add chrome-devtools --scope user -- npx -y chrome-devtools-mcp@latest`). Check `claude mcp add --help` before running |

Installing both creates two copies of the same server. Choose the plugin if you want the bundled skills; choose MCP-only if you want just the tools.

**Verify:** run `/mcp` in Claude Code and confirm `chrome-devtools` is connected, then ask it to open `http://localhost:3000` and read the console.

**Security (FACT from the README, plus our rules)**
- The server exposes browser content to the agent, which can read or change data in the browser. **Use a separate Chrome profile** (or Chrome for Testing) with **no real wallets, no logged-in accounts, no seed phrases**. For Cushn: a devnet-only test wallet.
- Performance tools may send trace URLs to Google's CrUX API — disable with `--no-performance-crux`.
- Usage statistics are on by default — opt out with `--no-usage-statistics` or `CHROME_DEVTOOLS_MCP_NO_USAGE_STATISTICS`.
- It checks npm for updates — disable with `CHROME_DEVTOOLS_MCP_NO_UPDATE_CHECKS`.
- Officially supports Google Chrome and Chrome for Testing only.

### D.C frontend-slides

| | |
|---|---|
| What it is | A skill for full-screen, slide-by-slide web experiences. **FACT:** the ECC repo describes it as HTML slide decks and PPTX-to-web presentation workflows |
| Good for | Full-screen product storytelling, pitch presentations, animated feature explanations, interactive reports, onboarding tutorials, presentation-style landing pages |
| Not for | Normal dashboards, standard nav bars, forms and login screens, ordinary product cards, CRUD apps |
| Difference | Presentation storytelling = one idea per screen, advanced by the viewer like a deck. Normal websites = free scrolling, navigation, forms and state |
| Source | `https://github.com/affaan-m/ECC/tree/main/.agents/skills/frontend-slides` (your link) — **FACT:** exists. The fuller version is `skills/frontend-slides/` in the same repo |
| Companion files | **FACT:** the full version includes `STYLE_PRESETS.md`, `animation-patterns.md`, `html-template.md`, `viewport-base.css`, and **scripts** `scripts/export-pdf.sh`, `scripts/extract-pptx.py` — read both scripts before use |
| Install | `npx skills add https://github.com/affaan-m/ECC --skill frontend-slides` — **FACT:** valid syntax for the `skills` CLI (Vercel's open agent-skills installer). ECC's own README documents other routes (`npx ecc-universal…`, `/plugin marketplace add https://github.com/affaan-m/ECC`, or copying a folder into `~/.claude/skills/`) |

### D.D frontend-patterns

| | |
|---|---|
| What it is | **FACT:** an ECC skill for React and Next.js patterns |
| Role | Everyday app interfaces: components, state, data fetching, forms, routing. Prefer it over frontend-slides for anything that isn't a full-screen presentation |
| Source | **FACT:** `skills/frontend-patterns/SKILL.md` in `affaan-m/ECC` (also `.agents/skills/frontend-patterns/`) |
| Install | Your notes give no command. By the same `skills` CLI pattern it would be `npx skills add https://github.com/affaan-m/ECC --skill frontend-patterns` — **UNVERIFIED for this specific skill**; run `npx skills add https://github.com/affaan-m/ECC --list` first to confirm the name |

### D.E remotion-video-creation

| | |
|---|---|
| What it is | A skill for **video and timeline-based visuals** built with Remotion (videos written in React), not ordinary website interactions |
| Good for | Cinematic hero videos, product demonstrations, scroll-controlled video sequences, 3D showcases, animated explanations, feature demos, animated charts, captions, background videos, mobile app demos |
| Use CSS/JS instead for | Hover effects, button animations, navbar animations, simple transitions, loading animations, normal scroll reveals |
| Combination | **Remotion** makes the video/timeline · **CSS/JS** handles normal UI interactions · **scroll integration** links scroll position to a video timeline when it's justified |
| Source | `https://github.com/affaan-m/ECC/tree/main/skills/remotion-video-creation` — **FACT:** exists. Contains `SKILL.md`, ~27 rule files (animations, captions, charts, transitions, audio, 3D…) and example `.tsx` assets |
| Install | `npx skills add https://github.com/affaan-m/ECC --skill remotion-video-creation` |
| Licence note | **UNVERIFIED:** Remotion itself has its own licence terms (free for individuals and small teams, paid above a company size). Check remotion.dev/license before shipping commercially |

### D.F banner-design

| | |
|---|---|
| What it is | **FACT:** a skill that designs banners for social media, ads, website heroes and print, offering several art-direction options with CSS-built, supplied or optionally generated visuals. MIT licence |
| Principles | **Attention** (stop the scroll) · **Emotion** (make them feel the problem/benefit) · **Focus** (one message) · **Understanding** (readable in seconds) · **Action** (one clear next step) |
| Good for | Hero banners, promotional banners, product banners, feature banners, CTA banners, event banners, announcement banners, blog headers — and X/LinkedIn covers |
| Not for | Whole application architecture, full websites, video |
| Source | `https://github.com/nextlevelbuilder/ui-ux-pro-max-skill/tree/main/.claude/skills/banner-design` — **FACT:** exists (`SKILL.md` + `references/banner-sizes-and-styles.md`); it says it's self-contained and needs no scripts |
| Note | Its style list includes gradients, glassmorphism and neon — Cushn's brand rules forbid those (`DESIGN.md Part A` §3). Always point it at our brand doc |
| Install | `npx skills add https://github.com/nextlevelbuilder/ui-ux-pro-max-skill --skill banner-design` — syntax valid for the `skills` CLI; confirm the name with `--list`. The repo's main install (`uipro init --ai claude`) installs the whole UI UX Pro Max kit, not just this skill |

### D.G frontend-design

| | |
|---|---|
| What it is | **FACT:** Anthropic's official design-direction skill (Apache-2.0), in `anthropics/skills` at `skills/frontend-design/SKILL.md` (a copy also ships as a Claude Code plugin in `anthropics/claude-code`) |
| Covers | Visual identity, colour, typography, layout, spacing, hero design, animation, interactions, responsive design, UX psychology, UI copy — with an explicit push away from generic "AI-looking" interfaces |
| When | Early — before building screens or when redesigning — so the visual direction is set before components multiply |
| Design vs engineering | It shapes *what it should look and feel like*. Engineering (state, data, accessibility mechanics, performance) still follows `TDD.md` and the component specs |
| Install options | Claude Code: `/plugin marketplace add anthropics/skills` then install the skill · Other agents: `npx skills add https://github.com/anthropics/skills --skill frontend-design` (both reported by multiple skill directories; re-check on github.com/anthropics/skills) |
| Already available? | **FACT:** it's available in Benjamin's Claude (chat) sessions as `frontend-design`. Claude Code needs its own install |

---

## E. Skill and tool selection guide

| Skill / tool | Kind | Primary responsibility | Best use | Not intended for |
|---|---|---|---|---|
| frontend-design | Skill | Overall visual direction | Designing the website experience | Backend architecture |
| 21st.dev | Component library + MCP | UI components and inspiration | Finding and adapting UI components | Business logic |
| frontend-slides | Skill | Slide-like storytelling | Full-screen presentations | Ordinary dashboards |
| frontend-patterns | Skill | Normal frontend patterns | Standard application interfaces | Video production |
| remotion-video-creation | Skill | Video / timeline visuals | Cinematic demonstrations | Simple hover effects |
| banner-design | Skill | Attention-focused visuals | Banners and promotional sections | Entire application architecture |
| Chrome DevTools MCP | MCP server | Browser inspection and testing | QA, debugging, performance | Designing the UI |

Order of authority when they disagree: **your project docs → design system → skill guidance → component defaults.**

---

## F. Recommended development workflow

1. Understand the project and hackathon requirements (`HACKATHON.md`)
2. Define the product's main functionality (PRD, SRS)
3. Split landing-page and application responsibilities (Part A)
4. Map the judge and user journeys (Part C, `PRODUCT.md Part B`)
5. Set the visual direction (brand + design system; frontend-design skill)
6. Define the landing page structure (Part B)
7. **Build the actual application** (BUILD.md Part A features)
8. Integrate components and visual assets that fit the design system
9. Add animation/video only where it earns its place
10. Inspect the live interface with browser tools
11. Test mobile, tablet and desktop layouts
12. Fix visual and functional problems
13. Test the full judge journey end to end
14. Verify the live demo and every piece of technical evidence

> **The landing page never takes priority over the core product.** A beautiful pitch for a product that doesn't work loses.

---

## G. Prompt library

Every prompt assumes the agent reads the project docs first and invents nothing.

**1. Design the hackathon landing page**
> Read `HACKATHON.md`, `PRODUCT.md Part A`, `DESIGN.md Part A`, `DESIGN.md Part B` and `DESIGN.md Part C` S-01. Propose a landing page structure using Part B of `BUILD.md Part D`, keeping only sections we have real content for. Use only features that exist in BUILD_PLAN as approved. Show me the structure and copy plan before writing code.

**2. Improve the hero**
> Review the current hero against `DESIGN.md Part A` and the judge test "what is it, who is it for, how do I try it" in 5 seconds. Suggest 3 headline/sub-line/visual options using our tokens and copy rules. Don't add claims we can't prove.

**3. Find 21st.dev components**
> (See D.A prompt.)

**4. Build a consistent design system**
> Implement the tokens in `DESIGN.md Part B` §2–§3 as the Tailwind theme and CSS variables, then build components C-01, C-02, C-05, C-10, C-11, C-12, C-15 with every state on a `/dev/kit` page. Don't invent new colours or sizes; ask if something is missing.

**5. Presentation-style storytelling (frontend-slides)**
> Using the frontend-slides skill, draft a 6-slide HTML pitch that follows `DEMO_PLAN.md` (or, if it doesn't exist yet, the video structure in `HACKATHON.md` §10). Use only real data from `/stats` and real screenshots. Apply our brand rules, not the skill's default presets.

**6. Cinematic product demo (Remotion)**
> Using remotion-video-creation, plan a 30-second clip showing the cover flow (S-03 → S-04 → S-05 → S-06) with captions, built from real screen recordings. Keep it calm and on-brand (`DESIGN.md Part A`). Plan first; don't install anything without my approval.

**7. High-impact banner (banner-design)**
> Using banner-design, create 3 options for an X header (1500 × 500) and a README banner for Cushn. Follow `DESIGN.md Part A` exactly: dark ground, one amber accent, wordmark, one real number, no gradients/glass/neon.

**8. Test the site with Chrome DevTools MCP**
> Open `http://localhost:3000` in the test Chrome profile. Go through UF-02 from `PRODUCT.md Part B` using the devnet test wallet. Report console errors, failed network requests, and screenshots of each step. Don't change code yet — give me a list of issues with severity per `DESIGN.md Part G`.

**9. Check mobile, tablet and desktop**
> Check every screen touched by this feature at the sizes in `DESIGN.md Part G` §2. Screenshot each. List overflow, clipping, tap-target and focus problems, and the fix you propose.

**10. Inspect errors and network requests**
> Reproduce [problem] in the browser. Capture console output and the failing network request (URL, status, response body — redact keys). Then follow `BUILD.md Part C` §3 and give me the fix report template.

**11. Review the full judge journey**
> Act as a hackathon judge with 3 minutes and no wallet funds. Start from the live link and follow Part C. At each stage, say what you understood, what confused you, and any broken link, misleading claim or fake feature. Then rate the experience against `HACKATHON.md` §3.

---

## H. Installation and security policy

### H.1 Registry

| Name | Category | Source | Install command | Target agent | Installed | Verification (Nov 17) | Dependencies | Security notes |
|---|---|---|---|---|---|---|---|---|
| frontend-design | Skill | github.com/anthropics/skills · `skills/frontend-design` | `/plugin marketplace add anthropics/skills` or `npx skills add https://github.com/anthropics/skills --skill frontend-design` | Claude Code | ❌ (available in chat only) | Path confirmed by several directories; official Anthropic repo | None | Instructions only (SKILL.md + licence) |
| Chrome DevTools MCP | MCP server (+ skills via plugin) | github.com/ChromeDevTools/chrome-devtools-mcp | Plugin route (FACT) or `claude mcp add …` (UNVERIFIED form) | Claude Code | ❌ | README read | Node, Google Chrome | Agent can read/modify browser data → separate profile, test wallet only; disable CrUX, usage stats, update checks if wanted |
| 21st.dev | Component library + MCP | 21st.dev · npm `@21st-dev/cli` (MIT) | `npx @21st-dev/cli@latest init --client claude` (+ `--write`) | Claude Code | ❌ | Official MCP page + help docs read | Node, 21st account / API key | API key in env/config — never commit `.mcp.json` if it contains a key; components are third-party code — review before adding |
| frontend-slides | Skill | github.com/affaan-m/ECC · `skills/frontend-slides` (MIT) | `npx skills add https://github.com/affaan-m/ECC --skill frontend-slides` | Claude Code | ❌ | Folder and files listed | Python (for PPTX script), shell | Contains `export-pdf.sh` and `extract-pptx.py` — read before running |
| frontend-patterns | Skill | github.com/affaan-m/ECC · `skills/frontend-patterns` | Not given in source; confirm with `npx skills add … --list` | Claude Code | ❌ | Folder listed | None seen | Instructions only (SKILL.md) |
| remotion-video-creation | Skill | github.com/affaan-m/ECC · `skills/remotion-video-creation` | `npx skills add https://github.com/affaan-m/ECC --skill remotion-video-creation` | Claude Code | ❌ | Folder and files listed | Remotion, React, ffmpeg (for rendering) | Example `.tsx` files only; Remotion licence terms apply |
| banner-design | Skill | github.com/nextlevelbuilder/ui-ux-pro-max-skill · `.claude/skills/banner-design` (MIT) | `npx skills add https://github.com/nextlevelbuilder/ui-ux-pro-max-skill --skill banner-design` | Claude Code | ❌ | SKILL.md header read: self-contained, no scripts | None (optional image generation) | Its default styles conflict with our brand — always point it to our brand doc |
| `skills` CLI | Installer | Vercel `vercel-labs/skills` (npm `skills`) | `npx skills add <source> --skill <name>` | Many agents | n/a | Official Vercel announcement + README | Node | Collects anonymous telemetry; disable with `DISABLE_TELEMETRY=1` or `DO_NOT_TRACK=1`. Installs into project folders by default; `-g` for global |

### H.2 Rules before any install
1. Check the marketplace / directory page.
2. Open the actual source repository.
3. Read `SKILL.md` in full.
4. Read every companion file and script.
5. Check compatibility with Claude Code on Windows/PowerShell.
6. Explain any risky permission or behaviour (network calls, file writes, telemetry, browser access).
7. **Get Benjamin's approval.**

- Never run an unknown install script without approval.
- Never claim a skill or MCP is installed without checking (`/mcp`, the skills folder, or the plugin list).
- Never commit config files that contain API keys.
- Install into the project (default) unless it's genuinely needed everywhere.

---

## I. Applied to Cushn

General guidance above; **confirmed project decisions** below come from the approved docs.

### I.1 Decisions

| Question | Answer | Label |
|---|---|---|
| Landing page needed? | **Yes** — it's S-01 at `/` in the same Next.js app (no separate site) | FACT (DESIGN.md Part C S-01, TDD §9.1) |
| Separate marketing website? | **No** | RECOMMENDATION |
| What's in the app (the proof)? | Positions → cover builder → review → transaction → my covers → redeem; public proof pages; public stats | FACT (DESIGN.md Part C) |
| Technical evidence | Public repo, `/stats` (real traction, own wallets excluded), `/proof/[market]` for every resolution, pm-AMM program ID, transaction links, architecture diagram from TDD §6 | FACT |

### I.2 What the judge should experience
1. Open the link on any device → S-01 says "Liquidation cover for Solana perps" with a live cushion meter.
2. Scroll: problem (one trader, one wick) → how it works (3 steps) → live stats → latest results with proof links.
3. **Without a wallet:** open a proof page and the stats page — evidence first, no barrier.
4. **Try it:** Launch app → connect → if no Jupiter position, use **Cover manually** on the **devnet demo** (free test USDC via the pm-AMM faucet) so a judge never has to spend money.
5. Watch the 3-minute pitch video linked from the hero.

### I.3 Proposed additions to S-01 (need approval, then update `DESIGN.md Part C` S-01 and `DESIGN.md Part E`)

| Part B section | Today in S-01 | Proposal |
|---|---|---|
| 1 Nav | Wordmark + Connect | Add **Launch app** label for visitors (Connect stays for returning users) |
| 3 Problem | — | One short block: a trader, a wick, a number |
| 5 Demo | — | 30–60 s captioned GIF/video of the cover flow + "Watch the 3-min pitch" |
| 8–9 Architecture & stack | — | Small diagram (TDD §6 simplified) + "Built on pm-AMM (Spark/PREDICT), Jupiter Perps, Pyth, OrbitFlare" with what each does |
| 10 Results | Live stats | Keep — real numbers only |
| 11 Resources | Footer links | Add repo, docs, program ID, proof pages |
| 12 Final CTA | — | "Try it free on devnet" + Launch app |

### I.4 Which skills and tools to use

| Tool | For Cushn | When | Priority |
|---|---|---|---|
| frontend-design | Yes — check the landing and builder against our direction | Feature 4 (UI kit), Feature 18 (polish) | **Use** |
| Chrome DevTools MCP | Yes — console/network checks and screenshots during every feature test; **separate Chrome profile + devnet wallet only** | From Feature 1 | **Use** |
| frontend-patterns | Useful for Next.js state/data patterns | Features 5–11 | Optional |
| 21st.dev | Only for landing sections (problem block, footer), restyled to our tokens | Feature 18 | Optional |
| banner-design | X header, README banner, social cards, following our brand | Day 6 (submission prep) | Optional |
| remotion-video-creation | Animated captions or cushion-meter clip for the pitch video — only after feature freeze | Day 6–7 | Optional, low |
| frontend-slides | Not needed: we pitch by video, not a slide site | — | Skip |

### I.5 MVP priority
1. The app's main journey works on devnet, then mainnet (BUILD.md Part A, Features 1–19).
2. S-01 as specified, with real stats and proof links.
3. The S-01 additions in I.3 (problem, demo, stack, final CTA) — only after the core journey works.
4. Banners and video polish last.

### I.6 Not verified
- The exact `claude mcp add` syntax for Chrome DevTools MCP (use the plugin route, or check `--help`).
- Whether Chrome DevTools MCP exposes viewport emulation.
- `npx skills add … --skill frontend-patterns` (no command in the source; confirm with `--list`).
- Remotion licence terms for this use.
- frontend-design install commands come from skill directories, not from a page on github.com/anthropics/skills itself.

---

# Part E — Feature guide

> Filled in **after each approved feature** (Part B, Phase 5).

For each feature, add a section with: what it does · why it's needed · what happens when a user uses it · how it works behind the scenes · important files and how they fit · frontend ↔ backend communication · tables/APIs/services used · inputs and outputs · terms to know · limitations · what to know before demoing to judges.

| Feature | Approved | Section |
|---|---|---|
| 0 · Environment, repo, README v1 | Dec 1 | [Feature 0](#guide-feature-0--environment-repo-readme-v1) |
| 1 · Monorepo skeleton + landing page | Dec 1 | [Feature 1](#guide-feature-1--monorepo-skeleton--landing-page) |
| 2 · pm-AMM proof script | Dec 2 | [Feature 2](#guide-feature-2--pm-amm-proof-script) |
| 3 · core maths package | Dec 2 | [Feature 3](#guide-feature-3--core-maths-package) |
| 4 · Base UI components | Dec 2 | [Feature 4](#guide-feature-4--base-ui-components) |
| 5 · Wallet connect | Dec 2 | [Feature 5](#guide-feature-5--wallet-connect) |
| 6 · Positions screen | Dec 2 | [Feature 6](#guide-feature-6--positions-screen) |
| 7 · Database + worker skeleton | Dec 2 | [Feature 7](#guide-feature-7--database--worker-skeleton) |
| 8 · Keeper | Dec 2 | [Feature 8](#guide-feature-8--keeper) |
| 9 · Cover builder | Dec 2 | [Feature 9](#guide-feature-9--cover-builder) |
| 10 · Buy flow | Dec 2 | [Feature 10](#guide-feature-10--buy-flow) |
| 11 · Indexer + My covers | Dec 2 | [Feature 11](#guide-feature-11--indexer--my-covers) |
| 12 · Resolver + proof page | Dec 2 | [Feature 12](#guide-feature-12--resolver--proof-page) |


---

## Guide: Feature 0 · Environment, repo, README v1

**Approved:** Dec 1, 2026

**1. What was built.** No app code. This feature got your Windows PC ready and started the GitHub backup: the 5 planning docs as the first commit, then `.gitignore`, `.env.example`, README v1 and `CLAUDE.md`.

**2. Why it's needed.** Every later feature runs on these tools, and the hackathon rules want a backup, secret protection and a README from the first hour.

**3. What you can do now.** Run `git`, `gh`, `node`, `pnpm` and `solana` in any new terminal; open the project at `C:\Users\softapha\Cushn`; see it on GitHub on branch `claude/relaxed-ride-hmo9gk`.

**4. How it works behind the scenes.**
- **Two devnet wallets, two roles.** The *authority* wallet (`2BXW5XN7mKha1un8FipnYHGwb1cAXygg94FWjrBJwq8r`) is Cushn's server wallet: it will create and resolve markets (the pm-AMM only lets a market's creator resolve it). Its key is the file `keys\devnet-authority.json`, which Git ignores. The *trader* wallet (`ESg3vE7eU5JDt44jaDbsFhhBjiW3veGKLTqPbhR9hgGD`) lives in Solflare and acts like a real user. Keeping them apart means test purchases look like real traders' purchases (TDD D-6) and the authority key never sits in a browser (TDD §16.1).
- **Test money.** Devnet SOL (fees and market rent) came from faucet.solana.com; the command-line airdrop is closed on devnet. Test USDC ("mUSDC") came from the pm-AMM faucet, 1,000 per wallet per hour.
- **The pm-AMM quickstart** (run in `C:\Users\softapha\pm-amm-quickstart`, outside the repo) proved the pm-AMM SDK works on your PC with Node 26: it created market `FvkaYeet4gHraHVe41fqpwM6LonifDcMRAsSyvC1ksHF` with 50 mUSDC and bought 9.51 YES for 5 mUSDC (YES moved 50.00% → 53.03%).

**5. Important files.**
| File | Purpose |
|---|---|
| `.gitignore` | Keeps `.env`, `keys/` and build junk out of Git |
| `.env.example` | Names of every setting the app will need, with placeholders. Copy to `.env` and fill in; `.env` is never committed |
| `README.md` | The one public description of the project; grows with every feature |
| `CLAUDE.md` | Tells future Claude Code sessions to read the 5 docs and follow this protocol |
| `keys/devnet-authority.json` | **Only on your PC.** The devnet authority wallet. Never commit, share or paste it |

**6–8. Frontend/backend, services, inputs/outputs.** None yet. External services touched: Solana devnet, faucet.solana.com, the pm-AMM devnet faucet and program.

**9. Terms.**
- **PATH:** the list of folders Windows searches when you type a command.
- **Keypair:** a wallet stored as a file; the public key is the address (shareable), the private key controls it (secret).
- **Devnet:** Solana's free test network. Coins there have no value.
- **Lamport:** the smallest unit of SOL (1 SOL = 1,000,000,000 lamports).
- **Hash:** a fingerprint of a file, used to check it hasn't changed.

**10. Limitations.**
- Solana CLI is v4.3.2 from prebuilt files, because the one-click installer failed (see `HACKATHON.md` §6).
- After installing anything, VS Code must be fully restarted before its terminals find the new command.
- Node v26 is newer than the SDKs mention; the quickstart worked, and Feature 2 tests more.
- The quickstart's `npm install` reported 10 vulnerabilities in its dependencies (throwaway folder, devnet only). Cushn's own dependencies will be checked with `pnpm audit` in CI.

**11. Before demoing to judges.** Nothing to demo yet. The commit history from Dec 1 is our evidence that all code was written during the hackathon.

---

## Guide: Feature 1 · Monorepo skeleton + landing page

**Approved:** Dec 1, 2026 · **Live:** https://cushn-web-6euh.vercel.app

**1. What was built.** The project's skeleton (a pnpm + Turborepo monorepo) and the first screen: a static version of the landing page (S-01). Plus automatic checks (tests, lint, type check, formatting, build) that run on every push.

**2. Why it's needed.** Every later feature plugs into this structure, and the playbook says to be online early. Judges can already open a real link.

**3. What happens when someone visits.** They see the headline, an example cushion meter, the 3 steps, true stats (all zero, since nothing has been sold yet) and "No results yet". The Connect buttons are greyed out with a note, because wallets arrive in Feature 5. "How it works" scrolls to the steps.

**4. How it works behind the scenes.**
- **Monorepo:** one repo holding several projects. `pnpm-workspace.yaml` lists them (`apps/*`, `packages/*`); `turbo.json` runs the same task (build, test…) in each and caches results.
- **Next.js** builds the page ahead of time into plain HTML ("static"), so it loads fast and needs no server.
- **Design tokens** (colours, fonts, sizes) live in one place, `apps/web/app/globals.css`, so every screen uses the same brand values.
- **Copy and numbers:** all text comes from `lib/copy.ts` (keys from DESIGN Part E) and all numbers go through `lib/format.ts`. Money is stored as whole numbers of USDC base units (1 USDC = 1,000,000), so there are no rounding errors.
- **CI:** `.github/workflows/ci.yml` makes GitHub run format → lint → typecheck → test → build on every push. The README badge shows the result.

**5. Important files.**
| File | Purpose |
|---|---|
| `package.json`, `pnpm-workspace.yaml`, `turbo.json` | Monorepo setup and the root commands (`pnpm test`, `pnpm build`…) |
| `packages/config/` | Shared TypeScript settings (strict mode) |
| `apps/web/app/layout.tsx` | Wraps every page: loads the 3 fonts, sets the page title and colours |
| `apps/web/app/page.tsx` | The landing page (S-01) |
| `apps/web/app/globals.css` | Design tokens from DESIGN Part B |
| `apps/web/components/` | The wordmark, the example meter and the stat tiles |
| `apps/web/lib/copy.ts` · `format.ts` | All interface text · the one number formatter |
| `*.test.ts(x)` | 20 automatic tests |
| `.github/workflows/ci.yml` | The CI checks |

**6–8. Frontend/backend, services, inputs/outputs.** No backend yet. Vercel hosts the page (settings: Root Directory `apps/web`, Framework Next.js; see TDD §19.3). No user input yet.

**9. Terms.**
- **Monorepo:** several apps and packages in one repo, sharing settings.
- **Static page:** HTML built once at build time, served as-is.
- **Design token:** a named design value (for example `accent` = #F2B36B) used everywhere instead of raw values.
- **CI:** continuous integration, automatic checks on every push.
- **Lint:** an automatic check for code mistakes and bad patterns.

**10. Limitations / mock parts (each replaced later).**
- 🧪 The Connect buttons are disabled (Feature 5).
- 🧪 The meter is a fixed, labelled example (Feature 4 builds the live one).
- The stats show true zeros (Feature 14 connects them to real data).
- "How it works", Stats and "Open in Solflare" links come with their screens (Features 14 and 18 and the S-13 page).
- `next dev` creates `apps/web/AGENTS.md` (notes for AI tools); it's git-ignored on purpose.

**11. Before demoing to judges.** Say plainly that the Connect button and the meter are placeholders at this stage. The zero stats are real.

---

## Guide: Feature 2 · pm-AMM proof script

**Approved:** Dec 2, 2026

**1. What was built.** `packages/pm-amm-client`, Cushn's own wrapper around the official pm-AMM SDK, plus two devnet-only scripts: `demo` (one full market lifecycle) and `measure` (cover cost by seed size).

**2. Why it's needed.** Buying, resolving and redeeming through the pm-AMM *is* the product and the bounty requirement. This was the riskiest unknown, now proven from our own code.

**3. What happens when you run `pnpm --filter pm-amm-client demo`.** Using the authority wallet, it creates a 6-minute market seeded with 20 mUSDC at 10% YES, quotes and buys 100 YES, waits for the end, resolves YES (only the creator can, only after the end), and redeems the YES for mUSDC at 1:1. Each step prints an explorer link.

**4. How it works behind the scenes.**
- `CushnPmAmm` (in `client.ts`) wraps the SDK's `send.*` calls: `createMarket` (create + seed in one transaction), `deposit`, `quoteBuyYes`, `buyYes`, `resolve`, `redeem` (the SDK calls it `claimWinnings`), plus `balances`.
- **Quotes:** pm-AMM swaps are priced by *USDC in*, but Cushn sells cover by *YES tokens*. `quoteBuyYes(tokens)` searches for the smallest USDC amount that buys at least N YES, using the pm-AMM team's official quote helper (`helpers.ts`, MIT licence, copied with credit). It includes the 2% fee and the time decay of liquidity.
- **Safety rails:** the scripts refuse to run unless the cluster is devnet; market inputs are checked before any transaction (name length, duration ≥ 330 s, price 1–99%, seed > 0); the key file is read from `keys/` and never printed.

**5. Important files.**
| File | Purpose |
|---|---|
| `src/client.ts` | The wrapper and the token-based quote |
| `src/helpers.ts` | Official pm-AMM quote maths (copied, MIT) |
| `src/config.ts` | Program ID, devnet/mainnet USDC mints, explorer links |
| `src/script-utils.ts` | Loads the key, enforces devnet only |
| `src/demo.ts` · `src/measure.ts` | The proof script · the seed-cost measurement |
| `src/*.test.ts` | 15 unit tests (quote search, input limits, devnet guard) |

**6–8. Services, inputs and outputs.** Solana devnet and the pm-AMM program `GV1F…N16y`. Input: the authority keypair (with devnet SOL and mUSDC). Output: on-chain transactions plus printed links. No database or worker yet.

**9. Terms.**
- **Seed / liquidity:** mUSDC put into a market so people can trade. More seed means smaller price moves.
- **Price impact:** how much your own buy pushes the price up.
- **Slippage limit:** the minimum you accept; the transaction fails if you'd get less.
- **Resolve:** the creator declares the result after the end.
- **Redeem:** swap winning tokens for USDC, 1:1.

**10. Findings and limitations.**
- **330 s minimum:** exactly 300 s (the pm-AMM minimum) fails with `InvalidDuration`, because the end time is set before the transaction travels. The wrapper requires ≥ 330 s, so a "5m" cover lasts 5.5–10 min (PRODUCT BR-05).
- **Cover cost depends heavily on seed (Q-3):** 100 YES costs $81.63 at a $20 seed vs $5.10 fair at a 5% start. **Seed and budget decision pending before Feature 8** (TDD Q-3, R-9, §24.1).
- **Fewer tokens if the buy lands late:** a buy that lands a few seconds after its quote can get slightly fewer YES (99.89 instead of 100). Fine for this proof; Feature 10 must guarantee ≥ N (TDD §23).
- Creating a market costs **0.0278 SOL**. The seed stays in the market as liquidity (not withdrawn by the script).
- Harmless console noise: the `bigint` bindings line and Vite's "ESM syntax" notice.

**11. Before demoing to judges.** This is the strongest proof so far that the pm-AMM is core: show a demo run and its explorer links (create, buy, resolve, redeem). Explain that the high quote comes from the deliberately tiny $20 test seed.

---

## Guide: Feature 3 · core maths package

**Approved:** Dec 2, 2026

**1. What was built.** `packages/core`: every money and market calculation Cushn needs, as pure functions (no network, no wallet), plus a temporary `/dev/calc` page to try them by hand.

**2. Why it's needed.** The cover builder (Feature 9), the keeper (Feature 8) and manual cover (Feature 16) all need the same numbers. One tested package means the web app and the worker can't disagree about a strike, an expiry or a fee.

**3. What happens on `/dev/calc`.** You enter asset, side, entry, current price, leverage, margin and coverage. The page shows the liquidation estimate, market direction, suggested strike, basis gap, and tokens + end time for each of the 7 lengths. Strike −/+ steps the strike along the grid.

**4. How it works behind the scenes.**
- **Units:** money and prices are `bigint` in 6-decimal base units (1 USDC = 1,000,000; $143.20 = 143,200,000), so no rounding errors.
- **Strike (BR-03):** long → round the liquidation price up to the grid (SOL $0.50 / ETH $5 / BTC $50); short → round down. If that's within 0.5% of the current price, step away from it.
- **Expiry (BR-05):** take now + the length (at least 330 s), then round up to the length's schedule: 5/15-min boundaries, the hour, 4-hour blocks from 00:00 UTC, midnight UTC, Monday 00:00 UTC, the 1st of the month.
- **Size (BR-04/07):** floor(margin × coverage%), capped at 500 (≤ 24h) or 200 (7d/30d). Caps are settings, so the seed decision can change them in one place.
- **Fees (BR-08):** 2% of the USDC leg; half goes to Cushn as market creator.
- **Gap (BR-15):** strike vs liquidation in basis points; warns above 3% or when the strike is past liquidation.

**5. Important files.**
| File | Purpose |
|---|---|
| `packages/core/src/units.ts` | Base units, dollar parsing, rounding helpers |
| `market.ts` | Assets, sides, strike grid steps, long → down / short → up |
| `liquidation.ts` | The liquidation estimate (labelled as an estimate) |
| `strike.ts` | Suggest, step, prefer existing, 0.5% rule |
| `expiry.ts` | Cover lengths, `nextExpiry`, schedule check (V-12) |
| `size.ts` · `fees.ts` · `gap.ts` | Cover size and caps · fees · basis gap and distance |
| `core.test.ts` | 30 tests |
| `apps/web/app/dev/calc/` | Temporary calculator page (+ 3 tests) |

**6–8. Services, inputs and outputs.** None: pure maths. Inputs are numbers; outputs are numbers. The web app imports it as the `core` workspace package (`transpilePackages` in `next.config.ts`).

**9. Terms.**
- **Grid:** the fixed set of allowed strikes.
- **Basis point (bps):** 0.01%.
- **Basis gap:** distance between strike and liquidation price.
- **Scheduled expiry:** one of the fixed UTC end times markets can have.

**10. Limitations.**
- The liquidation price is an **estimate** (ignores maintenance margin and fees, Q-7); Feature 6 uses the venue's own value where it exists.
- Caps are BR-07 defaults until the seed decision.
- A "30d" cover chosen late in a month can run up to ~60 days (rule: the 1st of the month at least 30 days away).
- `/dev/calc` uses plain dev-only text, not product copy, and **must be deleted before submission** (Feature 21).

**11. Before demoing to judges.** Nothing user-facing yet; the strongest point is the test suite (`pnpm test`), which encodes the business rules.

---

## Guide: Feature 4 · Base UI components

**Approved:** Dec 2, 2026

**1. What was built.** The nine reusable building blocks from DESIGN Part B/D (button, chips, status badge, quote breakdown, cushion meter, bottom sheet, toast, banner, tab bar), plus a temporary `/dev/kit` page showing every one in every state. The landing page now uses the real cushion meter.

**2. Why it's needed.** Every screen from Feature 5 on is assembled from these, so the look, the accessibility and the behaviour only have to be right once.

**3. What happens when a user interacts.** Buttons shrink slightly when pressed and show a spinner plus a verb while loading. Chips behave like radio buttons (arrow keys). Sheets slide up on phones and close with ×, Esc, a tap outside or a swipe, unless locked while a wallet is open. Toasts disappear on their own (errors stay longer). Banners stay until the problem is gone.

**4. How it works behind the scenes.**
- All text comes from `lib/copy.ts` (DESIGN Part E keys), all numbers and times from `lib/format.ts`, and all maths from `packages/core`.
- **CushionMeter** places the markers on a window from the lowest to the highest value ± 2%, so long and short positions mirror automatically. "Near" (within 2%) pulses the strike marker once; "touched" fills to the strike.
- **QuoteBreakdown** never shows a cost without its fee, and never shows an old quote as current (expired = faint grey with the cost struck through).
- **BottomSheet** uses the browser's own `<dialog>`, which keeps keyboard focus inside and makes the page behind it inert. Focus goes to the title on open and back to the button on close.
- **`useNow`** reads the clock only after the page loads, which avoids Next.js "hydration" mismatches.

**5. Important files.**
| File | Purpose |
|---|---|
| `apps/web/components/ui/*.tsx` | The 9 components |
| `apps/web/components/ui/ui.test.tsx` | 22 component tests |
| `apps/web/lib/format.ts` | Added `formatTime` (local time first, UTC in brackets) and `spokenUsd` |
| `apps/web/lib/useNow.ts` | Hydration-safe clock |
| `apps/web/app/globals.css` | One-time pulse animation; no focus ring on code-focused headings |
| `apps/web/app/dev/kit/` | Temporary showcase page |

**6–8. Services, inputs and outputs.** None. Components take data as props; live data arrives with later features.

**9. Terms.**
- **Component:** a reusable piece of UI.
- **Props:** the values a component is given.
- **aria-live:** tells screen readers to announce changes.
- **Hydration:** the browser taking over server-made HTML. If the two differ, React errors.

**10. Limitations.**
- Tab-bar links point to pages that don't exist yet (they come in Features 6, 11, 14 and 20).
- The landing meter still uses fixed example numbers until a live price source exists (Feature 12).
- Remaining components (C-03 PositionCard, C-04 CoverCard, C-08, C-09, C-16–C-24) are built with the screens that use them.
- `/dev/kit` and `/dev/calc` **must be deleted before submission** (Feature 21).

**11. Before demoing to judges.** The cushion meter is the brand's visual signature: worth showing on the landing page and in the pitch.

---

## Guide: Feature 5 · Wallet connect

**Approved:** Dec 2, 2026

**1. What was built.** Wallet connection (S-02 sheet), the header address chip and menu, a working landing button, and the app shell (header, tab bar, devnet note) with a placeholder `/positions` page.

**2. Why it's needed.** Every trader action starts with a connected wallet: reading positions, buying, redeeming.

**3. What happens when a user interacts.** Connect opens the sheet listing the wallets installed in the browser; inside a wallet's own browser it connects in one tap. Cancelling shows E-01 and keeps the sheet open. Approving goes to `/positions`. The chip menu copies the address, opens the devnet explorer, or disconnects (toast, back to the landing page). A refresh reconnects automatically. Wallet-only pages ask you to connect and stay where you are.

**4. How it works behind the scenes.**
- `WalletProviders` (in the root layout) sets up the Solana connection (our own devnet RPC) and the wallet adapter.
- Phantom, Solflare and Backpack announce themselves through the **Wallet Standard**, so the app finds them without wallet-specific code; the library adds the Mobile Wallet Adapter on Android.
- One context (`useConnectSheet`) lets any button open the sheet.
- Wallet errors are handled in one place (no duplicate toasts) and only while the sheet is open.
- The sheet's contents are only rendered while it's open. The server can't see wallets, so rendering them earlier caused a hydration error (found by the end-to-end test and fixed).
- **Wrong network:** wallets don't tell websites which cluster they're on, so Cushn uses its own RPC, shows "Demo on Solana devnet. Test money only." and will raise E-03 only when a mismatch is actually detected (Feature 10).

**5. Important files.**
| File | Purpose |
|---|---|
| `components/wallet/WalletProviders.tsx` | Connection + wallet context, error handling, `useConnectSheet` |
| `components/wallet/ConnectSheet.tsx` | S-02 |
| `components/wallet/AddressChip.tsx` · `WalletButton.tsx` · `LandingCta.tsx` | Header chip and menu · Connect/chip switch · landing button |
| `components/wallet/AppShell.tsx` · `app/(app)/layout.tsx` | Frame for wallet-only routes |
| `app/(app)/positions/` | 🧪 placeholder until Feature 6 |
| `components/wallet/wallet.test.tsx` · `test/render.tsx` | Tests and a test helper (router + wallet providers) |

**6–8. Services, inputs and outputs.** The browser wallet (Wallet Standard) and the devnet RPC (`NEXT_PUBLIC_MARKETS_RPC_URL`, default public devnet). Input: the user's approval in their wallet. Output: the connected public key. Nothing is stored on a server.

**9. Terms.**
- **Wallet Standard:** a common way for wallets to announce themselves to websites.
- **Wallet adapter:** the library that talks to wallets.
- **autoConnect:** reconnects the last-used wallet after a refresh.
- **Route group `(app)`:** a folder that shares a layout without changing URLs.

**10. Limitations.**
- The Covers, Stats and More tabs lead to "not found" until Features 11, 14 and 20.
- Wrong-network detection waits for transaction simulation (Feature 10).
- `/positions` is a placeholder until Feature 6.
- The "Open in Solflare" deeplink comes in Feature 18.

**11. Before demoing to judges.** Show connecting inside the **Solflare** and **Phantom** mobile browsers: one tap, no wallet list.

---

## Guide: Feature 6 · Positions screen

**Approved:** Dec 2, 2026 (option A: the exact Phoenix liquidation match, AC-01, is still to be checked on a real isolated position)

**1. What was built.** `packages/perps-adapter` (Phoenix and Jupiter readers), a server route `/api/positions`, and the real Positions screen (S-03) with position cards (C-03).

**2. Why it's needed.** Cover starts from a position: the liquidation price sets the strike.

**3. What happens when a user interacts.** After connecting, the screen asks the server for the wallet's positions. Cards appear, sorted so coverable positions closest to liquidation come first. Refresh re-reads them, and data refreshes every 15 s. With no positions, it shows the empty state with links to Phoenix and Jupiter. If one venue fails, the other's positions still show, with a note.

**4. How it works behind the scenes.**
- **Phoenix:** the public API gives the trader state (cross account = subaccount 0; isolated accounts = 1+, one position each). For isolated accounts, the liquidation price comes from the Phoenix Rise SDK's margin maths, fed with market settings converted the way Phoenix's docs show. The SDK's own data loaders lag the live API, so Cushn fetches the data itself (R-15). Cross positions are listed; a cross account holding a single position is coverable (same calculator, with a note that the price moves), others go to manual cover (BR-01, changed Dec 3).
- **Jupiter:** each wallet has 9 fixed position addresses (3 longs, 6 shorts). Cushn derives them and reads all 9 in one RPC call, then decodes the bytes at the IDL offsets (checked on a real mainnet account). Jupiter doesn't publish its liquidation formula, so Cushn shows a labelled estimate: entry × (1 ∓ collateral ÷ size).
- **Current price** for "x% away": Phoenix's mark price for Phoenix positions; for Jupiter, Pyth when a key is set, otherwise Phoenix's public oracle price.
- **Server route:** keeps RPC and Pyth keys off the browser and returns money as strings (JSON has no bigint).

**5. Important files.**
| File | Purpose |
|---|---|
| `packages/perps-adapter/src/phoenix.ts` · `jupiter.ts` · `types.ts` | Venue readers and the shared `PerpPosition` type |
| `packages/perps-adapter/src/*.test.ts` | 14 tests (public SOL market config as a fixture) |
| `apps/web/app/api/positions/route.ts` | Server route (+ tests) |
| `apps/web/components/positions/` | S-03 screen and C-03 card (+ tests) |
| `apps/web/lib/positions.ts` | JSON conversion and sorting |

**6. Frontend ↔ backend.** The browser calls `GET /api/positions?wallet=…`; the server calls Phoenix's API, Solana mainnet RPC and price sources.

**7. Services.** Phoenix public API; Solana mainnet RPC (`POSITIONS_RPC_URL`, else the public RPC); Pyth Hermes (`PYTH_API_KEY`, optional); Phoenix oracle price as the fallback.

**8. Inputs and outputs.** Input: a wallet address. Output: normalised positions (venue, asset, side, size, entry, mark, margin, leverage, liquidation price and whether it's from the venue or an estimate, coverable).

**9. Terms.**
- **Isolated vs cross margin:** collateral for one position vs collateral shared by all positions.
- **PDA:** an address derived from seeds.
- **Mark price:** the venue's price for valuing positions.
- **Oracle:** an external price feed.

**10. Limitations.**
- AC-01's exact Phoenix match is not yet verified on a real position.
- Jupiter liquidation prices are estimates (Q-6, Q-7).
- Pyth Hermes now needs an API key (R-14, Q-16).
- "Cover this" is disabled until Feature 9.
- "Cover manually" links arrive with Feature 16.
- Covered status arrives with Feature 11.

**11. Before demoing to judges.** Use a wallet with an isolated Phoenix position and show the liquidation price matching phoenix.trade. That's the strongest Phoenix-partner moment.

## Guide: Feature 7 · Database + worker skeleton

**Approved:** Dec 2, 2026

**1. What was built.** `packages/db` (the Postgres tables from TDD §11.3 as SQL migrations, plus a Drizzle mirror) and `apps/worker`, a small Fastify server with `/health` and `/config`. It's deployed on Render, with the database on Neon.

**2. Why it's needed.** The keeper (Feature 8), indexer (11), resolver (12), stats (14) and kill switch (15) all run in the worker and store their data in these tables.

**3. What happens when someone uses it.** Opening https://cushn-worker.onrender.com/health shows whether the database and Solana RPC answer. `/config` shows whether buying is paused, the size caps and the cover lengths. Users never see the worker directly; later, the web app calls `/config`.

**4. How it works behind the scenes.**
- On start, the worker reads its env (`DATABASE_URL` is required) and opens a connection pool.
- It runs any SQL files in `packages/db/migrations` that aren't yet listed in the `_migrations` table. Each file runs in its own transaction on one dedicated connection, so a failed file leaves nothing half-done. Already-run files are skipped, which is why the second start logs `"migrationsApplied":[]`.
- `/health` checks the database (`select 1`) and the RPC (`getSlot`), each with a 3 s timeout, and returns 503 if either is down.
- `/config` reads the single row of the `config` table.
- Only origins listed in `ALLOWED_ORIGINS` may call the worker from a browser (CORS).

**5. Important files.**
| File | Purpose |
|---|---|
| `packages/db/migrations/0001_init.sql` | Tables, stats view, default config row |
| `packages/db/src/migrate.ts` · `schema.ts` · `client.ts` | Migration runner, Drizzle mirror, pool |
| `apps/worker/src/index.ts` | Start-up: env, migrations, server |
| `apps/worker/src/server.ts` | `/health`, `/config`, CORS |
| `apps/worker/src/env.ts` | Reads and checks env vars |
| `*.test.ts` | 7 db tests + 8 worker tests, run on PGlite (Postgres in memory) |

**6. Frontend ↔ backend.** None yet. From Feature 9 the web app calls the worker at `NEXT_PUBLIC_WORKER_URL`.

**7. Services.** Neon Postgres (created through Vercel, free); Render free Web Service (Virginia); UptimeRobot free monitor every 5 min so Render doesn't put the worker to sleep (R-11); Solana devnet RPC.

**8. Inputs and outputs.** Input: env vars (`DATABASE_URL`, `MARKETS_CLUSTER`, `ALLOWED_ORIGINS`, optional `RPC_URL`). Output: JSON from `/health` and `/config`; tables in Neon.

**9. Terms.**
- **Migration:** a numbered SQL file that changes the database once.
- **Connection pool:** a set of reusable database connections.
- **Unpooled URL:** a direct database connection. The worker uses it because migrations need one connection from start to end.
- **CORS:** the browser rule for which websites may call an API.
- **Cold start:** a free Render service waking after sleep (about a minute).

**10. Limitations.**
- Render's free plan can still sleep or restart; the resolver must backfill from price history on wake (R-6, Feature 12).
- The pg library prints an SSL-mode warning with `sslmode=require`; it's harmless (`sslmode=verify-full` behaves the same and hides it).
- `lastPythTs` is `null` until the resolver exists.
- The Render service deploys from `claude/relaxed-ride-hmo9gk`; switch it to `main` after the merge.

**11. Before demoing to judges.** Open `/health` live to show the backend, database and RPC are up. Do it once a few minutes before the demo so a cold start doesn't happen on camera.

## Guide: Feature 8 · Keeper

**Approved:** Dec 2, 2026

**1. What was built.** The keeper inside the worker: signed `POST /markets/request` gets or creates a pm-AMM market on the strike grid and expiry schedule (D-1), seeds it and records it. Also `GET /markets`, `GET /auth/nonce`, keeper status on `/health`, a 60 s balance check, and a temporary `/dev/keeper` page.

**2. Why it's needed.** Traders can only buy cover in a market that exists. D-1 says markets are created on first demand and shared, so cost follows real use.

**3. What happens when a user interacts.** (Today via `/dev/keeper`; from Feature 9 via the builder's "Open market" button.) The page gets a one-time code, the wallet signs "Cushn request: <code>" (free), and the worker checks it. If the market exists, it's returned at once; if not, the keeper creates and seeds it (5–15 s) and returns it.

**4. How it works behind the scenes.**
- **Checks (V-12):** strike on the grid, ≥ 0.5% from the current price (Phoenix oracle; Pyth later, Q-16), end time is the next scheduled expiry for some length (60 s grace), buying not paused.
- **No duplicates:** the market id is a hash of (asset, direction, strike, end), so the on-chain address is known in advance and Solana refuses to create it twice. Same-key requests share one creation; all creations run one at a time; the DB has a unique key. After a crash, an existing on-chain market is adopted, not recreated.
- **Exact end time:** built from the SDK's instruction builders (its shortcut uses the local clock).
- **Starting price (option A):** chance of a touch, `2·N(−|ln(K/S)|/(σ√T))`, σ from `config` (SOL 80%, ETH 60%, BTC 50%), clamped 1%–99%.
- **Limits:** daily cap (devnet 5), mainnet 7d/30d cap, refuses when SOL < 0.05 or USDC < one seed, 3 retries (each checks first whether an earlier try landed), "creating" reply if it takes > 25 s.
- **Mainnet lock:** needs `ALLOW_MAINNET_KEEPER=yes`.

**5. Important files.**
| File | Purpose |
|---|---|
| `apps/worker/src/keeper.ts` | Get-or-create logic, limits, cluster defaults |
| `apps/worker/src/chain.ts` | Real Solana/pm-AMM adapter, keypair loading |
| `apps/worker/src/auth.ts` | Nonces, signature check, rate limiter |
| `apps/worker/src/server.ts` | New routes |
| `packages/core/src/pricing.ts` | Touch-probability starting price |
| `packages/pm-amm-client/src/client.ts` | `createScheduledMarket`, `marketIdForKey` |
| `packages/db/migrations/0002_keeper.sql` | Volatility settings + `defaults_for` |
| `apps/web/app/dev/keeper/` | 🧪 Temporary test page (delete before submission) |

**6. Frontend ↔ backend.** Browser → `GET /auth/nonce` → wallet signs → `POST /markets/request` → keeper → Solana. `GET /markets` lists live markets.

**7. Services.** Solana devnet (pm-AMM program), Phoenix public price API, Neon.

**8. Inputs and outputs.** Input: `{asset, direction, strike, expiry, wallet, nonce, signature}`. Output: `{status: "ready", pubkey, created, market}` or an error code (E-09 / E-12 mapping in TDD §12).

**9. Terms.**
- **Nonce:** a one-time code.
- **ed25519 signature:** the wallet's proof that it signed the text.
- **PDA:** an address derived from seeds.
- **Seed liquidity:** the USDC Cushn adds so traders can buy.
- **Touch probability:** the chance price reaches the strike before the end.

**10. Limitations.**
- The volatility values are a proposal, not measured.
- Nonces and rate limits live in memory (one worker).
- Low-balance alerts only go to the log and `/health` until Feature 20.
- Mainnet seed and cap are still open (Q-3, Feature 19).
- Render has no `AUTHORITY_KEYPAIR` yet, so the hosted worker can't create markets until it's added.
- Markets stay unresolved after their end until Feature 12.

**11. Before demoing to judges.** Show a market being opened live (5–15 s), then open it on Solana Explorer. Point out the exact scheduled end time and that a second request returns the same market.

## Guide: Feature 9 · Cover builder

**Approved:** Dec 2, 2026 (live quote on Benjamin's PC to be seen in Feature 10 after a test-USDC top-up)

**1. What was built.** The S-04 cover builder at `/cover/new`, opened from "Cover this" on a position card. Two web server routes, `/api/prices` and `/api/quote`, and `newMarkets` on the worker's `/config`.

**2. Why it's needed.** This is where a trader turns a position into a priced cover: strike, length, size and the exact cost.

**3. What happens when a user interacts.** The builder opens prefilled: suggested strike (BR-03), 1 hour, 100% of margin. The trader changes the length (end time updates), the strike (one grid step) or the coverage. If the market exists, a live quote shows and refreshes every 5 s (out of date after 15 s → "Get a new price"). If not, "Open market" signs a free message, the keeper opens it in about 15 s, and then the quote appears. Review is disabled until Feature 10.

**4. How it works behind the scenes.**
- Position values travel in the URL (`asset, side, liq, margin, lev, venue`), so manual cover (Feature 16) can reuse the same page.
- Live price: `/api/prices` (Pyth if keyed, else Phoenix oracle).
- Market status: the worker's `GET /markets` matched on (strike, scheduled end); chips are dashed for new markets and disabled when today's cap is used (`/config.newMarkets`).
- Quote: `/api/quote` reads the pm-AMM pool on the server (TDD change Dec 2) and finds the smallest USDC input that buys N YES; the fee is shown separately.
- Size: `core.coverSize` with caps from `/config` (E-13 note). Gap: `core.basisGap` (BR-15 warning + extra tap).

**5. Important files.**
| File | Purpose |
|---|---|
| `apps/web/components/cover/CoverBuilder.tsx` | The screen and its states |
| `apps/web/components/cover/StrikeStepper.tsx` | C-08 |
| `apps/web/app/api/quote/route.ts` · `app/api/prices/route.ts` | Server routes |
| `apps/web/lib/worker.ts` · `lib/cover.ts` | Worker calls (incl. signed market request) and cover-link helpers |
| `apps/web/components/cover/cover.test.tsx` | AC-03, AC-04, AC-14 tests |

**6. Frontend ↔ backend.** Browser → `/api/prices`, `/api/quote` (same Next.js app) and the worker's `/config`, `/markets`, `/auth/nonce`, `/markets/request`.

**7. Services.** Phoenix (price), Solana devnet RPC (pool reads), the Cushn worker.

**8. Inputs and outputs.** Input: the position plus the trader's choices. Output: cost incl. fee, payout, payout time, gap, or a new market opened.

**9. Terms.**
- **Quote:** the current price for N YES tokens.
- **Slippage:** how far the price may move before a buy fails (1%, BR-13).
- **Basis gap:** strike vs liquidation-price distance.

**10. Limitations.**
- Review/buy is Feature 10.
- The phone check needs Render `AUTHORITY_KEYPAIR` and Vercel `NEXT_PUBLIC_WORKER_URL` (to do in Feature 10).
- Jupiter positions time out on the public RPC until the OrbitFlare key is set.
- Touched markets are hidden from Feature 12 on.

**11. Before demoing to judges.** Start from a real position and tap Cover. Show the meter, switch lengths (watch the end time), and point at "You pay $X → Paid if hit $Y" refreshing live.

## Guide: Feature 10 · Buy flow

**Approved:** Dec 2, 2026

**1. What was built.** "Review cover" → S-05 review sheet (first-time disclosure) → wallet signature → S-06 transaction screen. Also a server route `/api/buy-tx` that prepares an **unsigned** buy, and the `/how-it-works` page (S-13).

**2. Why it's needed.** This is the moment a trader actually gets cover. Cushn never holds the money: the trader's wallet pays the pm-AMM pool directly.

**3. What happens when a user interacts.** Review shows "SOL touches $X before T", the cost, payout and network fee. The first time, the trader must tick the disclosure ("Read the risks" opens the FAQ in the sheet). Confirm → the wallet asks to sign → "Confirming on Solana…" → "You're covered. $100 if SOL hits $X before T." with an Explorer link. Refreshing during confirming resumes. Errors: wallet reject (E-01), short USDC (E-02, shows need vs have), short SOL (E-04), price moved > 1% (E-05, confirm again), market closed (E-06), failed tx (E-07).

**4. How it works behind the scenes.**
- `/api/buy-tx` re-quotes, checks the kill switch (fails closed), market still open (≥ 60 s), balances, and builds the swap plus any missing token accounts (trader's YES/NO; DAO/creator fee accounts) with the trader as fee payer.
- The browser asks the wallet to **sign only**, then sends to the markets cluster itself (a wallet's own send would use its selected network).
- **Bug 1 fix:** quotes price the input for now + 60 s and the on-chain minimum is the full token count, so a buy pays exactly what it promised or fails.
- The disclosure is remembered per wallet in localStorage; the pending signature lives in sessionStorage.

**5. Important files.**
| File | Purpose |
|---|---|
| `apps/web/app/api/buy-tx/route.ts` | Checks + unsigned transaction |
| `apps/web/lib/buy.ts` | prepare / sign+send / status / storage helpers |
| `apps/web/components/cover/ReviewSheet.tsx` · `TxStatus.tsx` · `RisksList.tsx` | S-05, S-06, risks |
| `apps/web/app/how-it-works/page.tsx` | S-13 |
| `packages/pm-amm-client/src/client.ts` | `buildBuyYesTx`, `quoteBuyYesFromAccount` (60 s grace) |
| `apps/web/components/cover/buy.test.tsx` | AC-18, balance block, double tap, tx states |

**6. Frontend ↔ backend.** Browser → `/api/buy-tx` (dry run on open, real on confirm) → wallet signs → browser → Solana devnet RPC → polls the signature every 2 s (max 60 s).

**7. Services.** Solana devnet RPC, pm-AMM program, the worker's `/config` (kill switch).

**8. Inputs and outputs.** Input: market, token count, wallet. Output: a confirmed buy transaction; the trader holds N YES tokens.

**9. Terms.**
- **Unsigned transaction:** prepared by the server, made valid only by the wallet's signature.
- **Fee payer:** whoever pays the network fee (the trader).
- **Token account (ATA):** where a wallet holds a token; created once, with a small refundable rent.

**10. Limitations.**
- "View cover" on success arrives with My covers (Feature 11).
- The per-wallet-per-market cap (BR-07, 1,000) needs the indexer (Feature 11).
- Prices come from Phoenix; some networks (Benjamin's hotspot) can't reach it locally, while the deployed app is unaffected.
- The phone test needs Render `AUTHORITY_KEYPAIR` and Vercel `NEXT_PUBLIC_WORKER_URL`.

**11. Before demoing to judges.** Buy live: show the disclosure, sign in the wallet, then open the Explorer link. It shows the trader's USDC going into the pool and Cushn earning its 1% creator fee.

## Guide: Feature 11 · Indexer + My covers

**Approved:** Dec 2, 2026

**1. What was built.** The worker's indexer, `GET /covers?wallet=`, the My covers screen (S-07, `/covers`), the cover detail screen (S-08, `/covers/[market]`) and "View cover" after a buy.

**2. Why it's needed.** Traders need to see what they're covered for and, from Feature 13, redeem it. Stats (Feature 14) count from the same table.

**3. What happens when a user interacts.** Covers lists the wallet's covers in Ready to redeem · Touched · Active · Past (collapsed). A cover card opens the detail: meter, countdown, end time (local + UTC), "Your cover N = $N if hit", cost and fee, each buy with an Explorer link, and how it resolves. A new buy appears within about 10 s.

**4. How it works behind the scenes.**
- Every 5 s the indexer takes each active Cushn market (unresolved, or ended < 2 days ago) and asks Solana for signatures newer than `markets.last_indexed_sig`.
- It reads those transactions and finds buys from token-balance changes: buyer = YES up and USDC down; tokens = YES gained; cost = USDC paid; fee = cost − what the pool received.
- It inserts into `covers` (`buy_tx` unique), then moves the cursor. Cushn's wallets are marked internal (D-6).
- A full re-index runs every 24 h and on demand (`pnpm --filter worker reindex`).
- **Bug 2:** batched RPC answers can come back out of order, so each transaction's own signature is used.
- `/covers` sums per market and maps status: live · resolving (ended, not settled) · touched · ready · redeemed · expired.

**5. Important files.**
| File | Purpose |
|---|---|
| `apps/worker/src/indexer.ts` | Indexer + `buyFromBalances` |
| `apps/worker/src/chain.ts` | `solanaIndexerChain` (RPC reads) |
| `apps/worker/src/reindex.ts` | Manual / nightly full re-index |
| `apps/worker/src/server.ts` | `GET /covers`, `coverStatus` |
| `packages/db/migrations/0003_indexer.sql` | `last_indexed_sig` cursor |
| `apps/web/components/covers/` | S-07, S-08, cards, data hook (+ tests) |
| `apps/web/lib/nav.ts` | Which tab is highlighted |

**6. Frontend ↔ backend.** The browser polls the worker's `GET /covers?wallet=` every 5 s; the worker reads Solana.

**7. Services.** Solana devnet RPC (public), Neon.

**8. Inputs and outputs.** Input: chain transactions on Cushn markets. Output: `covers` rows; the covers API and screens.

**9. Terms.**
- **Indexer:** copies on-chain events into a database for fast reads.
- **Cursor:** where the last read stopped.
- **Re-index:** read everything again from the start; safe because duplicates are skipped.

**10. Limitations.**
- Only YES buys are recorded (sells/redeems arrive with Feature 13).
- "Resolving" stays until the resolver exists (Feature 12).
- Polling, not streaming (fine at hackathon scale).
- The "just bought" instant card (S-07) isn't built; the 5 s poll covers it.
- The per-wallet-per-market cap (BR-07) can now be enforced: still to wire into the buy route.

**11. Before demoing to judges.** Buy, tap "View cover", and show the cover appearing with its Explorer link. Then open Covers to show the grouping.

## Guide: Feature 12 · Resolver + proof page

**Approved:** Dec 2, 2026

**1. What was built.** The worker's resolver (touch detection + on-chain settlement), `GET /proof/:pubkey`, the public proof page `/proof/[market]` (S-09), "View proof" on covers, and the E-15 late-results banner.

**2. Why it's needed.** Covers only pay if markets are settled correctly and provably. Cushn is the resolver (pm-AMM rule), so every result needs public evidence.

**3. What happens when a user interacts.** Nothing to click: when price crosses a strike during a market's life, the market turns Touched and the price is saved. After the end it settles YES/NO on-chain and covers move to Ready or Expired. Anyone can open the proof page: rule, result, touch price ± confidence, time, Pyth account link, resolve tx.

**4. How it works behind the scenes.**
- **Prices (Q-16 decision B):** every 2 s the worker reads Pyth's PriceUpdateV2 accounts on Solana mainnet. There are 8 shard accounts per feed; it uses the freshest fully verified one (Dec 2: SOL shard 0, ETH/BTC shard 7). If a paid Hermes key is set, it streams Hermes instead.
- **Touch (BR-10):** price through the strike, confidence ≤ 0.5%, age ≤ 90 s (on-chain) / 10 s (Hermes), published during the market's life. The first one is stored in `touch_proofs` with the raw account bytes.
- **Settle (BR-11):** every 10 s for ended markets. YES if touched. NO only if the whole life was seen live (or backfilled from Hermes history when keyed). On mainnet a gap blocks NO (E-16); on devnet it resolves with a logged warning.
- **Idempotent:** reads the chain first; already settled → just record it (bug 3 fix: winningSide 1 = YES, 2 = NO).

**5. Important files.**
| File | Purpose |
|---|---|
| `apps/worker/src/resolver.ts` | Touch rule, coverage/backfill, settlement |
| `apps/worker/src/prices-pyth.ts` | Pyth on-chain feed (shards, decoding) + optional Hermes |
| `apps/worker/src/chain.ts` | `pmAmmResolverChain` (read/resolve as authority) |
| `apps/worker/src/server.ts` | `GET /proof/:pubkey`, `/config.resolvingLate` |
| `apps/web/components/proof/ProofView.tsx` · `app/proof/[market]/page.tsx` | S-09 |
| `apps/worker/src/fixtures/pyth-sol-price-update-v2.b64` | Real Pyth account for tests |

**6. Frontend ↔ backend.** The proof page and covers call the worker's `/proof` and `/covers`. The worker reads Solana mainnet (prices) and writes to devnet (resolve).

**7. Services.** Pyth (on-chain, mainnet), Solana devnet (pm-AMM), Neon.

**8. Inputs and outputs.** Input: price updates and the market list. Output: touched/resolved markets, proofs, resolve transactions.

**9. Terms.**
- **Touch:** price reached the strike.
- **Confidence interval:** Pyth's uncertainty band.
- **Shard:** one of several copies of a feed's account.
- **Backfill:** checking past prices for a time the worker didn't see.
- **Idempotent:** safe to run twice.

**10. Limitations.**
- Wicks shorter than the on-chain update gap (seconds to ~1 min) can be missed (R-14).
- No on-chain price history, so a mainnet gap blocks automatic NO; UptimeRobot keeps the worker awake.
- Render still needs `AUTHORITY_KEYPAIR` to resolve there.
- Both the local worker and Render may run the resolver against the same DB: safe (idempotent), but use one in production.

**11. Before demoing to judges.** Open a resolved market's proof page in a private window: point at the Pyth account link (mainnet) and the resolve transaction (devnet), both verifiable without trusting Cushn.

---
## Guide: Feature 13 · Redeem

**Approved:** Dec 3, 2026

**1. What was built.** A "Redeem $X" button on winning covers (S-08 and the Covers list), the `/api/redeem-tx` route that builds the claim transaction, the indexer step that marks covers Redeemed, and a devnet-only test tool, `dev-touch`.

**2. Why it's needed.** A cover is only worth something if the winner can actually collect. Redeem turns winning YES tokens into USDC in the trader's own wallet (BR-02: Cushn never holds trader funds).

**3. What happens when a user interacts.** After a touched market settles YES, the cover shows **Ready**. The trader taps **Redeem $X**, signs once, and sees "$X USDC is in your wallet." with "View proof". The cover moves to **Past → Redeemed**. Lost covers have no button.

**4. How it works behind the scenes.**
- The web route reads the market on-chain, checks it resolved YES and the wallet holds YES tokens, then builds pm-AMM's ClaimWinnings transaction for the wallet to sign (errors: `NOT_RESOLVED`, `NOT_A_WIN`, `NOTHING_TO_REDEEM`).
- The app sends the signed transaction to devnet and waits for confirmation (same status screen as buying).
- The indexer sees the claim (USDC up, YES burned) and marks all that wallet's covers in that market `redeemed`, saving the claim tx.
- The kill switch never blocks redeem.
- `pnpm --filter worker dev-touch <market>` marks a live **devnet** market touched with a proof labelled "Manual devnet test", so a win can be tested without waiting for a real price move. It refuses to run on mainnet.

**5. Important files.**
| File | Purpose |
|---|---|
| `apps/web/app/api/redeem-tx/route.ts` | Builds the claim transaction |
| `apps/web/components/covers/RedeemButton.tsx` | Button + status screen |
| `packages/pm-amm-client/src/client.ts` | `buildRedeemTx` |
| `apps/worker/src/indexer.ts` | `redeemFromBalances`, marks covers redeemed |
| `apps/worker/src/dev-touch.ts` | Devnet-only test tool |

**6. Frontend ↔ backend.** Browser → `/api/redeem-tx` (Next.js server) → wallet signs → devnet. The worker's indexer then updates `/covers`.

**7. Services.** Solana devnet (pm-AMM), Neon.

**8. Inputs and outputs.** Input: market + wallet. Output: a signed claim transaction; USDC in the wallet; cover status Redeemed.

**9. Terms.**
- **Redeem / claim:** swap winning YES tokens for USDC, 1 token = $1.
- **Indexer:** worker job that reads the chain and updates the database.

**10. Limitations.**
- Redeem only works after the market settles (up to ~10 s after its end, longer if the worker is down).
- `dev-touch` proofs are not real price touches; they only exist on devnet and are labelled.

**11. Before demoing to judges.** Buy a 5 min cover, run `dev-touch`, and redeem on camera. Then open the proof page: it says "Manual devnet test", so be upfront that the touch was simulated and the payout is real on-chain.

---
## Guide: Feature 14 · Stats page + live stats on landing

**Approved:** Dec 3, 2026

**1. What was built.** A public `/stats` page (S-10) and live stat tiles + "Latest results" on the landing page (S-01), from the worker's `GET /stats`.

**2. Why it's needed.** Judges and users can see real usage without a wallet (DP-7). It replaces the placeholder zeros from Feature 1.

**3. What happens when a user interacts.** Anyone opens `/stats` (no wallet): traders, covers, volume, fees, paid out, and recent results that link to their proof pages. The landing page shows the same numbers.

**4. How it works behind the scenes.**
- The database view `stats` (migration `0004_stats_payouts.sql`) totals real covers only: wallets flagged internal (Cushn's keeper/authority) are excluded (D-6).
- "Paid out" = real traders' tokens in markets that resolved YES (1 token = $1).
- `/stats` adds the 5 latest resolved markets and is cached for a few seconds.

**5. Important files.**
| File | Purpose |
|---|---|
| `packages/db/migrations/0004_stats_payouts.sql` | Stats view |
| `apps/worker/src/server.ts` | `GET /stats` |
| `apps/web/components/stats/StatsScreen.tsx` · `app/(app)/stats/page.tsx` | S-10 |
| `apps/web/components/landing/StatTiles.tsx` · `RecentResults.tsx` | Landing numbers |

**6. Frontend ↔ backend.** Browser → worker `/stats` → Neon.

**7. Services.** Neon, worker (Render / local).

**8. Inputs and outputs.** Input: covers and markets in the database. Output: totals and recent results.

**9. Terms.**
- **Volume:** USDC traders paid for cover.
- **Paid out:** USDC owed to winners (whether or not they've redeemed yet).

**10. Limitations.**
- Numbers are as fresh as the indexer (about 5 s behind the chain).
- Devnet numbers are test money; mainnet stats start from zero at launch.

**11. Before demoing to judges.** Open `/stats` in a private window to show it needs no wallet, then click a recent result into its proof.

---
## Guide: Feature 15 · Kill switch

**Approved:** Dec 3, 2026

**1. What was built.** A command-line admin tool to pause and resume new cover, a global banner (E-14), and server-side checks that refuse new markets and buys while paused.

**2. Why it's needed.** If something goes wrong (bad price feed, bug, low pool), Benjamin can stop new risk at once without touching existing covers (BR-16).

**3. What happens when a user interacts.** While paused, every app page shows "New cover is paused…", builder buttons are disabled, and buys are refused. Existing covers, proofs and **redeem keep working**.

**4. How it works behind the scenes.**
- `pnpm --filter worker admin pause | resume | status` flips `config.buying_paused` in the database. There is no web admin page, so nobody can reach it from the public app (D-7).
- The worker refuses `/markets/request`; `/api/buy-tx` checks the flag and **fails closed** (refuses if it can't read it). Quotes still show, so traders can see prices while paused.
- The app reads `/config` about every 30 s to show or hide the banner.

**5. Important files.**
| File | Purpose |
|---|---|
| `apps/worker/src/admin.ts` | `pause` / `resume` / `status` |
| `apps/worker/src/server.ts` · `keeper.ts` | Refuse new markets while paused |
| `apps/web/app/api/buy-tx/route.ts` | Refuse buys (fail closed) |
| `apps/web/components/wallet/AppShell.tsx` | E-14 banner |

**6. Frontend ↔ backend.** Admin CLI → Neon. Browser reads the flag via the worker's `/config`; the buy route reads it on the server.

**7. Services.** Neon.

**8. Inputs and outputs.** Input: the admin command. Output: `buying_paused` true/false; banner; refused buys.

**9. Terms.**
- **Kill switch:** an off switch for new purchases.
- **Fail closed:** when in doubt, refuse.

**10. Limitations.**
- The banner can take up to ~30 s to appear.
- Running the CLI needs the database URL in `apps/worker/.env`, so it only works from Benjamin's PC (or wherever that secret lives).
- Not hand-tested by Benjamin yet; covered by automated tests. Re-check in Feature 21.

**11. Before demoing to judges.** Optional: show `admin status` in a terminal to prove there's an off switch, and mention redeem is never blocked.

---
## Guide: Feature 16 · Manual cover

**Approved:** Dec 3, 2026

**1. What was built.** The S-11 page `/cover/manual` and a "No position here? Cover manually" link on Positions.

**2. Why it's needed.** Cushn can only detect Phoenix and Jupiter positions. Traders on other venues, or with a different wallet, still need a way to buy cover (F-15). It's also the simplest way for judges to reach the builder.

**3. What happens when a user interacts.** Pick SOL/ETH/BTC (the current price appears), pick Long or Short, type the liquidation price and margin, tap **Continue to cover**. The builder opens with those values. Mistakes show a red message under the field; on submit, focus jumps to the first wrong field.

**4. How it works behind the scenes.**
- `lib/manual.ts` checks V-10/V-11: liquidation price > 0, below the price for a long / above for a short, within 50% of it; margin $1–$10,000.
- Spaces and thousands commas are accepted; letters, signs and more than 6 decimals are not.
- Errors show after leaving a field or on submit. Values are kept in session storage, so going back from the builder keeps them (A-33).
- The builder link uses `venue=manual` and no leverage (the builder doesn't need it).

**5. Important files.**
| File | Purpose |
|---|---|
| `apps/web/lib/manual.ts` | Validation (V-10, V-11) |
| `apps/web/components/cover/ManualCover.tsx` · `app/(app)/cover/manual/page.tsx` | S-11 |
| `apps/web/components/positions/PositionsScreen.tsx` | "Cover manually" link |

**6. Frontend ↔ backend.** Only `/api/prices` (current price for the side/range check); everything else happens in the browser, then the normal builder flow.

**7. Services.** Phoenix price feed (via `/api/prices`).

**8. Inputs and outputs.** Input: asset, side, liquidation price, margin. Output: a builder link with those values.

**9. Terms.**
- **Liquidation price:** the price where the exchange closes the position.
- **Margin:** the money at risk in the position (what the cover pays back).

**10. Limitations.**
- Cushn can't verify a manual position exists; the trader is responsible for the numbers.
- Needs the live price; if prices are down, it asks to try again.

**11. Before demoing to judges.** Use this path in the demo video: Positions → Cover manually → SOL long → builder. It works with any wallet.

---
## Guide: Feature 18 · PWA + mobile polish pass

**Approved:** Dec 3, 2026

**1. What was built.**
- Cushn is an installable app (manifest, icons, a small service worker). It opens on Positions in its own window.
- An offline banner on every app page, and money buttons (Open market, Review, Redeem) disabled while offline or when Cushn's API can't be reached.
- An "Open in Solflare" button on the landing page for phone browsers that aren't already inside a wallet.
- *(Dec 3 follow-up)* "Open in Phantom" and "Open in Solflare" buttons in the Connect sheet when a phone browser has no wallet.
- A phone-size pass: no sideways scrolling, every tap target at least 44 px, portrait and landscape.
- A faster landing page: the Solana wallet libraries load only when needed.

**2. Why it's needed.** Most perps traders check positions on their phone. They should be able to add Cushn to the home screen, see clearly when they're offline, and never send a transaction that can't reach the network (E-10, C-12).

**3. What happens when a user interacts.**
- Chrome (or Safari "Add to Home Screen") offers to install Cushn.
- Go offline on an app page: within a few seconds a banner says "You're offline. Showing the last data we had." and money buttons say "You're offline. Reconnect to continue." Reconnect and both clear.
- On a phone browser, the landing page shows "Open in Solflare", which opens the same page inside Solflare's browser.
- On a phone browser with no wallet (Safari or Chrome on iPhone), tapping Connect shows "On a phone, open Cushn inside your wallet app:" with **Open in Phantom** and **Open in Solflare**. Each reopens the current page in that wallet's browser, where Connect works in one tap.

**4. How it works behind the scenes.**
- `app/manifest.ts` describes the app (name, colours, icons, start page `/positions`). The service worker caches only static files (scripts, icons), never prices, quotes or wallet data.
- `useOffline()` is true when the browser reports offline **or** the worker's `/config` request keeps failing (a Wi-Fi that's connected but reaches nothing). It shares the existing `/config` query, so it adds no requests.
- The wallet layer (`WalletLayer`) wraps the app routes. The landing page uses `LandingWallet`: first-time visitors get a light "Connect" button, and the wallet libraries load when they tap it (or straight away if a wallet is remembered). This took the landing page from 993 KB to 520 KB of scripts and Lighthouse Performance from 83 to 90 (bug 8).

**5. Important files.**
| File | Purpose |
|---|---|
| `apps/web/app/manifest.ts` · `public/sw.js` · `components/ServiceWorker.tsx` · `public/icons/` | Installable app |
| `apps/web/lib/useOffline.ts` | Offline detection |
| `apps/web/components/wallet/AppShell.tsx` | Offline banner |
| `apps/web/components/wallet/WalletLayer.tsx` · `LandingWallet.tsx` · `walletContext.ts` | Wallet layer, loaded on demand on the landing page |
| `apps/web/lib/solflare.ts` · `components/wallet/OpenInSolflare.tsx` | "Open in Solflare" (landing) and both wallets' browse links |
| `apps/web/components/wallet/ConnectSheet.tsx` | "Open in Phantom" / "Open in Solflare" in the Connect sheet |

**6. Frontend ↔ backend.** No new endpoints. The offline check reuses the worker's `/config`.

**7. Services.** Solflare's browse deeplink (`solflare.com/ul/v1/browse/…`) and Phantom's (`phantom.com/ul/browse/…`).

**8. Inputs and outputs.** Input: the browser's online state and whether `/config` answers. Output: banner and disabled buttons; an install prompt; a Solflare link.

**9. Terms.**
- **PWA:** a website that can be installed like an app.
- **Service worker:** a small script the browser runs in the background; here it only caches static files.
- **Lighthouse:** Chrome's built-in page check. "Total Blocking Time" is how long the page keeps the phone's processor busy.

**10. Limitations.**
- Offline, only pages already opened can be shown. In dev mode, opening a new page while offline shows Chrome's "No internet" page.
- Lighthouse on a laptop varies by ±10 depending on what else is running. Measure in Incognito with a production build (`pnpm --filter web build`, then `start`), or with PageSpeed Insights on the live site.
- Not yet checked (needs the live site, Feature 21): Lighthouse on the cover builder, installing on a phone, main journey under 30 s on a phone. Phantom and Solflare in-app browsers: ✅ Dec 3 (real devnet buys in both).
- iPhone Safari and Chrome can't connect a wallet directly (Apple doesn't allow it, and the Mobile Wallet Adapter is Android-only), so the Connect sheet sends iPhone users into a wallet's own browser instead.

**11. Before demoing to judges.** Show the install icon and the offline banner (DevTools → Network → Offline) only if time allows. Before submission, re-run PageSpeed Insights on the live landing page and builder.

---
## Guide: Feature 19 (part 1) · Mainnet tools: limits, preflight, evidence

**Approved:** Dec 3, 2026 (part 1 of Feature 19; the mainnet launch itself is still to come)

**1. What was built.** Three command-line tools for the worker: `admin limits` (show or change the seed, markets per day and cover caps), `preflight` (a read-only readiness check) and `evidence` (an export of every market and cover with Solana Explorer links).

**2. Why it's needed.** Mainnet needs smaller, decided numbers than devnet, a way to know the worker is really ready before real money is involved, and on-chain evidence for the judges (traction is the biggest bounty weight).

**3. What happens when a user interacts.** Nothing changes for traders. Limits changed with `admin limits` reach the keeper and the buy route within ~30 s.

**4. How it works behind the scenes.**
- `admin limits seed=100 cap-short=25` updates only the named fields in the `config` table. Seed must be a positive amount with at most 6 decimals; the others must be positive whole numbers. Unknown names are refused.
- `preflight` checks, in order: cluster, markets RPC, transaction history (bug 9), Pyth RPC, database, that the database belongs to this cluster, limits, kill switch, keeper switched on, keeper SOL ≥ 0.05, keeper USDC ≥ one seed. Each line is OK, WARN or FAIL; any FAIL ends with **NOT READY** and a non-zero exit (pnpm then prints a red `ERR_PNPM…` line; that is expected). It sends no transactions.
- `evidence` writes `evidence/<cluster>-<date>/`: `summary.md`, `markets.csv`, `covers.csv`, `stats.json`. Totals exclude Cushn's own wallets (D-6). Markets touched with `dev-touch` are labelled "manual devnet test".

**5. Important files.**
| File | Purpose |
|---|---|
| `apps/worker/src/admin.ts` | `limits` (plus `pause` / `resume` / `status`) |
| `apps/worker/src/preflight.ts` | Readiness check |
| `apps/worker/src/evidence.ts` | Evidence export |
| `apps/worker/src/feature19.test.ts` | 9 tests for the three tools |

**6. Frontend ↔ backend.** None: CLI → Neon (and RPCs for preflight).

**7. Services.** Neon, Helius (markets RPC), OrbitFlare (Pyth RPC).

**8. Inputs and outputs.** Input: the command (and `name=value` pairs for limits). Output: printed limits; OK/WARN/FAIL lines; four evidence files.

**9. Terms.**
- **Preflight:** a checklist run before take-off.
- **Evidence:** signatures anyone can check on Solana Explorer.

**10. Limitations.**
- All three need `DATABASE_URL` in `apps/worker/.env`, so they run from Benjamin's PC.
- Preflight on Benjamin's PC (Dec 3) found a real problem: keeper USDC $498.54 against a $500 seed → no new devnet markets until it's topped up or the reclaim (Feature 19 part 2) returns old seeds.
- The `pg` library prints an SSL warning with `sslmode=require`; harmless (`sslmode=verify-full` silences it).

**11. Before demoing to judges.** Run `preflight` before going live on mainnet and before the demo; run `evidence` before submission and link `summary.md` from the README.

---
## Guide: Feature 19 (part 2) · Reclaim the seed after resolution

**Approved:** Dec 3, 2026

**1. What was built.** After a market resolves, the worker automatically claims back what's left of Cushn's seed and turns it into USDC in the keeper wallet.

**2. Why it's needed.** The seed is the money that pays winners. Whatever is left after resolution belongs to Cushn, but it stayed locked inside each old market. On Dec 3 that was **$4,133** across 9 devnet markets; on mainnet it would drain the $400 budget after a few markets (TDD D-12).

**3. What happens when a user interacts.** Nothing changes for traders. Winners redeem exactly as before, before or after the reclaim (tested: $300.66 redeemed after Cushn reclaimed the same market).

**4. How it works behind the scenes.**
- Every resolver tick (10 s) looks for resolved markets with no `reclaim_tx`, oldest first, up to 3 per tick.
- For each it sends one transaction from the keeper: `claim_lp_residuals` (the pool's remaining YES+NO tokens to the keeper) then `claim_winnings` (winning tokens → 1 USDC each; losing ones burned).
- It's **simulated first**, so a claim that would fail costs nothing. `withdraw_liquidity` can't be used: pm-AMM refuses it once a market is resolved (`MarketAlreadyResolved`).
- The USDC paid is read from the program's log ("Settled: N USDC paid") and saved as `markets.reclaimed_usdc` with the signature in `reclaim_tx`.
- A market created by another wallet, or a failed claim, is logged once and retried after the next worker restart (no retry loop).

**5. Important files.**
| File | Purpose |
|---|---|
| `packages/pm-amm-client/src/client.ts` | `reclaim()`, `buildReclaimIxs()`, `parseReclaimLogs()` |
| `apps/worker/src/resolver.ts` | `reclaimResolved()` after each tick |
| `apps/worker/src/chain.ts` | Wires `reclaim` to the real program |
| `packages/db/migrations/0005_reclaim.sql` | `reclaim_tx`, `reclaimed_usdc` |
| `apps/worker/src/evidence.ts` | "Claimed back" column and Cushn's money line |

**6. Frontend ↔ backend.** None; worker → Solana → Neon.

**7. Services.** Solana (Helius RPC), Neon.

**8. Inputs and outputs.** Input: resolved markets in the database. Output: a reclaim transaction per market, USDC in the keeper wallet, `leftover reclaimed` log lines.

**9. Terms.**
- **Residuals:** the tokens left in a market's pool, owed to whoever supplied the liquidity (Cushn).
- **Reclaim:** Cushn taking those back after the market ends.

**10. Limitations.**
- Only markets created by the worker's own `AUTHORITY_KEYPAIR` can be reclaimed.
- A failed reclaim waits for a worker restart before it's tried again.
- Seen on the phone (not part of this feature): a redeemed cover still shows the "$X until cover pays" price bar; to tidy in Feature 21.

**11. Before demoing to judges.** Show the keeper wallet on Explorer and one reclaim transaction (`ClaimLpResiduals` + `ClaimWinnings`), and the "claimed back" line in the evidence summary: Cushn acts as the insurer and gets its unused money back.

---
## Guide: Feature 20 · Telegram alerts

**Approved:** Dec 3, 2026

**1. What was built.** A Settings page (More tab) where a trader links Telegram, and a Cushn bot (**@cushn_bot**) that messages them when their cover's price is touched, when it settles, and, for covers of 24 h or more, an hour before the end.

**2. Why it's needed.** Traders shouldn't have to keep checking the app; the moment that matters (a touch, or money ready to redeem) comes to them (F-11, AC-13).

**3. What happens when a user interacts.**
- More → **Get Telegram alerts** → the wallet signs a short message → Telegram opens the bot → **Start** → "Alerts are on for wallet ESg3…hgGD".
- Messages (DESIGN Part E §7): "⚡ SOL touched $66.00. Your cover pays $102.09 at 21:40 UTC. Proof: …", "✓ Your SOL cover settled YES. Redeem $102.09: …", "Your SOL cover ended without a touch. Proof: …", "Your SOL cover ends in 1 hour. Price is 4.9% from your strike."
- **Turn off Telegram alerts** in Settings (signed) or **/stop** to the bot removes the link.

**4. How it works behind the scenes.**
- `POST /alerts/link-code` (signed like `/markets/request`) returns `https://t.me/cushn_bot?start=<one-time code>`; the code works once, for 10 minutes.
- The worker long-polls Telegram (`getUpdates`, no webhook): `/start <code>` saves wallet ↔ chat in `alert_links`; `/stop` deletes it.
- The resolver raises events: touched (also when `dev-touch` writes the touch; noticed on the next 10 s refresh), settled YES/NO, ending soon (once per market per worker run).
- Each event goes to linked wallets holding real (non-internal) cover in that market, with their total payout. Each message is tried 3 times, then dropped and logged; alerts never block settling or reclaiming.
- Links use `PUBLIC_APP_URL`, else the first non-localhost entry in `ALLOWED_ORIGINS` (bug 10).

**5. Important files.**
| File | Purpose |
|---|---|
| `apps/worker/src/alerts.ts` | Link codes, bot polling, message texts, sending |
| `apps/worker/src/server.ts` | `/alerts/status`, `/alerts/link-code`, `/alerts/unlink` |
| `apps/worker/src/resolver.ts` | Touch / settle / ending-soon events |
| `apps/worker/src/env.ts` | `TELEGRAM_BOT_TOKEN`, `PUBLIC_APP_URL` |
| `apps/web/components/settings/SettingsScreen.tsx` | S-12 page |
| `apps/web/lib/worker.ts` | Signed link / unlink calls |

**6. Frontend ↔ backend.** Browser → worker (status, signed link/unlink) → Telegram deep link. Worker ↔ Telegram Bot API (polling and sending).

**7. Services.** Telegram Bot API, Neon, Render.

**8. Inputs and outputs.** Input: a signed request, the bot's /start and /stop messages, resolver events. Output: `alert_links` rows, Telegram messages.

**9. Terms.**
- **Deep link:** a link that opens an app on a specific screen (here, the bot with a code).
- **Long polling:** the worker asks Telegram "anything new?" and Telegram answers when there is.

**10. Limitations.**
- `TELEGRAM_BOT_TOKEN` must be set in **one** place (Render). A second worker with the same token makes Telegram refuse one of them.
- Link codes and the "ending soon" memory live in the worker's memory: a restart means asking for a new link, and at most one repeat warning.
- No Solflare wallet notifications (access not public, Q-14).
- Settings has only the Telegram row and the How it works link (slippage/theme/clear rows not built).

**11. Before demoing to judges.** Link Telegram on the phone, buy a short devnet cover, `dev-touch` it, and show the ⚡ message arriving; tap its proof link.

---
## Guide: Feature 22 · Blink (buy cover from a shared link)

**Approved:** Dec 3, 2026

**1. What was built.** A Solana Action for every Cushn market, and Cushn's own page that shows it: `/blink/<market>`. A trader taps **Share as Blink** on a live cover, sends the link anywhere, and whoever opens it sees a "Buy cover" card: what it pays, $50/$100/$250 with live costs, an "Other amount" box and a risk tick box. One tap and a wallet signature buys the cover, without going through the builder.

**2. Why it's needed.** F-20, and it's on the hackathon's "What to build" list (Blinks). It gives Cushn a second way in: a trader can share "cover your SOL long here" on X, Telegram or Discord.

**3. What happens when a user interacts.**
- Live cover → **Share as Blink** → the phone's share sheet (or the link is copied): `https://cushn-web-6euh.vercel.app/blink/<market>`.
- Opening it shows the card. With no wallet, the button says "Connect wallet to buy".
- Pick a size → tick "I understand cover can expire worthless" (Buy stays grey until ticked) → **Buy cover** → approve in the wallet → "Cover bought: $100 if SOL touches $50.00 by 00:00 UTC, Dec 4." → **View cover**.
- Kill switch on, market touched or ended: the card shows the reason and no form.

**4. How it works behind the scenes.**
- `GET /api/actions/cover/<market>` builds the card (Solana Actions format): market details from the worker's `/proof`, live costs from the pm-AMM, sizes under the market's cap (500 for ≤ 24 h, 200 for 7d/30d).
- `POST /api/actions/cover/<market>?size=&custom=&accept=` with `{ account }` returns an unsigned transaction. It's built by `lib/server/buyTx.ts`, the same code as the app's `/api/buy-tx`: kill switch (refuses if it can't check), market open, enough USDC/SOL, price ≤ 1% above what the card showed, liquidity. The Blink also checks the per-length cap, the 1,000-per-wallet cap (from the wallet's YES balance) and refuses touched markets.
- On `/blink/<market>` the wallet only signs; Cushn sends to devnet, so the wallet's own network setting doesn't matter.
- `/actions.json` tells wallets and Blink clients that `/blink/*` is an Action, so they can show the same card themselves.
- The indexer records the buy like any other (same pm-AMM swap).

**5. Important files.**
| File | Purpose |
|---|---|
| `apps/web/app/api/actions/cover/[market]/route.ts` | The Action (GET card, POST transaction, OPTIONS) |
| `apps/web/lib/server/buyTx.ts` | Buy checks + transaction, shared with `/api/buy-tx` |
| `apps/web/lib/blink.ts` | Card texts, caps, form parsing, headers |
| `apps/web/app/actions.json/route.ts` | Maps `/blink/*` to the Action |
| `apps/web/components/blink/BlinkView.tsx` | S-14 page that renders and buys |
| `apps/web/components/covers/ShareBlinkButton.tsx` | "Share as Blink" on S-08 |

**6. Frontend ↔ backend.** Browser → `/api/actions/cover/<market>` (Vercel) → worker `/config` and `/proof` + Solana RPC → unsigned tx → wallet signs → Cushn sends to devnet → indexer → My covers.

**7. Services.** Vercel, Render (worker), Solana devnet RPC. No new service.

**8. Inputs and outputs.** Input: market address, size, the tick, the wallet address. Output: an unsigned transaction and a "Cover bought" message.

**9. Terms.**
- **Solana Action:** a standard web address that returns a card (GET) and a transaction to sign (POST).
- **Blink:** a link to an Action that a wallet or website shows as a card.

**10. Limitations.**
- dial.to was paused by its owner during the test; the share link points to Cushn's own page instead.
- X shows the card inside a post only for domains in Dialect's Actions registry (mainnet). Registering is a Feature 19 task.
- A custom amount has no shown price, so only the on-chain minimum protects it (the trader still approves the cost in the wallet).
- The risk box is required on every Blink buy (a card can't remember an earlier tick).

**11. Before demoing to judges.** Open a live cover → Share as Blink → open the link in another browser (or send it to a friend) → buy $50 → View cover.

---
## Guide: Feature 24 · Get test money (devnet)

**Approved:** Dec 4, 2026

**1. What was built.** On devnet only: a **Get 1,000 test USDC** button and a **Get devnet SOL** link, so anyone can try Cushn from a phone without a terminal. The not-enough-USDC message now names the right token.

**2. Why it's needed.** Testers kept hitting "You have $0.00" while holding devnet USDC. It was Circle's devnet USDC, which the pm-AMM devnet markets can't use; they only accept the pm-AMM test token (mUSDC). Judges would hit the same wall.

**3. What happens when a user interacts.**
- Positions shows a "Get free test money" card when the wallet has no mUSDC and/or under 0.01 SOL. It disappears when both are there.
- The review sheet, when short of USDC, says "You need $0.70 test USDC (pm-AMM mUSDC). You have $0.00. Circle devnet USDC does not work here." with the button under it; about 5 s after the faucet sends, it re-checks and Confirm unlocks.
- Messages: "1,000 test USDC is on its way" · "already got test USDC in the last hour" · "faucet didn't answer".
- Short of SOL: a link to faucet.solana.com (it has a captcha, so it can't be one tap).

**4. How it works behind the scenes.** The button calls Cushn's `POST /api/faucet { wallet }`, which checks the address and forwards to the pm-AMM faucet (1,000 mUSDC, 1 claim per wallet per hour). Positions reads the wallet's mUSDC and SOL from the devnet RPC. On mainnet the route answers 404 and nothing shows.

**5. Important files.**
| File | Purpose |
|---|---|
| `apps/web/app/api/faucet/route.ts` | Forwards to the pm-AMM faucet, devnet only |
| `apps/web/components/faucet/TestMoney.tsx` | Button, SOL link, Positions card |
| `apps/web/lib/faucet.ts` | Mint, faucet addresses, client call |
| `apps/web/components/cover/CoverBuilder.tsx` | Devnet E-02 text + button in the review sheet |

**6–8. Services, inputs and outputs.** pm-AMM devnet faucet, Solana devnet RPC. Input: the connected wallet's address. Output: 1,000 mUSDC sent by the faucet.

**9. Terms.** **mUSDC:** the pm-AMM's devnet test USDC (mint `3WQ8…MEWZ`). **Circle devnet USDC:** a different test token (mint `4zMMC9…ncDU`) that Cushn's markets can't use.

**10. Limitations.** One claim per wallet per hour (the faucet's rule). SOL still needs the external faucet. The card checks balances every 30 s.

**11. Before demoing to judges.** Use a fresh wallet: Positions → Get 1,000 test USDC → buy a cover.

## Guide: Feature 23 · Reserves panel on `/stats`

**Approved:** Dec 4, 2026 (with Feature 25)

**1. What was built.** A "Cushn's money" section on Stats with three tiles: **Seeded**, **Could still pay out**, **Back to Cushn**.

**2. Why it's needed.** Judges and traders ask "can Cushn pay?". The answer is in the pools on-chain; this shows the totals.

**3. What happens when a user interacts.** Nothing to tap. The tiles refresh every 30 s with the rest of the page.

**4. How it works behind the scenes.** The worker's `GET /stats` adds `reserves`: seeded = sum of every market's seed; could still pay out = real traders' YES tokens in markets with no result yet ($1 each if YES); back to Cushn = what the keeper reclaimed after settlement. Cushn's own wallets are left out.

**5. Important files.**
| File | Purpose |
|---|---|
| `apps/worker/src/server.ts` | `/stats` reserves sums |
| `apps/web/components/stats/StatsScreen.tsx` | The three tiles |

**6–8. Services, inputs and outputs.** Postgres (Neon). No input. Output: three dollar amounts with market counts.

**9. Terms.** **Reclaim:** the keeper taking back what's left of its seed from a settled market.

**10. Limitations.** "Could still pay out" is the worst case: it assumes every open cover hits.

**11. Before demoing to judges.** Open `/stats` and point at the three tiles next to the "Paid out" tile.

## Guide: Feature 25 · Live view

**Approved:** Dec 4, 2026

**1. What was built.** Three ideas taken from World's "Up or Down" screens: a payout multiple on quotes and Blink sizes, the live price on live covers, and a list of markets open for cover on Stats.

**2. Why it's needed.** Traders read "16x" faster than two dollar amounts; a live cover should say how close it is; and Stats now shows where anyone can join right now.

**3. What happens when a user interacts.**
- Builder: "If hit, that pays 16x what you pay." under the quote. Blink: "$100 payout · costs $3.12 (32x)".
- My covers: live covers show "↘ Now $1,614.00 · $414.00 (25.7%) to the strike" (orange within 2%) and a pulsing green dot by the countdown.
- Stats: "Open for cover now" cards with a countdown, what traders hold, and "Get this cover" → the market's Blink page.

**4. How it works behind the scenes.** The multiple is payout ÷ cost, rounded down (whole from 10x up, one decimal below). Prices come from `/api/prices` every 5 s (shared `usePrices` hook). The worker's `/stats` adds `live`: markets that are live, not touched, with at least 60 s left, soonest first, up to 10.

**5. Important files.**
| File | Purpose |
|---|---|
| `apps/web/lib/format.ts` | `formatMultiple` |
| `apps/web/components/ui/QuoteBreakdown.tsx` | Multiple line on the quote |
| `apps/web/lib/blink.ts` | Multiple in the Blink size labels |
| `apps/web/components/covers/CoverCard.tsx` | `LiveDistance` line and live dot |
| `apps/web/lib/prices.ts` | Shared price hook |
| `apps/worker/src/server.ts` | `/stats` `live` list |
| `apps/web/components/stats/StatsScreen.tsx` | "Open for cover now" section |

**6–8. Services, inputs and outputs.** Pyth prices via `/api/prices`, Postgres via the worker. Output: the multiple, the distance to the strike, and the list of open markets.

**9. Terms.** **Payout multiple:** how many times what you pay a win gives back.

**10. Limitations.** The live line uses the same price feed as the meter, so it can lag the venue by a few seconds. The open list shows at most 10 markets.

**11. Before demoing to judges.** Have one live cover on My covers and point at the "to the strike" line, then open Stats → Get this cover.
