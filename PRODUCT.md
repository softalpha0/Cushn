# Cushn — Product (PRD · UX · SRS)

> One of 5 Cushn docs: `HACKATHON.md` · `PRODUCT.md` · `DESIGN.md` · `TDD.md` · `BUILD.md`. IDs (F-, BR-, S-, C-, D-…) are unchanged.

## Contents

- [Part A — Product requirements](#part-a--product-requirements)
- [Part B — UX design](#part-b--ux-design)
- [Part C — Software requirements (SRS)](#part-c--software-requirements-srs)

---

# Part A — Product requirements

> Source: formerly `PRODUCT.md Part A`

> Owner: Product manager · Related: [00 Index](HACKATHON.md#appendix--documentation-index--traceability) · [02 UX](#part-b--ux-design) · [04 SRS](#part-c--software-requirements-srs) · [TDD](TDD.md)

---

## 1. One-liner

**Cushn: liquidation cover for Solana perps.** Pay a small premium; if price touches your liquidation level, you get your margin back in USDC.

## 2. Problem

- Leveraged perp traders on Solana get wiped out by short, sharp moves. A 10x long loses 100% of its margin on a 10% dip, even if price recovers a minute later.
- Today a trader's only defences are lower leverage, a wider stop, or watching the screen. None of them let you keep the position *and* cap the loss.
- Solana's on-chain perps saw more liquidation volume than their centralised equivalents during recent sell-offs, so the pain is real and recurring.

## 3. Who it's for

| Segment | Description | Detail |
|---|---|---|
| Primary | Retail perp traders on Jupiter Perps using 5x–50x, mostly on their phones | [P-1](#p-1--tunde-the-phone-scalper) |
| Secondary | Swing traders holding BTC/ETH/SOL perps for days | [P-2](#p-2--amaka-the-swing-trader) |
| Stakeholder | Hackathon judges and sponsors checking that it works and is honest | [P-3](#p-3--the-verifier) |

## 4. Goals and success metrics

| ID | Goal | Metric (by Dec 8, 2026) |
|---|---|---|
| G-1 | Real traders use it | ≥ 30 unique wallets buying cover on mainnet |
| G-2 | Real on-chain activity on the pm-AMM | ≥ 100 covers, ≥ $1,000 USDC volume, fees shown on the stats page |
| G-3 | Trust | 100% of resolved markets have a public proof page |
| G-4 | Speed | A trader buys cover in ≤ 3 taps and < 30 s on a phone |
| G-5 | Win | Main track placement and the pm-AMM bounty |

These map to the pm-AMM bounty criteria: traction (G-1, G-2), why the pm-AMM (§7), narrative (§2), depth of integration (F-04 to F-07), product today (G-4), standalone potential (§9).

## 5. Scope (MoSCoW)

Full requirements with acceptance criteria are in [04 SRS](#2-functional-requirements).

| Priority | Requirements |
|---|---|
| **Must** | F-01 connect + read positions · F-02 liq price, strike, size · F-03 quote · F-04 buy · F-05 get-or-create markets · F-13 market status · F-06 resolver · F-07 redeem · F-08 proof page · F-09 stats · F-12 cover length · F-16 kill switch · F-17 risk disclosure |
| **Must** (added Dec 3) | F-19 reclaim seed after resolution |
| **Should** | F-10 coverage % · F-11 Telegram alerts · F-15 manual cover · F-20 Blink (added Dec 3) · F-21 reserves panel (added Dec 3) · F-22 devnet test money (added Dec 3) · F-23 live view: payout multiple, live price on covers, open markets (added Dec 3, from World's "Up or Down" screens) · F-24 exposure limits (added Dec 7, after a reader asked how Cushn survives a crash) · F-25 outside depositors (added Dec 7) · F-26 hedge plan (added Dec 7) |
| **Could** | F-14 second DEX adapter |
| **Won't (this hackathon)** | Custom Solana program · one-transaction "open perp + cover" · memecoin perps · native mobile app · cover under 5 minutes · covering positions held on EVM chains |

## 6. Done statement

"A trader on their phone sees their Jupiter SOL long, buys liquidation cover in under 30 seconds, and if SOL touches the strike, redeems USDC after expiry with a public proof of why."

## 7. Why the pm-AMM (bounty narrative)

| Alternative | Why it's worse for Cushn |
|---|---|
| Order book | New strikes and expiries have no market makers; cover would have no liquidity |
| LMSR | Needs a large subsidy per market; no LP model |
| Constant-product AMM | Misprices outcome tokens near 0 and 1; LPs lose everything as the outcome becomes known |
| Parimutuel | No price until the pool closes; a trader can't know what cover costs |
| **pm-AMM** | Built for outcome tokens; liquidity is available from the first second; LP losses are bounded as liquidity shrinks toward expiry; creator earns half the fee |

## 8. Assumptions and constraints

1. The pm-AMM lets any wallet create markets and resolve them as authority (confirmed in docs; to verify on devnet).
2. pm-AMM markets cannot resolve before expiry and cannot be paused (confirmed in docs) → see [R-1, R-2](TDD.md#21-technical-risks-and-limitations).
3. Solo builder, build window Dec 1 → Dec 8, 2026 4:00 PM ET (10:00 PM Lagos).
4. Budget (approved Nov 17): mainnet ≈ 2 SOL + $400 USDC; seed $20 per market; max 10 new markets/day (see TDD §22 D-1 and §24.1).
5. The app is non-custodial; users sign every trade.

## 9. Release plan

| Phase | Date | What ships |
|---|---|---|
| Prep | Now → hackathon start | Devnet market create/trade/resolve, adapter spike, repo, design tokens |
| Build | Hackathon week | All Must items on devnet by day 3, mainnet by day 5 |
| Freeze | Day 5 | Bugs, polish, traction push, README with on-chain evidence |
| Submit | Mon Dec 7 (a day before the Dec 8 deadline) | Repo, live link, 3-min pitch, 5-min walkthrough |
| Next | After the hackathon | One-tx program, Drift adapter, native app, then memecoin perps with built-in cover |

---

# Part B — UX design

> Source: formerly `PRODUCT.md Part B`

> Owner: UX designer · Related: [01 PRD](#part-a--product-requirements) · [Brand](DESIGN.md#part-a--brand-guidelines) · [03 Design System](DESIGN.md#part-b--design-system) · [UI Spec](DESIGN.md#part-c--ui-specification) · [UX Writing](DESIGN.md#part-e--ux-writing) · [04 SRS](#part-c--software-requirements-srs) · [05 Data Flow](TDD.md#appendix-a--data-flow)

---


---

## 1. Personas

### P-1 · Tunde, the phone scalper
| | |
|---|---|
| Who | 24, Lagos, trades SOL perps on Jupiter mobile at 15x–25x |
| Device | Android phone, Phantom wallet, patchy mobile data |
| Typical trade | Minutes to a few hours |
| Pain | "I was right on direction and still got liquidated by one candle." |
| Needs | Cover in seconds, plain numbers, works on a slow connection |
| Cover lengths he'd pick | 5m, 15m, 1h |

### P-2 · Amaka, the swing trader
| | |
|---|---|
| Who | 31, holds BTC and ETH longs at 3x–8x for days |
| Device | Laptop at work, phone in the evening; Solflare |
| Typical trade | 2–10 days |
| Pain | "I can't watch the chart while I sleep. One wick overnight and the position's gone." |
| Needs | Cover that lasts a week, alerts, clear payout timing |
| Cover lengths she'd pick | 24h, 7d |

### P-3 · The verifier
| | |
|---|---|
| Who | Hackathon judge, sponsor, or a sceptical trader |
| Needs | Proof that resolutions are honest; real usage numbers; no wallet needed |
| Visits | Stats page, proof pages, README |

---

## 2. User journeys

### Journey A — Tunde covers a scalp (happy path)

| Stage | Doing | Thinking | Feeling | Cushn's job |
|---|---|---|---|---|
| Trigger | Opens a 20x SOL long on Jupiter | "This could wick." | Nervous | — |
| Discover | Taps a Cushn link in a Telegram group | "Is this a scam?" | Wary | Landing page shows live stats and proofs (S-01) |
| Connect | Connects Phantom | "What can it see?" | Cautious | Read-only connect, clear copy (S-02) |
| Choose | Sees his position with a suggested cover | "How much?" | Curious | Pre-filled strike, length and cost (S-03, S-04) |
| Buy | Confirms, signs | "Done already?" | Relieved | One sheet, one signature (S-05, S-06) |
| Wait | Gets an alert that SOL touched the strike | "Did it work?" | Anxious | Clear status + countdown to payout (S-08) |
| Payout | Redeems after expiry | "It paid." | Trust | One-tap redeem, proof link (S-08, S-09) |

### Journey B — Amaka covers a week-long BTC long

| Stage | Doing | Cushn's job |
|---|---|---|
| Choose | Picks 7d length | Shows that payout comes at expiry and why 7d costs more (S-04) |
| New market | No 7d market at her strike yet | Builder says "opens a new market (~30 s, free)", then buy (UF-04) |
| Alerts | Links Telegram | Alert set-up (S-12) |
| Outcome | Price never touches; cover expires | Plain "Expired, position was safe" message (UF-07) |

### Journey C — A judge checks the claims

Lands on stats (S-10) → opens a resolved market → proof page shows rule, Pyth price, timestamp and resolve tx (S-09) → clicks through to the explorer.

---

## 3. Navigation structure

**Mobile (default):** bottom tab bar with 4 tabs. **Desktop:** the same items in a top bar.

```mermaid
flowchart TB
  L[S-01 Landing] -->|Connect| C[S-02 Connect sheet]
  C --> TAB{{Tab bar}}
  TAB --> POS[S-03 Positions]
  TAB --> COV[S-07 My covers]
  TAB --> ST[S-10 Stats]
  TAB --> MORE[More]
  POS --> BLD[S-04 Cover builder]
  POS --> MAN[S-11 Manual cover]
  MAN --> BLD
  BLD --> REV[S-05 Review sheet]
  REV --> TX[S-06 Tx status]
  TX --> CD[S-08 Cover detail]
  COV --> CD
  CD --> PRF[S-09 Market proof]
  ST --> PRF
  MORE --> SET[S-12 Alerts & settings]
  MORE --> HOW[S-13 How it works & risks]
```

**Back behaviour:** every screen below a tab has a back arrow to its parent. Sheets (S-02, S-05) close by swiping down or tapping outside. S-06 never goes "back" into a signed transaction; it offers "View cover" or "Done".

**Sitemap with routes** (matches [TDD §9.1](TDD.md#91-routes-nextjs-app-router)):

| Route | Screen | Wallet | In tab |
|---|---|---|---|
| `/` | S-01 Landing | No | — |
| `/positions` | S-03 Positions | Yes | Positions |
| `/cover/new` | S-04 Cover builder | Yes | Positions |
| `/cover/manual` | S-11 Manual cover | Yes | Positions |
| `/covers` | S-07 My covers | Yes | Covers |
| `/covers/[market]` | S-08 Cover detail | Yes | Covers |
| `/stats` | S-10 Stats | No | Stats |
| `/proof/[market]` | S-09 Market proof | No | Stats |
| `/settings` | S-12 Alerts & settings | Yes | More |
| `/how-it-works` | S-13 How it works & risks | No | More |
| (sheet) | S-02 Connect, S-05 Review | — | — |
| (overlay) | S-06 Transaction status | — | — |

Opening a wallet-only route without a wallet shows S-02 on top of S-01 and returns to the route after connecting.

**Deep links:** `/proof/[market]`, `/stats`, `/how-it-works` work without a wallet.

---

## 4. Screen inventory

Screen-by-screen specs and wireframes: [UI Spec](DESIGN.md#part-c--ui-specification). Routes: [TDD §9.1](TDD.md#91-routes-nextjs-app-router).

| ID | Screen | Type | Wallet needed | Purpose | Reqs |
|---|---|---|---|---|---|
| S-01 | Landing | Page | No | Explain in 5 s, show live proof of use, connect | F-01, F-09 |
| S-02 | Connect wallet | Bottom sheet | — | Pick wallet, explain read-only access | F-01 |
| S-03 | Positions (home) | Tab | Yes | List perp positions with "Cover" buttons; active cover summary | F-01, F-14 |
| S-04 | Cover builder | Page | Yes | Strike, length, coverage %, live quote, basis-risk note | F-02, F-03, F-10, F-12, F-13 |
| S-05 | Review & confirm | Bottom sheet | Yes | Final numbers, disclosure check, sign | F-04, F-17 |
| S-06 | Transaction status | Full-screen state | Yes | Pending → success / failure, next actions | F-04, F-07, F-13 |
| S-07 | My covers | Tab | Yes | Covers grouped: Active, Touched, Ready to redeem, Past | F-06, F-07 |
| S-08 | Cover detail | Page | Yes | Cushion meter, countdown, status, redeem | F-06, F-07 |
| S-09 | Market proof | Page | No | Rule, touch evidence, resolve tx | F-08 |
| S-10 | Stats | Tab | No | Users, covers, volume, fees, payouts, recent resolutions | F-09 |
| S-11 | Manual cover | Page | Yes | Cover without a detected position (asset, side, liq price) | F-15 |
| S-12 | Alerts & settings | Page | Yes | Link Telegram, slippage, theme | F-11 |
| S-13 | How it works & risks | Page | No | Plain explanation, risk disclosure, FAQ | F-17 |

**Global states** (not screens): empty, loading skeleton, offline banner, wrong-network banner, buying-paused banner (F-16). Specs in [03 Design System §7](DESIGN.md#7-system-states).

---

## 5. User flows

### UF-01 · First visit and connect

```mermaid
flowchart TD
  A[Open cushn link] --> B[S-01 Landing]
  B -->|Tap Connect| C[S-02 Connect sheet]
  C -->|Pick wallet| D{Wallet approves?}
  D -->|No| C1[Toast: Connection cancelled] --> B
  D -->|Yes| E{Mismatch detected? see note}
  E -->|Yes, e.g. tx simulation| E1[Wrong-network banner E-03] --> C
  E -->|Yes| F[Read positions DP-1]
  F --> G{Positions found?}
  G -->|Yes| H[S-03 Positions list]
  G -->|No| I[S-03 empty state: Open a trade on Jupiter or Cover manually]
  I -->|Cover manually| J[UF-03]
  F -->|RPC error| K[E-10 Retry banner, cached list if any]
```

**Decision Dec 2 (Feature 5):** Solana wallets don't tell a website which cluster they're set to (Wallet Standard lists *supported* chains, not the selected one), so a wrong network can't be detected reliably on connect. Cushn sends every transaction through its own RPC for the markets cluster, shows a permanent note `network.devnetNote` while on devnet, and raises E-03 only where a mismatch is actually detected (e.g. transaction simulation in Feature 10).

### UF-02 · Buy cover on a detected position (main flow)

```mermaid
flowchart TD
  A[S-03 tap Cover on SOL long] --> B[S-04 Builder pre-filled<br/>strike BR-03, length 1h, 100%]
  B --> C[Change length / coverage / strike]
  C --> D[Live quote DP-2, refresh every 5 s]
  D --> E{Market exists for this strike + expiry?}
  E -->|No| UF4[UF-04 Open a new market]
  E -->|Yes| F[Tap Review]
  F --> G{First time for this wallet?}
  G -->|Yes| H[S-13 risk disclosure, accept]
  G -->|No| I[S-05 Review sheet]
  H --> I
  I --> J{Validation V-01..V-09 OK?}
  J -->|No| J1[Inline error, button disabled]
  J -->|Yes| K[Tap Confirm → wallet sign]
  K --> L{Signed?}
  L -->|Rejected| L1[E-01 back to S-05]
  L -->|Yes| M[S-06 Pending]
  M --> N{Confirmed?}
  N -->|Yes| O[S-06 Success → View cover S-08]
  N -->|Failed / expired blockhash| P[E-07 Retry with fresh quote]
```

### UF-03 · Manual cover (no position detected, or another venue)

```mermaid
flowchart TD
  A[S-03 empty state or More → Cover manually] --> B[S-11 pick asset SOL/ETH/BTC]
  B --> C[Pick side Long/Short]
  C --> D[Enter liquidation price and margin]
  D --> E{V-10: price on the right side of spot, within 50%?}
  E -->|No| E1[Inline error E-11]
  E -->|Yes| F[S-04 Builder with values filled] --> G[continue UF-02 from quote]
```

### UF-04 · Open a new market (get-or-create, D-1)

```mermaid
flowchart TD
  A[S-04: chosen strike + expiry has no market yet] --> B[Builder shows 'Opens a new market · ~30 s · no extra fee'<br/>with exact end time BR-05]
  B --> C[Tap Open market]
  C --> D[Wallet signs a message, not a transaction]
  D --> E[POST /markets/request]
  E --> F{Keeper creates + seeds in ≤ 30 s?}
  F -->|Yes| G[Builder shows live quote] --> H[continue UF-02 from Review]
  F -->|No / timeout / daily cap| I[E-09: nearest open markets listed]
  E -->|Rate limited| J[E-12: try again in N s]
  E -->|Another trader opened it first| G
```

### UF-05 · Track a cover and get a touch alert

```mermaid
flowchart TD
  A[Resolver detects touch DP-5] --> B[Cover status → Touched]
  B --> C[Telegram alert if linked DP-8]
  B --> D[S-07 moves card to Touched]
  D --> E[S-08 shows 'Paid out at expiry in 3h 12m']
```

### UF-06 · Redeem after expiry

```mermaid
flowchart TD
  A[Market end_ts passes] --> B[Resolver resolves YES]
  B --> C[S-07 card → Ready to redeem]
  C --> D[S-08 tap Redeem $100]
  D --> E[Wallet sign] --> F{Confirmed?}
  F -->|Yes| G[S-06 Success: $100 USDC received, link to proof S-09]
  F -->|No| H[E-07 Retry]
  B -->|Resolver late > 15 min| I[S-08 'Resolving…' + link to status]
```

### UF-07 · Cover expires without a touch

Market resolves NO → card moves to **Past** with the message "Expired — your position was never at risk of this level." → link to proof page. No action needed.

### UF-08 · Verify a resolution (no wallet)

S-10 Stats → tap a recent resolution → S-09 proof: rule in words, Pyth price + confidence + publish time, resolve transaction, link to explorer.

---

## 6. User actions and outcomes

| Screen | Action | System response | Next |
|---|---|---|---|
| S-01 | Tap Connect | Open S-02 | S-02 |
| S-01 | Tap a recent proof | Open proof | S-09 |
| S-02 | Pick wallet | Wallet prompt; on approve read positions | S-03 |
| S-03 | Tap Cover on a position | Open builder with defaults (BR-03, BR-04, length 1h) | S-04 |
| S-03 | Pull to refresh | Re-read positions | S-03 |
| S-04 | Tap a length chip | Show exact end time, whether the market exists, new quote | S-04 |
| S-04 | Tap a coverage % | Recalculate tokens + quote | S-04 |
| S-04 | Step strike − / + | Show new basis gap + quote | S-04 |
| S-04 | Tap Review | Validate; open S-13 (first time) or S-05 | S-05 |
| S-05 | Tap Confirm | Build tx, open wallet | S-06 |
| S-06 | Tap View cover | Open detail | S-08 |
| S-07 | Tap a card | Open detail | S-08 |
| S-08 | Tap Redeem | Build redeem tx, open wallet | S-06 |
| S-08 | Tap View proof | Open proof | S-09 |
| S-12 | Tap Link Telegram | Open bot deep link with one-time code | Telegram |

---

## 7. Error and alternative flows

Error codes and exact system responses are defined in [04 SRS §6](#6-error-handling-and-system-responses).

| Situation | Code | What the user sees | Where they can go |
|---|---|---|---|
| Wallet rejects signature | E-01 | "Signature cancelled. Nothing was sent." | Stay on S-05 |
| Not enough USDC | E-02 | "You need $8.16 USDC; you have $5.00." + Get USDC link | S-04 |
| Wrong network | E-03 | Banner: "Switch your wallet to Solana mainnet." (only when a mismatch is detected — see UF-01 note) | Stay |
| Not enough SOL for fees | E-04 | "Add ~0.01 SOL for network fees." | S-04 |
| Quote expired / price moved | E-05 | "Price changed: now $8.40. Confirm again?" | S-05 |
| Market touched or about to expire | E-06 | "This market just closed for new cover. Pick the next one." | S-04 |
| Transaction failed | E-07 | "Didn't go through. Try again — no funds moved." | S-05 |
| Position closed meanwhile | E-08 | "That position is closed. Cover anyway?" | S-04 or S-03 |
| New market failed or daily cap reached | E-09 | "Couldn't open that market — here are open ones near it." | S-04 |
| RPC / network down | E-10 | Offline banner, last known data greyed | Stay |
| Manual input invalid | E-11 | Inline field error | S-11 |
| Rate limited | E-12 | "Too many requests, try in 20 s." | Stay |
| Over cap | E-13 | "Max 500 cover per trade. Reduced to 500." | S-04 |
| Buying paused (kill switch) | E-14 | Banner: "New cover paused while we check something. Existing covers are safe." | S-07 |

**Alternative paths:** no positions → manual cover (UF-03); no market at that strike/expiry → open one (UF-04); user leaves mid-flow → builder keeps choices for 10 minutes in local storage.

---

## 8. UX principles

1. **Numbers first, jargon last.** Show "$8.16 to protect $100" before "YES tokens".
2. **One decision per screen** on mobile. The builder pre-fills everything; changing it is optional.
3. **Always show when you get paid.** Every cover shows payout timing (at expiry).
4. **Honest about risk.** Basis gap, unaudited pm-AMM and centralised resolution are shown in plain words.
5. **Thumb zone.** Primary actions sit in the bottom third of the phone screen.
6. **Never lose money silently.** Every failure says whether funds moved.

---

## 9. First visit and special contexts

### 9.1 First visit (no separate onboarding)
Cushn skips onboarding screens: traders want the number, not a tour.
1. S-01 explains in one line plus the live cushion meter example.
2. The first time a wallet reaches S-04, a one-line tip sits above the quote: "Your cover pays if price touches the strike before it ends." It's dismissible and shown once per device (DS-5).
3. Before the first purchase, the disclosure in S-05 (F-17) links to S-13.
4. After the first purchase, S-06 success adds one line: "We'll show it in My covers. You redeem after it ends."

### 9.2 Inside wallet in-app browsers (Phantom, Solflare)
- The wallet connects with one tap (no wallet list).
- No pop-ups or new tabs: explorer and Jupiter links open in the same tab; every page has a back control.
- Pull-to-refresh is the in-app browser's own; Cushn adds a visible Refresh button on S-03 and S-07 too.

### 9.3 Offline and slow connections
- Offline: banner `banner.offline`, last data shown greyed with "Updated X ago"; money actions disabled with the reason.
- Slow (> 3 s): skeletons stay; after 10 s a "Still loading…" line with Retry.
- Back online: data refreshes automatically, banner disappears.

### 9.4 The "new market" moment (D-1)
When the chosen strike and expiry have no market yet, the trader sees **Open market** instead of Review cover. It takes about 30 s and costs them nothing extra. The quote fills in when the market is ready. If it fails or the daily cap is reached, the nearest open markets are offered (UF-04, E-09).

---

# Part C — Software requirements (SRS)

> Source: formerly `PRODUCT.md Part C`

> Owner: Business analyst · Related: [01 PRD](#part-a--product-requirements) · [02 UX](#part-b--ux-design) · [03 Design System](DESIGN.md#part-b--design-system) · [UI Spec](DESIGN.md#part-c--ui-specification) · [UX Writing](DESIGN.md#part-e--ux-writing) · [05 Data Flow](TDD.md#appendix-a--data-flow) · [TDD](TDD.md)
>
> This is the **home document** for `F-`, `BR-`, `V-`, `E-` and `AC-` IDs. Other documents link here.

---


---

## 1. Definitions

| Term | Meaning |
|---|---|
| Position | An open perp on a supported venue (MVP: Phoenix isolated positions and Jupiter Perps JLP markets; D-10) |
| Liquidation price | Price at which the venue closes the position; read from the venue or computed by `core` |
| Cover | A YES holding in a Cushn touch market bought by a trader |
| Touch market | A pm-AMM binary market named and resolved by the rule "price touches strike before expiry" |
| Strike grid | Allowed strike levels: SOL every $0.50, ETH every $5, BTC every $50 (BR-03) |
| Expiry schedule | Fixed UTC end times markets can have (BR-05) |
| Down / Up market | Down: touch at or below strike (covers longs). Up: touch at or above strike (covers shorts) |
| Basis gap | Distance between the chosen strike and the trader's liquidation price, as % of the liquidation price |
| Keeper / Resolver | Cushn server processes that create markets and resolve them ([TDD §8](TDD.md#8-system-components)) |

---

## 2. Functional requirements

| ID | Requirement | Priority | Screens | Flow |
|---|---|---|---|---|
| F-01 | The system shall let a user connect a Solana wallet and shall read the wallet's open SOL, ETH and BTC perp positions on Phoenix (isolated, and cross accounts holding a single position; other cross positions shown and routed to manual cover) and Jupiter Perps (D-10) | Must | S-01–S-03 | UF-01 |
| F-02 | The system shall compute, for a position, its liquidation price, suggested strike (BR-03) and cover size (BR-04) | Must | S-04 | UF-02 |
| F-03 | The system shall quote the USDC cost of the cover from live pm-AMM pool state, including the swap fee, and refresh it every 5 s | Must | S-04, S-05 | UF-02 |
| F-04 | The system shall build a buy transaction that the user signs in their wallet; Cushn shall never hold user funds | Must | S-05, S-06 | UF-02 |
| F-05 | The keeper shall get-or-create markets on the fixed strike/expiry grid when a trader needs one, and seed them (BR-03, BR-05, BR-06) | Must | S-04 | UF-02, UF-04 |
| F-06 | The resolver shall detect touches (BR-10) and resolve each market after its end time (BR-11) | Must | S-08, S-09 | UF-05, UF-06 |
| F-07 | The system shall let a user redeem winning YES tokens for USDC after resolution | Must | S-08 | UF-06 |
| F-08 | The system shall publish a proof page for every resolved market | Must | S-09 | UF-08 |
| F-09 | The system shall publish live stats: unique users, covers, volume, fees, payouts | Must | S-10, S-01 | UF-08 |
| F-10 | The user shall choose coverage of 50%, 75% or 100% of margin | Should | S-04 | UF-02 |
| F-11 | The user shall receive alerts on touch, resolution and expiry — via Solflare wallet notifications if access is granted, otherwise by linking Telegram (Dec 3: Telegram, bot @cushn_bot; no Solflare access) | Should | S-12 | UF-05 |
| F-12 | The user shall choose a cover length from the menu in BR-05 | Must | S-04 | UF-02 |
| F-13 | *Merged into F-05 by TDD decision D-1 (Nov 17).* The builder shall show whether the chosen market already exists or will be opened, and its status while opening | Must | S-04 | UF-04 |
| F-14 | The system shall support both Phoenix and Jupiter through the adapter interface (second venue may slip to roadmap if time runs out) | Should | S-03 | UF-01 |
| F-18 | On mobile browsers outside a wallet, the landing page shall offer "Open in Solflare" (browse deeplink), and the connect sheet shall offer "Open in Phantom" and "Open in Solflare" when no wallet is found (added Dec 3) | Must | S-01, S-02 | UF-01 |
| F-19 | After a market resolves, the system shall claim back Cushn's leftover liquidity to the keeper wallet automatically (added Dec 3, TDD D-12) | Must | — | — |
| F-20 | A trader shall be able to buy cover from a Cushn link shared on X, Telegram or Discord, shown as a Solana Action (Blink) in their wallet, without opening the app (added Dec 3) | Should | — | UF-02 |
| F-21 | The stats page shall show Cushn's reserves: money seeded, money that could still be paid out in open markets, and money claimed back (added Dec 3) | Should | S-10 | — |
| F-26 | `/stats` shall show, per asset, the hedge Cushn would hold against its open cover: a short for "falls to" cover and a long for "rises to" cover, each sized as payout × price ÷ distance to strike, netted per asset, with what a 5% move the other way would cost. Devnet shows the plan only; no orders are placed (added Dec 7) | Could | S-10, S-13 | UF-03 |
| F-25 | Anyone shall be able to back an open Cushn market by adding $1–$1,000 USDC to its pool (their own pm-AMM LP position, signed by them; refused for touched or closing markets and while Cushn is paused), see the markets they backed, and collect their share after settlement (collecting works while paused). `/back` explains that backers earn what traders pay when price doesn't touch and lose when it does (added Dec 7) | Should | S-15, S-01, S-12, S-13 | UF-03 |
| F-24 | Cushn shall limit open cover (USDC paid if every open cover hits) per asset and direction and in total (BR-07b); a buy over the room left is refused (`EXPOSURE_FULL`), the builder reduces the size to the room left and says why, and `/stats` shows each limit and how full it is (added Dec 7) | Should | S-04, S-10, S-13, S-14 | UF-03 |
| F-23 | The quote and the Blink sizes shall show how many times the cost a win pays ("16x"); live covers on My covers shall show the current price and its distance to the strike; `/stats` shall list the markets open to new cover now, with a countdown and a link to buy (added Dec 3, Benjamin's request after looking at World) | Should | S-04, S-07, S-10, S-14 | UF-03 |
| F-22 | On devnet, a trader shall be able to get free test USDC (the pm-AMM test token) from inside the app, and be pointed to a devnet SOL faucet, so testing needs no terminal (added Dec 3) | Should | S-03, S-05 | UF-02 |
| F-15 | The user shall be able to buy cover without a detected position by entering asset, side, liquidation price and margin | Should | S-11 | UF-03 |
| F-16 | An admin shall be able to pause new cover purchases in the app (kill switch) without affecting existing covers | Must | S-04 | — |
| F-17 | The system shall show a risk disclosure and require acceptance before a wallet's first purchase | Must | S-05, S-13 | UF-02 |

---

## 3. Business rules

| ID | Rule |
|---|---|
| BR-01 | **Supported:** assets SOL, ETH, BTC; venues **Phoenix isolated positions** and **Jupiter Perps** JLP markets via the adapter (order per TDD D-10). Phoenix cross-margin positions: **coverable when the cross account holds a single position** (its liquidation then depends only on that position and the account's cash; the card says the price moves if the trader opens more positions or withdraws cash). A cross account with several positions → manual cover (no single per-position liquidation price). *(Changed Dec 3, Benjamin's decision.)* |
| BR-02 | **Payout:** each YES token redeems for exactly 1 USDC if the market resolves YES; 0 if NO. |
| BR-03 | **Strike grid and choice (D-1):** strikes sit on a fixed grid — SOL every $0.50, ETH every $5, BTC every $50. For a **long**, suggest the *nearest grid level at or above the liquidation price* (round up). For a **short**, the *nearest at or below* (round down). The trader can step one grid level at a time. A strike must be at least 0.5% away from the current price (otherwise it would touch almost immediately). Existing markets are preferred when they're within one grid step. |
| BR-04 | **Cover size:** `tokens = floor(margin_usd × coverage%)`, where coverage ∈ {50, 75, 100}, then capped by BR-07. |
| BR-05 | **Lengths and expiry schedule (D-1):** markets end at fixed UTC times — 5m and 15m on the matching boundary, 1h on the hour, 4h at 00/04/08/12/16/20, 24h at 00:00, 7d on Monday 00:00, 30d on the 1st of the month 00:00. A chosen length maps to the **next scheduled expiry at least that far away** (e.g. "1h" at 14:20 → 16:00). No market shorter than 300 s (pm-AMM minimum); in practice the keeper needs **≥ 330 s** to the end time when it creates a market (transit-time buffer, found Dec 1), so a "5m" cover lasts 5.5–10 min. The builder always shows the exact end time. |
| BR-06 | **Get-or-create (D-1):** a market is created the first time any trader needs (asset, direction, strike, expiry) and reused by everyone after; never duplicated. No markets are kept open without demand. Daily cap on new markets: `max_new_markets_per_day` (devnet 5 — changed from 50 on Dec 2 with the $500 devnet seed, TDD Q-3; mainnet 10). On mainnet at most 2 open markets with 7d/30d expiry. |
| BR-07b | **Exposure limits (Dec 7):** open cover = sum of tokens held by non-Cushn wallets in markets without an outcome (touched markets included). Per asset + direction ≤ `cap_open_side` (devnet default $2,000) and in total ≤ `cap_open_total` (devnet default $5,000); both are `config` settings changed with `admin limits`. If the worker can't be reached, buys are refused (fail closed). |
| BR-07 | **Caps:** max 500 tokens per purchase for ≤ 24h lengths, 200 for 7d/30d; max 1,000 tokens per wallet per market; seed liquidity per market is a `config` setting: **$500 on devnet** (decided Dec 2, TDD Q-3; $20–50 proved too thin); mainnet amount decided before Feature 19. |
| BR-08 | **Fee:** pm-AMM swap fee is 2% of the USDC leg; 50% goes to the market creator (Cushn). The quote always shows the fee separately. |
| BR-09 | **Creation cost (D-1):** Cushn pays market rent and seed during the hackathon; traders pay no creation fee. Max 1 creation request per wallet per 30 s. When the daily cap (BR-06) is reached, only existing markets can be used. |
| BR-10 | **Touch rule:** a down market is touched when a Pyth price update for the asset has `price ≤ strike`, `conf/price ≤ 0.5%`, and `publish_time` ≤ 10 s old (≤ 90 s when read from Pyth's on-chain price accounts — changed Dec 2, see TDD Q-16) and before `end_ts`. Up markets mirror (`price ≥ strike`). The first qualifying update is stored as the proof. |
| BR-11 | **Resolution:** after `end_ts` only (pm-AMM rule). YES if touched, otherwise NO. Target: resolved within 5 minutes of `end_ts`. |
| BR-12 | **Redemption:** any time after resolution, 1:1, no deadline (to confirm with pm-AMM team). |
| BR-13 | **Quote validity:** 15 s. Default slippage tolerance 1% (user can set 0.5–3% in S-12). |
| BR-14 | **Buy window:** no new cover on a market that is touched, resolved, or has < 60 s left. Touched markets are hidden from the builder. |
| BR-15 | **Basis gap:** shown on every quote. If gap > 3%, or the strike is beyond the liquidation price (long: strike < liq), show a warning and require an extra tap to continue. |
| BR-16 | **Kill switch:** when on, the API returns `buyingPaused: true`; builder and on-demand requests are disabled; redemption and viewing still work. |
| BR-17 | **Disclosure:** must be accepted once per wallet per disclosure version; acceptance is stored in the browser (DS-5). |

---

## 4. User roles and permissions

| Capability | Visitor (no wallet) | Trader (connected) | Keeper service | Resolver service | Admin |
|---|---|---|---|---|---|
| View landing, stats, proofs, how-it-works | ✓ | ✓ | — | — | ✓ |
| View own positions and covers | — | ✓ (own only) | — | — | — |
| Quote and buy cover | — | ✓ | — | — | — |
| Request on-demand market | — | ✓ (rate-limited) | — | — | — |
| Redeem | — | ✓ (own tokens) | — | — | — |
| Create / seed markets | — | — | ✓ | — | — |
| Resolve markets | — | — | — | ✓ (on-chain authority*) | — |
| Toggle kill switch, change caps | — | — | — | — | ✓ |

\* The pm-AMM makes the market creator the resolution authority. The keeper key creates markets; the resolver logic signs resolutions with that authority key, held only on the worker. See [TDD §16](TDD.md#16-security-and-privacy).

There are no user accounts or passwords. Identity = wallet public key.

---

## 5. Input validation

| ID | Input | Rule | Error |
|---|---|---|---|
| V-01 | Wallet | Connected and on the expected cluster | E-03 |
| V-02 | USDC balance | ≥ quote cost + fee (+ creation fee if on-demand) | E-02 |
| V-03 | SOL balance | ≥ 0.01 SOL for network fees (+ creation fee if on-demand) | E-04 |
| V-04 | Coverage % | ∈ {50, 75, 100} | — (UI only allows these) |
| V-05 | Length | ∈ BR-05 menu | — |
| V-06 | Tokens | > 0 and ≤ caps in BR-07 | E-13 (auto-reduce) |
| V-07 | Market | Live, not touched, ≥ 60 s left (BR-14) | E-06 |
| V-08 | Quote | Age ≤ 15 s; executed price within slippage | E-05 |
| V-09 | Kill switch | Off | E-14 |
| V-10 | Manual liquidation price | > 0; long: below spot, short: above spot; within 50% of spot | E-11 |
| V-11 | Manual margin | 1–10,000 USD | E-11 |
| V-12 | Market request | Signed by the wallet; strike on the grid and ≥ 0.5% from price; expiry is a scheduled expiry; rate limit 1 per 30 s per wallet | E-12 |

Validation runs in the browser for instant feedback and again in the worker for API inputs. On-chain programs enforce their own rules (balances, expiry).

---

## 6. Error handling and system responses

> Exact user-facing wording lives in [UX Writing §5](DESIGN.md#5-errors); the short messages below are summaries.

| ID | Trigger | System response | User message (short) | Funds moved? |
|---|---|---|---|---|
| E-01 | User rejects signature | Close wallet prompt, keep form | Signature cancelled. | No |
| E-02 | Not enough USDC | Disable confirm, show shortfall | You need $X USDC; you have $Y. | No |
| E-03 | Wrong cluster **detected** (wallets don't report their cluster on connect; detected e.g. by transaction simulation, Feature 10) | Banner, block actions | Switch wallet to Solana mainnet. | No |
| E-04 | Not enough SOL | Disable confirm | Add ~0.01 SOL for fees. | No |
| E-05 | Quote stale / slippage exceeded | Re-quote, ask to confirm new price | Price changed: now $X. | No |
| E-06 | Market touched / expiring | Remove market, re-suggest strike/expiry | This market just closed. Pick the next one. | No |
| E-07 | Tx failed or blockhash expired | Offer retry with fresh blockhash + quote | Didn't go through. | No |
| E-08 | Position closed since load | Warn, allow manual cover | That position is closed. | No |
| E-09 | Market creation failed, took > 30 s, or daily cap reached | Cancel request; list the nearest existing markets | Couldn't open that market — here are open ones near it. | No |
| E-10 | RPC / API unreachable | Offline banner, show cached data, retry with backoff | You're offline. | No |
| E-11 | Invalid manual input | Inline field error | Explains the rule | No |
| E-12 | Rate limited | Disable button with countdown | Try again in N s. | No |
| E-13 | Over cap | Reduce to cap, show note | Reduced to the 500 max. | No |
| E-14 | Kill switch on | Banner, disable buy | New cover paused. Existing covers are safe. | No |
| E-15 | Resolver late (> 15 min after end_ts) | Show "Resolving…", alert admin | Resolving, usually within minutes. | — |
| E-16 | Pyth stale > 30 s | Resolver stops touch detection until fresh, alerts admin | (internal) | — |

---

## 7. Acceptance criteria

Format: Given / When / Then. Each maps to one F-ID.

| ID | Req | Criterion |
|---|---|---|
| AC-01 | F-01 | Given a wallet with a SOL long on Jupiter, when the user connects, then S-03 lists it with entry, size, liquidation price and distance within 3 s. |
| AC-02 | F-01 | Given a wallet with no positions, when connected, then S-03 shows the empty state with "Cover manually". |
| AC-03 | F-02 | Given a SOL long with liquidation $143.20, then the suggested strike is $143.50 (rounded up to the $0.50 grid) and the gap shows 0.2% ((143.50 − 143.20) ÷ 143.20 = 0.21%). |
| AC-04 | F-03 | Given a selected strike and length, then the quote shows cost, fee (2%), payout and payout time, and refreshes every 5 s. |
| AC-05 | F-04 | Given valid inputs, when the user confirms and signs, then a pm-AMM buy succeeds on-chain, S-06 shows success, and the cover appears in S-07 within 10 s. |
| AC-06 | F-05 | Given no SOL down market at $143.50 for the next 16:00 expiry, when a trader requests it, then it is created and seeded within 30 s; when a second trader requests the same, the same market is returned and no new one is created. |
| AC-07 | F-06 | Given a down market at $143.50, when a valid Pyth update shows $143.48 before end_ts, then the market is marked Touched within 2 s and a proof is stored. |
| AC-08 | F-06 | Given end_ts has passed, then the market is resolved on-chain within 5 min: YES if touched, NO otherwise. |
| AC-09 | F-07 | Given a YES-resolved market and a wallet holding 100 YES, when the user taps Redeem and signs, then 100 USDC arrives in the wallet. |
| AC-10 | F-08 | Given any resolved market, then `/proof/:market` shows the rule, touch evidence (or "no touch"), and the resolve tx, without a wallet. |
| AC-11 | F-09 | Given on-chain covers exist, then `/stats` totals match a re-index from transaction signatures. |
| AC-12 | F-10 | Given margin $100 and coverage 75%, then tokens = 75. |
| AC-13 | F-11 | Given a linked Telegram, when a cover's market is touched, then an alert arrives within 30 s. |
| AC-14 | F-12 | Given the builder, then all 7 lengths are shown with their exact end time; lengths whose market doesn't exist yet are marked "new market". |
| AC-15 | F-13 | Given the daily cap is reached, when a trader picks a strike with no market, then E-09 shows the nearest existing markets and those can still be bought. |
| AC-16 | F-15 | Given manual input SOL long, liq $140, margin $100, then the builder opens with those values and a valid quote. |
| AC-17 | F-16 | Given the kill switch is on, then buy and on-demand actions are disabled with E-14, and redeem still works. |
| AC-18 | F-17 | Given a wallet's first purchase, then confirm is disabled until the disclosure is accepted; on the next purchase it isn't shown again. |

---

## 8. Non-functional requirements

Defined in [TDD §4.3](TDD.md#43-non-functional-requirements); summary:

| Area | Requirement |
|---|---|
| Custody | Non-custodial |
| Performance | Touch detected ≤ 2 s; quote ≤ 1 s; S-03 interactive ≤ 3 s on 4G |
| Mobile | Designed at 375 px; Lighthouse mobile ≥ 90; PWA installable |
| Reliability | Idempotent keeper/resolver; backfill after restart |
| Transparency | Public proof for 100% of resolved markets |
| Accessibility | WCAG 2.2 AA ([Accessibility](DESIGN.md#part-f--accessibility-wcag-22-aa)) |
