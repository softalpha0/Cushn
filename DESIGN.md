# Cushn — Design (brand · system · screens · copy · a11y · QA)

> One of 5 Cushn docs: `HACKATHON.md` · `PRODUCT.md` · `DESIGN.md` · `TDD.md` · `BUILD.md`. IDs (F-, BR-, S-, C-, D-…) are unchanged.

## Contents

- [Part A — Brand guidelines](#part-a--brand-guidelines)
- [Part B — Design system](#part-b--design-system)
- [Part C — UI specification](#part-c--ui-specification)
- [Part D — Component specification](#part-d--component-specification)
- [Part E — UX writing](#part-e--ux-writing)
- [Part F — Accessibility (WCAG 2.2 AA)](#part-f--accessibility-wcag-22-aa)
- [Part G — Design QA](#part-g--design-qa)

---

# Part A — Brand guidelines

> Source: formerly `DESIGN.md Part A`

> Owner: Brand strategist + visual identity designer · Status: v1.0 approved direction (Nov 17, 2026)
> Related: [00 Index](HACKATHON.md#appendix--documentation-index--traceability) · [01 PRD](PRODUCT.md#part-a--product-requirements) · [03 Design System](#part-b--design-system) · [UX Writing](#part-e--ux-writing)
>
> Cushn has no existing brand history or logo. Everything below is a **new, proposed-and-approved direction** for the hackathon. Nothing here claims research we haven't done.

---

## 1. Brand foundation

| Element | Definition |
|---|---|
| Name | **Cushn** (always written "Cushn" in sentences; the wordmark is lowercase "cushn") |
| Purpose | Let leveraged traders stay in a trade without losing everything to one wick |
| Mission | Make liquidation cover something any Solana trader can buy in 30 seconds, priced in plain dollars |
| Vision | Every leveraged position on-chain comes with an optional cushion |
| Positioning | For Solana perp traders who get wiped out by sudden wicks, Cushn is liquidation cover you buy per position. Unlike lowering leverage or setting a wider stop, you keep the trade and cap the loss, and every payout is proven on-chain |
| Value proposition | "$8 to protect $100." Small, known cost; known payout; public proof |
| Differentiation | Per-position cover, priced in dollars, settled on-chain with a public proof page. No Solana product doing this was found in our research (re-check before pitching) |

### Personality

| Attribute | We are | We are not |
|---|---|---|
| Calm | Steady when the trader is stressed | Loud, urgent, hype |
| Plain-spoken | Dollars, times, yes/no | Jargon, "DeFi-native synergies" |
| Honest | Shows costs, limits and risks up front | "Risk-free", "guaranteed" |
| Quick | 3 taps, no lectures | Long onboarding |
| Trader-friendly | Uses traders' words: wick, liq, margin | Talks down to traders |

---

## 2. Voice and communication

### 2.1 Writing principles
1. **Lead with the number.** "You pay $6.12. You get $100 if SOL hits $143.50."
2. **Second person, present tense.** "You're covered", not "Cover has been successfully purchased".
3. **One idea per sentence.** Short sentences on mobile.
4. **Say what happens next.** Every message ends with what the user can do or when something will happen.
5. **Say whether money moved.** Every error says it.

### 2.2 Vocabulary

| Use | Avoid | Why |
|---|---|---|
| cover, covered, get cover | insurance, insured, policy, premium | Cushn is not an insurance product; insurance words could invite regulatory questions and mislead users |
| you pay / cost | premium, fee (unless it's the 2% fee) | Plain money words |
| paid if hit / payout | claim, reimbursement | No claims process exists — payout is automatic |
| strike | trigger level, barrier | Consistent product term |
| ends / expiry | maturity, tenor | Plain |
| touches / hits | breaches, crosses the barrier | Trader words |
| proof | audit, verified by us | We publish evidence; we're not auditors |
| liquidation price, liq | bust price | Matches Jupiter's wording |
| — | guaranteed, risk-free, safe, protected forever, never lose | Untrue; cover can miss (basis gap) and the pm-AMM is unaudited |
| — | to the moon, degen, WAGMI, revolutionary, seamless, cutting-edge | Hype; reads as AI-written or unserious |

### 2.3 Example messaging

| Context | Example |
|---|---|
| Tagline | Liquidation cover for Solana perps. |
| Sub-line | Pay a little. Keep your margin if the wick comes. |
| X post | Got liquidated by a 2-minute wick? Cushn lets you cover a Jupiter perp for a few dollars. If price touches your level, you get USDC back. Every payout has a public proof. |
| Pitch opener | "Last month Tunde was right about SOL and still lost his whole margin to one candle." |
| Risk line | Cover pays at expiry, the pm-AMM is unaudited, and Cushn resolves markets from Pyth prices. Here's the proof for every one. |

---

## 3. Visual identity

### 3.1 Concept: "calm under pressure"
Trading screens shout in red and green. Cushn is where you go once you're already nervous, so it's quiet, warm and clear. One warm accent — **cushion amber** — marks the thing that protects you.

### 3.2 Logo (wordmark)

| Item | Spec |
|---|---|
| Form | Lowercase **cushn** set in Bricolage Grotesque Bold, letter-spacing −2% |
| Mark | Optional "cushion arc": a filled half-circle (flat side down) in `accent`, sitting left of the wordmark, height = x-height. Used alone as the app icon / favicon |
| Colours | Warm white wordmark on dark; arc always `accent` `#F2B36B` |
| Clear space | At least the height of the "c" on all sides |
| Minimum size | Wordmark 64 px wide; arc 16 px |
| App icon | Arc in `accent` centred on `bg` `#111113`, 512 × 512 PNG + maskable variant |

**Don't:** recolour the arc red or green · add gradients, glow or 3D · stretch or rotate · put the wordmark on busy images · write "CUSHN" in caps · add a coin, shield or rocket.

### 3.3 Colour identity
Full tokens in [03 §2](#2-design-tokens).

| Role | Colour | Rule |
|---|---|---|
| Ground | Warm charcoal `#111113` / surface `#1A1A1E` | Dark theme only for the MVP |
| Brand accent | Cushion amber `#F2B36B` | The only brand colour. Reserved for primary actions, the covered zone, focus rings and the logo arc |
| Text | Warm white `#F4F1EA` | Never pure white |
| Status | Safe green, danger red, warn yellow, info blue | Only for status — never decoration |

Rule of thumb: on any screen, amber appears on **one** primary action and in the cushion meter. If amber is everywhere, nothing stands out.

### 3.4 Typography identity
- **Bricolage Grotesque** — headings and the wordmark. Friendly, a little quirky, not corporate.
- **Geist** — body and UI text. Clear at small sizes.
- **Geist Mono** — every number (prices, amounts, countdowns), with tabular figures.

### 3.5 Iconography
**Lucide** icons, 1.5 px stroke, 20 px default, 24 px in the tab bar. Icons always sit next to a text label except the close (×) and back (←) buttons, which have accessible names.

### 3.6 Illustration and imagery
- No stock photos, no 3D coins, no people photos, no AI art.
- The **cushion meter** is the brand's visual motif. Use it in the landing hero, pitch slides and social cards.
- Social cards: dark ground, wordmark top-left, one big number in Geist Mono, cushion meter underneath.

### 3.7 Surfaces
Flat surfaces with 1 px borders. Shadows only on sheets and modals. No glassmorphism, no blur, no gradients except a single subtle radial glow behind the landing headline (max 8% amber opacity).

---

## 4. Brand usage

| Where | Rule |
|---|---|
| App | Follow [03 Design System](#part-b--design-system); all copy from [UX Writing](#part-e--ux-writing) |
| README | Wordmark at top, one-line pitch, demo GIF of the cover flow |
| Pitch video | Dark slides, one idea per slide, numbers in Geist Mono, captions on, end card with wordmark + live link |
| X / Telegram | Plain voice (§2), one number per post, link to a real proof page when talking about payouts |
| Screenshots | Real devnet/mainnet data only; never fake numbers presented as real |

**Consistency check before publishing anything:** right name spelling · no banned words (§2.2) · amber used for one thing · numbers in mono · real data.

---

# Part B — Design system

> Source: formerly `DESIGN.md Part B`

> Owner: Design system architect · Status: v1.0 (Nov 17, 2026) · Screen wireframes live in [Part C — UI specification](#part-c--ui-specification)
> Related: [Brand Guidelines](#part-a--brand-guidelines) · [UI Spec](#part-c--ui-specification) · [Component Spec](#part-d--component-specification) · [UX Writing](#part-e--ux-writing) · [Accessibility](#part-f--accessibility-wcag-22-aa) · [Design QA](#part-g--design-qa) · [TDD §9](TDD.md#9-frontend-architecture)
>
> Home of `C-` (component) IDs. Implementation target: Tailwind v4 `@theme` block in `apps/web/app/globals.css` (decision Dec 1, replaces `tailwind.config.ts`). Class-name mapping: colours keep their token names (`bg-surface`, `text-accent`…) except `text-muted` → colour `muted` and `text-faint` → colour `faint`, so the classes read `text-muted` / `text-faint`. Spacing uses Tailwind's 4 px scale: `space-1…7` = steps 1, 2, 3, 4, 6, 8, 12. Mono figures use the `figure` utility (Geist Mono + tabular numbers).

---


---

## 1. Design principles (as testable rules)

| # | Principle | What it means here | How to build it | How to check it |
|---|---|---|---|---|
| P1 | Numbers first | Cost, payout and end time are the biggest things on money screens | `figure-xl` for cost; payout and end time directly below | On S-04/S-05, a first-time viewer can say the cost and payout within 5 s |
| P2 | One primary action | Each screen has one amber button | Only one `C-01 primary` per view | Count amber buttons per screen = 1 |
| P3 | Always show when you get paid | Payout timing is visible wherever cover is shown | `builder.payoutAt` on S-04/S-05/S-08 | Present on all three |
| P4 | Never lose money silently | Every failure says whether funds moved | Error copy from [UX Writing §5](#5-errors) | Every E-code message includes the funds line |
| P5 | Honest about risk | Basis gap, payout timing and protocol risk are visible | Gap row in C-06; disclosure C-18 | Gap shown on every quote |
| P6 | Thumb zone | Primary actions sit in the bottom third on phones | Sticky action bar above the tab bar | On 375 × 667 the primary button's top edge is below 66% of the viewport |
| P7 | Predictable | Same component, same behaviour everywhere | Use library components only | No one-off buttons/cards in code review |
| P8 | Fast feedback | Every tap shows a response within 100 ms | Pressed states; optimistic disabled state | No tap without a visual change |
| P9 | Calm visuals | No decoration that competes with numbers | No gradients/glass/extra colours | Design QA §3 |
| P10 | Accessible by default | AA contrast, keyboard, screen readers from the start | [Part F — Accessibility](#part-f--accessibility-wcag-22-aa) | Its test checklist passes |

---

## 2. Design tokens

Naming: `category-role[-variant]`. Tailwind keys use the same names (e.g. `bg-surface`, `text-muted`).

### 2.1 Colour (dark theme — MVP)

| Token | Hex | Use | Contrast on `bg` |
|---|---|---|---|
| `bg` | `#111113` | App background | — |
| `surface` | `#1A1A1E` | Cards, sheets | — |
| `surface-2` | `#232328` | Inputs, selected chips, skeletons | — |
| `border` | `#2E2E35` | Dividers, card outlines | — |
| `border-strong` | `#6B6B75` | Input borders, chip outlines, dashed "new market" chips | 3.6:1 (3.3:1 on `surface`) — meets 3:1 for UI boundaries |
| `text` | `#F4F1EA` | Primary text | 16.7:1 |
| `text-muted` | `#A3A0A8` | Secondary text | 7.3:1 |
| `text-faint` | `#8E8B96` | Placeholders, disabled text | 5.6:1 (5.2:1 on `surface`) |
| `accent` | `#F2B36B` | Primary buttons, covered zone, focus ring, logo arc | 10.3:1 |
| `accent-press` | `#D9984E` | Pressed primary | — |
| `accent-ink` | `#1A1205` | Text on `accent` | 10.1:1 on accent |
| `safe` | `#4FD18B` | Won, redeemed, success | 9.7:1 |
| `danger` | `#FF6B5E` | Liquidation marker, errors, destructive | 6.8:1 |
| `warn` | `#F5D547` | Touched, basis-gap warning | 13.0:1 |
| `info` | `#7DB7FF` | Links, neutral info | 9.1:1 |
| `overlay` | `rgba(0,0,0,0.6)` | Behind sheets/modals | — |

Contrast ratios were calculated with the WCAG 2.x formula (Nov 17). All text tokens pass 4.5:1 on both `bg` and `surface`. Design QA re-checks them in the built UI.

**Light theme:** not in the MVP. Tokens reserved for later: `bg #FAF7F1`, `surface #FFFFFF`, `text #18161A`, `accent #C97A2E`.

### 2.2 Typography

| Token | Font | Size / line-height | Weight | Use |
|---|---|---|---|---|
| `display` | Bricolage Grotesque | 32 / 36 (40 / 44 at ≥ 768) | 700 | Landing headline |
| `h1` | Bricolage Grotesque | 24 / 30 | 700 | Screen titles |
| `h2` | Bricolage Grotesque | 18 / 24 | 600 | Section titles |
| `body` | Geist | 16 / 24 | 400 | Body |
| `body-strong` | Geist | 16 / 24 | 600 | Emphasis, button labels |
| `small` | Geist | 13 / 18 | 400 | Captions, helper text |
| `label` | Geist | 13 / 16 | 500 | Field labels, badges (sentence case, no all-caps) |
| `figure-xl` | Geist Mono | 40 / 44 | 600 | Cost on builder / review |
| `figure-lg` | Geist Mono | 24 / 28 | 600 | Stat tiles, payout |
| `figure` | Geist Mono | 16 / 22 | 500 | Prices and amounts in rows |

All mono figures use `font-variant-numeric: tabular-nums`. Fonts self-hosted via `next/font` (no layout shift). Minimum text size anywhere: 13 px; inputs: 16 px (prevents iOS zoom).

### 2.3 Spacing, radius, elevation, z-index

| Token | Value |
|---|---|
| `space-1…7` | 4, 8, 12, 16, 24, 32, 48 px |
| `page-x` | 16 px (< 768), 24 px (768–1199), 32 px (≥ 1200) |
| `radius-sm` | 8 px — inputs |
| `radius-md` | 14 px — cards |
| `radius-lg` | 24 px — sheet top corners |
| `radius-pill` | 999 px — buttons, chips, badges |
| `shadow-sheet` | `0 -8px 32px rgba(0,0,0,.45)` |
| `shadow-modal` | `0 16px 48px rgba(0,0,0,.5)` |
| `z-base` 0 · `z-sticky` 10 (action bar, tab bar) · `z-banner` 20 · `z-overlay` 30 · `z-sheet` 40 · `z-toast` 50 | Layer order |

### 2.4 Motion

| Token | Value | Use |
|---|---|---|
| `dur-fast` | 120 ms | Press states |
| `dur-base` | 200 ms | Chip select, cross-fade of quote numbers |
| `dur-sheet` | 260 ms | Sheet open/close |
| `ease-out` | `cubic-bezier(0.2, 0.8, 0.2, 1)` | Entering |
| `ease-in` | `cubic-bezier(0.4, 0, 1, 1)` | Leaving |

Under `prefers-reduced-motion: reduce`, all transitions become instant except opacity fades ≤ 120 ms. No looping animations except the pending spinner.

---

## 3. Layout, grid and breakpoints

### 3.1 Breakpoints (custom Tailwind screens)

| Name | Min width | Devices | Why this value |
|---|---|---|---|
| (base) | 0 | Small phones (320–374) and standard phones | Design starts at 375; must not break at 320 |
| `md` | 480 px | Large phones, small foldables | Room for 2-column stat tiles and wider chips |
| `lg` | 768 px | Tablets, small laptops | Tab bar becomes top bar; content centred |
| `xl` | 1200 px | Laptops/desktops | Two-column positions + builder |
| `2xl` | 1536 px | Wide screens | Content stops growing (max width) |

Tailwind's default `sm` (640) is not used: nothing in Cushn needs a change at 640.

### 3.2 Containers and grid

| Range | Container | Columns | Navigation |
|---|---|---|---|
| < 768 | Full width, `page-x` 16 px | 1 | Bottom tab bar (C-15), 64 px + safe area |
| 768–1199 | Max 640 px, centred | 1 | Top bar 64 px |
| ≥ 1200 | Max 1120 px, centred | 2: list 400 px + detail flexible, gap 32 px | Top bar 64 px |

- No horizontal scrolling anywhere except the length-chip row, which scrolls horizontally with visible edge fade and snap points.
- Long text wraps; numbers never wrap (they shrink one type step if needed).

### 3.3 Landscape phones (height < 500 px)
Sticky action bar becomes inline at the end of content; sheets become full-height and scrollable; tab bar hides on scroll down, shows on scroll up.

---

## 4. Formatting rules: numbers, money, time, addresses

One formatter module (`apps/web/lib/format.ts`) implements these; components never format by hand.

| Value | Rule | Examples |
|---|---|---|
| USD / USDC amounts | `$` + 2 decimals, thousands separator; below $0.01 → `<$0.01` | `$6.12`, `$1,920.00`, `<$0.01` |
| SOL price / strike | 2 decimals | `$143.50` |
| ETH price / strike | 2 decimals | `$3,105.00` |
| BTC price / strike | 0 decimals | `$81,400` |
| SOL amounts | Up to 4 decimals, trim zeros; tiny fees as `~0.00002 SOL` | `0.05 SOL` |
| Tokens (YES) | Integer + "cover" in UI ("100 cover = $100") | `100` |
| Percentages | 1 decimal; below 0.1% → `<0.1%` | `4.5%`, `0.2%` |
| Distance to strike | `$6.80 (4.5%)` | — |
| Times | **Device local time first** via `Intl.DateTimeFormat` (12/24 h follows the device). Detail views add UTC in brackets | `Ends today 5:00 PM (16:00 UTC)` |
| Relative day | Today / Tomorrow / weekday + date | `Mon 1 Dec, 1:00 AM` |
| Countdown | ≥ 1 h → `3h 12m`; < 1 h → `42:10`; 0 → `Ended` | — |
| Addresses / signatures | First 4 + `…` + last 4, copy button, full value in `title`/accessible name | `7xQa…9fA2` |

---

## 5. Iconography and motion

**Icons:** Lucide, 1.5 px stroke; 20 px inline, 24 px in tab bar. Mapping: positions `ChartCandlestick`, covers `Shield` is **not** used (implies insurance) → covers use `Layers`; stats `BarChart3`; more `Menu`; touched `Zap`; won `CircleCheck`; expired `CircleMinus`; resolving `Hourglass`; external link `ArrowUpRight`; copy `Copy`; close `X`; back `ArrowLeft`.

**Micro-interactions:**
| Interaction | Behaviour |
|---|---|
| Button press | Scale 0.98 + `accent-press`, `dur-fast` |
| Quote refresh | Numbers cross-fade `dur-base`; no bouncing counters |
| Cushion meter "near" | One 400 ms pulse of the strike marker when distance < 2%; never loops |
| Sheet | Slides up `dur-sheet`; overlay fades |
| Success (S-06) | Check icon draws in 300 ms; no confetti |

---

## 6. Component library

Global = used on many screens · Page = one screen · Feature = holds product logic display (full spec in [Part D — Component specification](#part-d--component-specification)) · Utility = invisible helpers.

| ID | Component | Type | Variants | States | Key rules |
|---|---|---|---|---|---|
| C-01 | Button | Global | primary (accent), secondary (surface-2), tertiary/ghost (text), destructive (danger outline) · sizes `md` 48 px, `sm` 40 px | default, hover, pressed, focus, disabled, loading | Label = specific action ("Review cover", not "Continue"); loading shows spinner + verb ("Confirming…"); disabled shows reason below |
| C-02 | Chip | Global | choice (single select), filter | default, selected, unavailable (dashed `border-strong` + "new market"), disabled, focus | Min height 44 px; group uses `radiogroup` |
| C-03 | PositionCard | Feature | long / short · covered / not covered | default, loading, stale | → Part D |
| C-04 | CoverCard | Feature | open, touched, ready, redeemed, expired, resolving | — | → Part D |
| C-05 | StatusBadge | Global | live, touched, ready, redeemed, expired, resolving, new market | — | Icon + word, never colour alone |
| C-06 | QuoteBreakdown | Feature | normal, refreshing, expired, unavailable | — | → Part D |
| C-07 | CushionMeter | Feature | long / short | normal, near, touched, no-data | → Part D |
| C-08 | StrikeStepper | Feature | — | default, at-limit, warning (gap > 3% or wrong side) | → Part D |
| C-09 | Countdown | Global | long (h m), short (mm:ss), ended | — | Updates every second visually; screen readers get updates only every minute |
| C-10 | BottomSheet / Modal | Global | sheet (< 768), modal 480 px (≥ 768) | open, closing | Drag handle **and** visible close button; Esc closes; focus trapped |
| C-11 | Toast | Global | info, success, error | — | Auto-dismiss 4 s (errors 8 s), pausable, never the only place an error appears |
| C-12 | Banner | Global | offline (warn), wrong network (danger), buying paused (warn), resolving late (info) | — | Sits under the header, pushes content down, not dismissible while true |
| C-13 | StatTile | Page | — | loading, value, zero | Label + `figure-lg` |
| C-14 | ProofRow | Page | text, mono, link | copied | Copy + explorer link |
| C-15 | TabBar / TopBar | Global | tab bar (< 768), top bar (≥ 768) | active item | 4 items: Positions, Covers, Stats, More |
| C-16 | FieldInput | Global | number with unit suffix | default, focus, error, disabled | Label above, helper below, error replaces helper, `inputmode="decimal"` |
| C-17 | TxStatus | Feature | pending, success, failure | — | → Part D |
| C-18 | ReviewSheet | Feature | first-time (with disclosure), returning | — | → Part D |
| C-19 | LengthPicker | Feature | — | per chip: available, new market, disabled | → Part D |
| C-20 | Checkbox | Global | — | unchecked, checked, focus, error | 24 px box inside 44 px hit area; label clickable |
| C-21 | Skeleton | Utility | line, block, card | — | `surface-2` with 1.2 s shimmer (off under reduced motion) |
| C-22 | AddressChip | Global | — | default, copied | Formatting §4; opens wallet menu in header |
| C-23 | EmptyState | Global | positions, covers, stats | — | Title, one line, max two actions; no illustration |
| C-24 | StickyActionBar | Global | — | default, hidden (landscape) | Holds the one primary button above the tab bar |

**Not used (and why):** tables (data is shown as cards on mobile; stats use tiles), sidebars (4 destinations don't need one), tooltips (hover doesn't exist on phones — use helper text), dropdowns/selects (chips are faster for ≤ 7 options), tabs (tab bar covers it).

---

## 7. System states

| State | Visual | Where defined |
|---|---|---|
| Loading | C-21 skeletons shaped like the final content; no spinners on lists | All data views |
| Empty | C-23 with next step | S-03, S-07, S-10 |
| Error | Inline message near the cause + C-11 toast for transient errors | [UX Writing §5](#5-errors) |
| Success | Inline confirmation or S-06 | S-06, S-08 |
| Offline | C-12 offline banner; data greyed with "Last updated 2 min ago" | Global |
| Wrong network | C-12 danger banner; actions disabled | Global |
| Buying paused | C-12 warn banner; buy actions disabled; redeem still works | S-04, S-05 |
| Opening market | C-19 chip shows spinner + "Opening market… ~30 s"; quote area shows skeleton | S-04 |
| In-app browser | Same UI; no pop-ups or new tabs — explorer links open in the same tab with a back button | Global |

---

## 8. Consistency rules

1. Use library components; new visual patterns need a new `C-` entry here first.
2. Amber = the one primary action + covered zone + focus. Nothing else.
3. Status colours only for status.
4. Every number through the formatter (§4) and in Geist Mono.
5. Sentence case everywhere; no all-caps labels.
6. All copy comes from [UX Writing](#part-e--ux-writing) keys; no hard-coded strings in components.
7. Spacing only from `space-*`; radius only from `radius-*`.
8. If implementation needs a deviation, propose it (`BUILD.md` Part B, Step 1) and update this file in the same commit.

---

# Part C — UI specification

> Source: formerly `DESIGN.md Part C`

> Owner: Senior UI designer + responsive design specialist · Status: v1.0 (Nov 17, 2026)
> Related: [02 UX](PRODUCT.md#part-b--ux-design) (flows, screen IDs) · [03 Design System](#part-b--design-system) (tokens, `C-` components) · [Component Spec](#part-d--component-specification) · [UX Writing](#part-e--ux-writing) (all copy keys) · [Accessibility](#part-f--accessibility-wcag-22-aa) · [04 SRS](PRODUCT.md#part-c--software-requirements-srs) (rules, errors) · [TDD §9](TDD.md#9-frontend-architecture) (routes)
>
> Copy is referenced by key (e.g. `builder.review`). Exact text lives in Part E (UX writing). Wireframes are low-fidelity at 375 px.

---


---

## 0. Global frame

| Area | < 768 px | ≥ 768 px |
|---|---|---|
| Header (64 px) | Back arrow or wordmark · title · C-22 address chip (or "Connect") | Wordmark · nav items · address chip |
| Banners | C-12 under header, full width | Same, inside container |
| Content | Scrolls; bottom padding = tab bar + action bar + safe area | Centred container ([03 §3](#3-layout-grid-and-breakpoints)) |
| Primary action | C-24 sticky action bar above tab bar | Inline at end of the relevant card |
| Navigation | C-15 tab bar: Positions · Covers · Stats · More | Top bar, same 4 items |

**Header actions (all screens)**

| Element | Label / name | Does | Processing | Success | Failure |
|---|---|---|---|---|---|
| Wordmark | "Cushn home" | Navigates to `/` (or `/positions` if connected) | — | Page loads | — |
| Connect | `nav.connect` | Opens S-02 | — | Sheet opens | — |
| Address chip | `nav.walletMenu` | Opens menu: Copy address · View on explorer · Disconnect | — | — | — |
| Disconnect | `nav.disconnect` | Disconnects wallet, returns to S-01 | — | Toast `toast.disconnected` | — |

---

## S-01 Landing
`/` · Visitor · Goal: understand Cushn in 5 seconds and decide to connect.

**Layout:** hero (headline, sub-line, primary CTA, secondary link, cushion meter illustration with a live SOL example) → live stats (3 C-13 tiles) → **Dec 7:** kicker, plainer headline and sub-line, an example card (pay $8.16, get $100 if SOL touches $66), a hint under the CTA, then “Is this for you?” and “What you need to try it” cards → how it works (3 numbered steps) → where the money comes from (3 points + link to the S-13 example; added Dec 4) → latest resolutions (up to 5 C-14 rows) → risks link → footer (links: How it works, Stats, GitHub, X).

```
┌───────────────────────────────┐
│ ◖cushn                 [Connect]│
│ Liquidation cover             │  display
│ for Solana perps.             │
│ Pay a little. Keep your margin│  body, text-muted
│ if the wick comes.            │
│ [====== live cushion meter ===]│  C-07 demo (live SOL price)
│ [  Connect wallet  ]          │  C-01 primary
│  How it works →               │  C-01 tertiary
│ ┌──────┐┌──────┐┌──────┐      │
│ │Users ││Covers││Paid  │      │  C-13
│ └──────┘└──────┘└──────┘      │
│ ① Connect ② Pick cover ③ Get │
│   USDC if price touches       │
│ Latest resolutions            │
│ SOL<143.50 · YES · Proof →    │  C-14
└───────────────────────────────┘
```

| Action | Label | Does | Processing | Success | Failure |
|---|---|---|---|---|---|
| Primary | `landing.cta` | Opens S-02 | — | Sheet opens | — |
| Secondary | `landing.howItWorks` | Navigates to S-13 | — | — | — |
| Open in Solflare (mobile, not inside a wallet browser) | `landing.openInSolflare` | Opens `https://solflare.com/ul/v1/browse/<cushn-url>?ref=<cushn-origin>` (F-18) | — | Solflare opens Cushn in its browser | Solflare not installed → app store page (handled by Solflare's link) |
| Resolution row | "Proof for {market}" | Navigates to S-09 | — | — | 404 → S-09 not-found state |
| Stats tile | — | Not interactive | — | — | — |

| State | Behaviour |
|---|---|
| Loading | Hero renders immediately (static); tiles and rows show C-21 skeletons |
| Empty | Tiles show `0`; resolutions list shows `landing.noResolutions` |
| Error | Tiles/rows replaced by `error.statsUnavailable` + Retry; hero still works |
| Connected visitor | Primary becomes `landing.goToPositions` → `/positions` |

**Responsive:** < 480 tiles in a horizontal 3-up row with small labels; ≥ 480 3-up larger; ≥ 1200 hero left (text) + right (meter), stats under.
**A11y:** headline is the page `h1`; demo meter has a text alternative ("Example: SOL at $150, covered at $143.50"); stats tiles are a `dl`.

---

## S-02 Connect wallet
C-10 sheet · Visitor · Goal: connect a wallet safely.

```
┌───────────────────────────────┐
│            ───            [×] │
│ Connect a wallet              │
│ Cushn only reads your         │
│ positions. You approve every  │
│ trade yourself.               │
│ [ Phantom            ]        │
│ [ Solflare           ]        │
│ [ Backpack           ]        │
│ [ Use mobile wallet  ]        │  Android only (MWA)
│ New to wallets? Get Phantom ↗ │
└───────────────────────────────┘
```

| Action | Label | Does | Processing | Success | Failure |
|---|---|---|---|---|---|
| Wallet row | Wallet name | Calls wallet adapter `connect` | Row shows spinner + `connect.waiting` | Sheet closes → S-03 | Rejected → toast `error.E-01` (connect version), sheet stays · Not installed → row shows `connect.notInstalled` with install link |
| Open in Phantom / Open in Solflare *(added Dec 3)* | `connect.openInPhantom` · `connect.openInSolflare` | Phone browser with no wallet only: reopens this page in that wallet's browser (TDD §13.6 deeplinks), under `connect.openInWallet` | — | Wallet opens Cushn in its browser | Wallet not installed → app store page (handled by the wallet's link) |
| Close | × (`common.close`) | Closes sheet | — | — | — |

Only installed wallets show first; others listed under "Other wallets". Inside a wallet's in-app browser, that wallet connects automatically (one tap).
**States:** wrong network after connect → close sheet, show C-12 `banner.wrongNetwork` on S-03 **only when a mismatch is detected** (wallets don't report their cluster; see PRODUCT UF-01 note, Dec 2). While on devnet the sheet and app header show `network.devnetNote`. No wallet installed → `connect.noWallets`; on a phone browser also `connect.openInWallet` + Open in Phantom (primary) / Open in Solflare.
**Responsive:** sheet < 768; 480 px modal ≥ 768. **A11y:** focus moves to the title; Esc closes; rows are buttons with wallet names.

---

## S-03 Positions
`/positions` · Trader · Goal: see positions and start cover.

```
┌───────────────────────────────┐
│ Positions          7xQa…9fA2 ▾│
│ ┌───────────────────────────┐ │
│ │ SOL · Long 20x · Jupiter  │ │  C-03
│ │ Entry $150.00 Size $2,000 │ │
│ │ Liq   $143.20 · 4.5% away │ │
│ │ Not covered               │ │
│ │ [ Cover this · from $6 ]  │ │
│ └───────────────────────────┘ │
│ ┌───────────────────────────┐ │
│ │ BTC · Long 5x · Jupiter   │ │
│ │ Liq $81,400 · 18% away    │ │
│ │ ● Covered · ends Mon 1:00 AM│
│ └───────────────────────────┘ │
│ No position here? Cover manually →│
├───────────────────────────────┤
│ ◉Positions ○Covers ○Stats ○More│
└───────────────────────────────┘
```

| Action | Label | Does | Processing | Success | Failure |
|---|---|---|---|---|---|
| Cover | `positions.cover` (with "from $X" estimate) | Navigates to S-04 with position params | — | Builder opens prefilled | Position closed meanwhile → E-08 on S-04 |
| Covered line | `positions.coveredUntil` | Navigates to S-08 | — | — | — |
| Manual link | `positions.coverManually` | Navigates to S-11 | — | — | — |
| Pull to refresh / Refresh button (≥ 768) | `common.refresh` | Re-reads positions | Spinner in header | List updates, "Updated just now" | E-10 banner, list greyed with last update time |

| State | Behaviour |
|---|---|
| Loading | 2 C-21 card skeletons |
| Empty | C-23 `positions.empty` with buttons `positions.openJupiter` (external, same tab) and `positions.coverManually` |
| Error | `error.positionsUnavailable` + Retry; manual cover link still shown |
| Stale (> 60 s) | `positions.updatedAgo` in muted text |

Sort: not-covered first, then by distance to liquidation (closest first). Distance < 5% shows the `warn` "x% away" text.
**Responsive:** ≥ 1200 list in left column; selecting a card opens S-04 in the right column without leaving the page.
**A11y:** each card is an `article` with heading "SOL long 20x"; distance announced as text, not colour.

---

## S-04 Cover builder
`/cover/new` · Trader · Goal: choose cover and see the exact cost.

```
┌───────────────────────────────┐
│ ←  Cover SOL long             │
│ Liq $143.20 · Margin $100     │
│ [=====C-07 cushion meter=====]│
│ $6.50 (4.3%) until cover pays │
│ Cover length                  │  C-19
│ (5m)(15m)[1h](4h)(24h)(7d)(30d)│ ← scrolls; dashed = new market
│ Ends today 5:00 PM            │
│ Strike                        │  C-08
│ [ − ]   $143.50   [ + ]       │
│ Best match · 0.2% from your liq│
│ How much you get back         │  C-02
│ (50%) (75%) [100%]            │
│ ┌───────────────────────────┐ │  C-06
│ │ You pay          $6.12    │ │
│ │ Paid if hit      $100.00  │ │
│ │ Fee (2%)         $0.12    │ │
│ │ Paid out at      5:00 PM  │ │
│ └───────────────────────────┘ │
│ New price in 4s               │
├───────────────────────────────┤
│ [        Review cover       ] │  C-24 sticky
└───────────────────────────────┘
```

| Action | Label | Does | Processing | Success | Failure |
|---|---|---|---|---|---|
| Back | ← `common.back` | Returns to S-03 (keeps choices 10 min) | — | — | — |
| Length chip | e.g. "1 hour" | Selects length; recomputes end time (BR-05), market status, quote | Quote area cross-fades | New quote | No market & cap reached → chip disabled with `builder.capReached` |
| Strike − / + | `builder.strikeDown` / `builder.strikeUp` | Moves one grid step (BR-03) | Quote refresh | New quote + gap | At 0.5%-from-price limit → button disabled with reason |
| Coverage chip | "50%" / "75%" / "100%" | Recomputes tokens (BR-04) | Quote refresh | New quote | Over cap → E-13 note, amount reduced |
| Open market | `builder.openMarket` (shown instead of Review when market doesn't exist) | Signs a message → `POST /markets/request` | Chip + quote show `builder.opening` (~30 s) | Quote appears; button becomes Review | E-09 with list of nearest open markets (each tappable) · E-12 countdown · wallet message rejected → E-01 |
| Review | `builder.review` | Validates V-01–V-09 → opens S-13 disclosure (first time) or S-05 | — | Sheet opens | Validation errors shown inline under the cause; button disabled with reason |
| Gap warning continue | `builder.gapContinue` (only when gap > 3% or strike beyond liq) | Acknowledges warning (BR-15) | — | Review enabled | — |

| State | Behaviour |
|---|---|
| Loading | Header + meter render from position; quote area skeleton |
| Quote refreshing | Numbers cross-fade; countdown "New price in Ns" |
| Quote expired (> 15 s) | Quote dims; primary becomes `builder.refreshQuote` |
| Market opening | Skeleton in quote, `builder.opening` with elapsed time |
| Buying paused | C-12 banner; all actions except back disabled |
| Error (pool unreachable) | `error.quoteUnavailable` + retry every 5 s |

**Responsive:** < 375 chips scroll with fade; ≥ 1200 builder sits in the right column next to positions; landscape: action bar inline.
**A11y:** length chips = `radiogroup` "Cover length"; strike stepper buttons have names including the value they'll move to; quote is `aria-live="polite"` and only announces when the user changes a choice (not every 5 s refresh).

---

## S-05 Review & confirm
C-18 sheet · Trader · Goal: check and sign.

```
┌───────────────────────────────┐
│            ───            [×] │
│ Review your cover             │
│ SOL touches $143.50 before    │
│ 5:00 PM today (16:00 UTC)     │
│ You pay            $6.12 USDC │
│ Paid if hit      $100.00 USDC │
│ Network fee        ~0.00002 SOL│
│ Paid out at expiry, not when  │
│ price touches.                │
│ ☐ I understand the risks (first time)│  C-20
│ [      Confirm in wallet    ] │
└───────────────────────────────┘
```

| Action | Label | Does | Processing | Success | Failure |
|---|---|---|---|---|---|
| Risk checkbox | `review.disclosureCheck` + link "Read the risks" → S-13 | Enables confirm | — | — | — |
| Confirm | `review.confirm` | Re-validates; re-quotes if > 15 s; builds tx; opens wallet | Button loading `review.waitingWallet`; sheet can't be dismissed while the wallet is open | Opens S-06 pending | E-01 rejected (stay), E-02/E-04 balance (stay, shortfall shown), E-05 price changed (new price, confirm again), E-06 market closed (back to S-04) |
| Close | × | Back to S-04 | — | — | Disabled while waiting for wallet |

Double-tap protection: confirm is disabled from first tap until the wallet returns.
**Built Feature 10 (Dec 2):** "Read the risks" expands the S-13 risks/FAQ **inside the sheet** instead of navigating away (navigating would lose the builder's choices and the sheet; same text, same-tab rule kept). `/how-it-works` (S-13) also exists as a page. The disclosure is remembered per wallet on this device.
**Responsive/A11y:** as C-10; checkbox label is the full sentence.

---

## S-06 Transaction status
C-17 full-screen overlay · Goal: know if it worked.

| Variant | Content | Actions |
|---|---|---|
| Pending | Spinner, `tx.pending`, explorer link | None (can't close until confirmed or 60 s) |
| Success (buy) | Check, `tx.successBuy` with strike + end time | `tx.viewCover` → S-08 · `tx.done` → S-03 |
| Success (redeem) | Check, `tx.successRedeem` with amount | `tx.viewProof` → S-09 · `tx.done` → S-07 |
| Failure | ×, `tx.fail` (says no funds moved) | `tx.tryAgain` → S-05 with fresh quote · `common.back` → S-04 |
| Timeout (> 60 s) | `tx.slow` + explorer link | `tx.checkAgain` (re-checks signature) · `tx.done` |

Page refresh during pending: S-06 restores from the stored signature and re-checks status.
**A11y:** status text is an `aria-live="assertive"` region; focus moves to the heading on each state change.

---

## S-07 My covers
`/covers` · Trader · Goal: see what's covered and what can be redeemed.

Sections in order: **Ready to redeem** · **Touched** · **Active** · **Past** (collapsed, last 20).

| Action | Label | Does | Processing | Success | Failure |
|---|---|---|---|---|---|
| Card | Cover summary | Navigates to S-08 | — | — | — |
| Redeem (on ready cards) | `covers.redeem` with amount | Builds redeem tx → wallet | Loading on button | S-06 success (redeem) | E-01, E-07 |
| Show past | `covers.showPast` | Expands section | — | — | — |

| State | Behaviour |
|---|---|
| Loading | 3 skeleton cards |
| Empty | C-23 `covers.empty` + `covers.goToPositions` |
| Error | `error.coversUnavailable` + Retry |
| Just bought (indexer lag) | New cover shown immediately from the confirmed tx with `covers.syncing` until indexed |

**Responsive:** ≥ 1200 list left, S-08 detail right. **A11y:** section headings `h2` with counts.

---

## S-08 Cover detail
`/covers/[market]` · Trader · Goal: track one cover; redeem.

```
┌───────────────────────────────┐
│ ←  SOL below $143.50   ● Live │
│ [=====C-07 cushion meter=====]│
│ Ends in 42:10                 │  C-09
│ 5:00 PM today (16:00 UTC)     │
│ Your cover   100 = $100 if hit│
│ You paid     $6.12 · fee $0.12│
│ Bought       4:00 PM · 4kPa…Q2 ↗│
│ How this resolves             │
│ Pyth SOL/USD at or below      │
│ $143.50 before the end → YES. │
│ [ View proof ]                │
│ [ Redeem $100 ] (when ready)  │
└───────────────────────────────┘
```

| Status | Badge | Primary action |
|---|---|---|
| Live | ● Live | `cover.shareBlink` (secondary, outlined; shares `<origin>/blink/<market>` (S-14) with the phone's share sheet, else copies it; hint `cover.shareBlinkHint` under it). Added Dec 3, Feature 22 |
| Touched | ⚡ Touched — `cover.touched` with time to payout | None |
| Resolving | ⏳ Resolving | None; `cover.resolving` |
| Ready | ✓ Ready | `covers.redeem` (as S-07) |
| Redeemed | ✓ Redeemed | `tx.viewProof` |
| Expired | – Expired — `cover.expired` | `tx.viewProof` |

**States:** loading skeleton; not found → `error.coverNotFound` + back to S-07; resolver late → C-12 `banner.resolvingLate`.
**A11y:** meter text alternative updates at most once a minute.

---

## S-09 Market proof
`/proof/[market]` · Anyone · Goal: verify a resolution.

Rows (C-14): market question · status · rule (plain words) · touch price ± confidence · touch time (local + UTC) · Pyth feed ID (copy) · resolve tx (explorer) · market address (explorer) · creator (Cushn authority, explorer).

| State | Behaviour |
|---|---|
| Live | `proof.live` — "No result yet; this page fills in when the market ends" |
| Touched, not resolved | Touch evidence shown + `proof.awaitingResolution` |
| Resolved YES / NO | Full rows; NO shows `proof.noTouch` |
| Not found | `error.proofNotFound` |

Actions: copy buttons (C-14), explorer links (same tab in wallet browsers), `proof.share` (copies page URL; toast `toast.copied`).
**Responsive:** rows stack label-over-value < 480; two columns ≥ 480. **A11y:** rows as `dl`.

---

## S-10 Stats
`/stats` · Anyone · Goal: see real traction.

Tiles (C-13): users · covers · volume · fees · paid out. Note under tiles: `stats.excludesCushn` ("Excludes Cushn's own wallets"). Then **Cushn's money** (Feature 23, F-21, added Dec 4): three tiles (1 column < 640, 3 in a row above) with a small line under each: Seeded · Could still pay out · Back to Cushn, and `stats.reservesNote` under them. Then **Open for cover now** (Feature 25, F-23): up to 10 cards (1 column, 2 from 768 px) with the market title, a pulsing dot + countdown, what traders hold, and a `stats.liveGet` link to S-14; `stats.liveEmpty` when none. Then "Recent resolutions" (C-14 rows → S-09). "Last updated" time. *("Claimed back" in the BUILD spec is shown as "Back to Cushn": "claim" is a banned interface word, Part E §1 rule 6.)*

| State | Behaviour |
|---|---|
| Loading | Tile skeletons |
| Zero | Tiles show 0; `stats.empty` |
| Error | Cached values + `stats.stale` with time, or `error.statsUnavailable` |

**Responsive:** 2 × 3 grid < 768; 5 in a row ≥ 1200.

---

## S-11 Manual cover
`/cover/manual` · Trader · Goal: cover a position Cushn can't see.

| Field | Type | Rules (V-10, V-11) | Error key |
|---|---|---|---|
| Asset | C-02 chips SOL / ETH / BTC | Required | `manual.errorAsset` |
| Side | C-02 chips Long / Short | Required | `manual.errorSide` |
| Liquidation price | C-16, `$` prefix, decimal | > 0; long: below current price; short: above; within 50% of price | `manual.errorLiqSide`, `manual.errorLiqRange`, `manual.errorNumber` |
| Your margin | C-16, `$` prefix, help `manual.marginHelp` | 1 – 10,000 | `manual.errorMargin` |

Current price shown under the asset chips. Validation runs on blur and on submit; spaces trimmed; commas accepted as thousands separators; letters rejected.

| Action | Label | Does | Processing | Success | Failure |
|---|---|---|---|---|---|
| Continue | `manual.continue` | Validates → S-04 with values | — | Builder opens | Errors inline; focus moves to first invalid field |
| Back | ← | S-03 | — | — | — |

---

## S-12 Alerts & settings
`/settings` · Trader.

| Row | Control | Does | Processing | Success | Failure |
|---|---|---|---|---|---|
| Telegram alerts | `settings.linkTelegram` / `settings.unlinkTelegram` | Sign message → `POST /alerts/link-code` → opens Telegram deep link; unlink signs → `POST /alerts/unlink` | Button loading; `settings.waiting` while in Telegram (status re-checked every 3 s) | `settings.linked` / `settings.unlinked` | E-01 / E-12 / `error.generic`; `settings.unavailable` when the worker has no bot |
| Slippage | C-02 chips 0.5% · 1% · 3% | Saves to browser (DS-5) | — | Toast `toast.saved` | — |
| Theme | Shows "Dark" (light later) | — | — | — | — |
| Clear saved choices | `settings.clearLocal` | Clears DS-5 (disclosure, builder memory) | — | Toast | — |
| How it works | `settings.howItWorks` | Link to S-13 | — | — | — |

**Built Feature 20 (Dec 3):** the Telegram row and the How it works link. Slippage, theme and clear-saved-choices rows are not built yet (Benjamin, Dec 3: leave them out for now).

---

## S-13 How it works & risks
`/how-it-works` · Anyone. Sections: three steps · worked example (from [TDD §2](TDD.md#2-project-summary-and-understanding)); **built Dec 4 as "Where the money comes from"** (`#money`): the 3 points, a table of 100 covers at $0.08 with a $500 seed (touched / not touched), "So who pays a win?", the basis note and a link to S-10 · **Risks** (payout at expiry; basis gap; Cushn resolves markets — see proofs; pm-AMM unaudited; caps) · FAQ (6 questions from UX_WRITING §8) · `howItWorks.backToApp`.
When opened from S-04 for first-time disclosure, it shows a sticky `review.disclosureAccept` button that returns to S-05 with the box checked.

---

## 14. Responsive summary

| Screen | < 480 | 480–767 | 768–1199 | ≥ 1200 | Landscape phone |
|---|---|---|---|---|---|
| S-01 | Stacked, 3 small tiles | 3 tiles | Centred 640 | Hero 2 columns | Meter hidden, CTA inline |
| S-03 | Cards full width | Same | Centred | List left + S-04 right | Tab bar hides on scroll |
| S-04 | Chip row scrolls; sticky CTA | Chips fit | Centred, CTA inline | Right column | CTA inline |
| S-05 | Bottom sheet | Bottom sheet | 480 modal | 480 modal | Full-height scroll sheet |
| S-06 | Full screen | Full screen | Centred card | Centred card | Same |
| S-07/S-08 | Stacked | Same | Centred | List + detail | — |
| S-09 | Label over value | 2 columns | 2 columns | 2 columns, max 720 | — |
| S-10 | 2×3 tiles | 2×3 | 3+2 | 5 in a row | — |
| S-11 | Full-width fields | Same | Max 480 form | Max 480 form | Keyboard doesn't cover the Continue button (scrolls into view) |

Viewports to test are listed in [Part G §2](#2-test-matrix).

---

# Part D — Component specification

> Source: formerly `DESIGN.md Part D`

> Owner: Frontend design engineer · Status: v1.0 (Nov 17, 2026)
> Related: [03 Design System §6](#6-component-library) (all `C-` IDs, basic components) · [UI Spec](#part-c--ui-specification) · [04 SRS](PRODUCT.md#part-c--software-requirements-srs) · [UX Writing](#part-e--ux-writing) · [Accessibility](#part-f--accessibility-wcag-22-aa)
>
> Only the components that display money or drive the main journey are specified here. Simple components (buttons, chips, inputs…) are fully defined in the design system.
> All maths comes from `packages/core`; components only display. All text comes from Part E (UX writing) keys.

| ID | Component | Type | Used on |
|---|---|---|---|
| C-03 | PositionCard | Feature | S-03 |
| C-04 | CoverCard | Feature | S-07 |
| C-06 | QuoteBreakdown | Feature | S-04, S-05 |
| C-07 | CushionMeter | Feature | S-01 (demo), S-04, S-08 |
| C-08 | StrikeStepper | Feature | S-04 |
| C-17 | TxStatus | Feature | S-06 |
| C-18 | ReviewSheet | Feature | S-05 |
| C-19 | LengthPicker | Feature | S-04 |

Shared types (from `packages/core` / `perps-adapter`):

```ts
type Asset = 'SOL' | 'ETH' | 'BTC';
type Side = 'long' | 'short';
type Usd = bigint;                 // USDC base units (6 dp) — never floats
type Price = bigint;               // price × 1e6

interface Quote {
  costUsd: Usd; feeUsd: Usd; payoutUsd: Usd; tokens: number;
  endTs: number; gapPct: number; expiresAt: number; marketPubkey?: string;
}
```

---

## C-03 PositionCard

| | |
|---|---|
| Purpose | Show one perp position and the way into cover |
| Props | `position: PerpPosition`, `cover?: { marketPubkey, endTs }`, `estimateUsd?: Usd`, `onCover()`, `onOpenCover()` |
| Shows | Asset · side · leverage · venue; entry, size; liq price + distance; covered status |
| States | default · covered · loading (skeleton) · stale (muted "updated Xs ago") · closed (if position disappears on refresh: removed with toast) |
| Behaviour | Distance < 5% → distance text in `warn`; primary button only when not covered |
| Validation | Hides card if liq price can't be computed; logs it |
| A11y | `article` with `h3` "SOL long 20x"; button name includes asset ("Cover this SOL long, from $6") |
| Responsive | Full width; ≥ 1200 selected card has `accent` 2 px left border |
| Tests | Renders long/short; covered vs not; distance formatting; button hidden when covered |

## C-04 CoverCard

| | |
|---|---|
| Purpose | Summary of one cover in My covers |
| Props | `cover: { market, asset, direction, strike, endTs, tokens, costUsd, status }`, `onOpen()`, `onRedeem?()` |
| States | open · touched · resolving · ready · redeemed · expired · syncing |
| Behaviour | Ready shows `covers.redeem` button with amount; others show countdown or result line |
| A11y | Status announced as text (C-05); whole card is a link except the redeem button (separate target) |
| Tests | Each status renders the right badge and action; redeem button only on ready |

## C-06 QuoteBreakdown

| | |
|---|---|
| Purpose | The money summary: you pay, paid if hit, fee, paid out at, gap |
| Props | `quote?: Quote`, `state: 'loading' \| 'ready' \| 'refreshing' \| 'expired' \| 'unavailable' \| 'opening'`, `nextRefreshIn?: number` |
| Shows | Cost (`figure-xl`), payout, fee "(2%)", payout time (local), gap row with C-08 wording |
| Behaviour | Cross-fade on change; expired ~~dims to 50%~~ **switches every row to `text-faint` and strikes through the cost** (changed Dec 2: 50% opacity gave 2.67:1 contrast and failed A-01; `text-faint` keeps 5.2:1) and shows `builder.quoteExpired`; opening shows skeleton + `builder.opening` |
| Validation | Never shows a cost without a fee row; never shows a stale quote as current |
| A11y | `aria-live="polite"` region updated only on user-driven changes; figures have full spoken labels ("You pay 6 dollars 12 cents") |
| Tests | Fee = 2% of cost leg displayed; expired state after 15 s; no flicker on identical refresh |

## C-07 CushionMeter (signature element)

```
  Liq $143.20  Strike $143.50          Now $150.00
       ▼            ▼                        ▼
 ──────┼────────────┼████████████████████████●──────
       danger       accent  (covered zone)     text
            "$6.50 (4.3%) until cover pays"
```

| | |
|---|---|
| Purpose | Show at a glance how close price is to the strike and liquidation |
| Props | `side: Side`, `price: Price`, `strike: Price`, `liq?: Price`, `status?: 'live' \| 'touched' \| 'ended'`, `demo?: boolean` |
| Scale | Window from min(strike, liq) − 2% to price + 2% (long; mirrored for short) so all markers are visible |
| States | normal · near (< 2% from strike: single pulse) · touched (covered zone fills to strike, `warn` marker) · no-data (track only + "Price unavailable") |
| Behaviour | Price updates at most every 2 s (smooth 200 ms move); caption formats per [03 §4](#4-formatting-rules-numbers-money-time-addresses) |
| A11y | `role="img"` with `aria-label` built from the caption ("SOL at $150.00. Cover pays at $143.50, 4.3% away. Liquidation at $143.20"); not focusable |
| Responsive | Fills container; labels collapse to markers + caption only below 340 px |
| Tests | Long/short mirroring; markers ordered correctly; caption maths; touched state; no-data state |

## C-08 StrikeStepper

| | |
|---|---|
| Purpose | Pick a strike on the grid (BR-03) |
| Props | `asset`, `side`, `value: Price`, `liq: Price`, `price: Price`, `onChange(next)`, `existingMarkets: Price[]` |
| Behaviour | − / + move one grid step (SOL $0.50 · ETH $5 · BTC $50). Default = suggested strike. Tag under value: `builder.bestMatch` / `builder.openMarketTag` (market exists) / `builder.newMarketTag` |
| Limits | Can't move within 0.5% of current price (button disabled + `builder.tooClose`) |
| Warning | Gap > 3% or strike beyond liq → `warn` text `builder.gapWarn`, requires `builder.gapContinue` |
| A11y | Group label "Strike"; buttons named "Lower strike to $143.00" / "Raise strike to $144.00"; value in `aria-live="polite"` |
| Tests | Step sizes per asset; limit at 0.5%; warning thresholds; tags reflect existing markets |

## C-17 TxStatus

| | |
|---|---|
| Purpose | Show the outcome of a buy or redeem transaction |
| Props | `kind: 'buy' \| 'redeem'`, `signature?: string`, `state: 'pending' \| 'success' \| 'failure' \| 'timeout'`, `summary`, `onRetry()`, `onDone()` |
| Behaviour | Polls signature status every 2 s up to 60 s; stores the signature in session storage so a refresh resumes |
| A11y | `aria-live="assertive"`; focus to heading on every state change |
| Tests | Each state; refresh resumes; timeout after 60 s; failure copy says no funds moved |

## C-18 ReviewSheet

| | |
|---|---|
| Purpose | Final check before signing |
| Props | `quote: Quote`, `firstTime: boolean`, `onConfirm()`, `onClose()` |
| Behaviour | Re-checks quote age on confirm (> 15 s → re-quote → E-05 if price changed beyond slippage); disables confirm and close while the wallet is open |
| Validation | First time: confirm disabled until C-20 checkbox ticked |
| A11y | Dialog with title; checkbox label is the full sentence; Esc closes only when not waiting for wallet |
| Tests | Double-tap sends one request; disclosure gating; E-05 path |

## C-19 LengthPicker

| | |
|---|---|
| Purpose | Choose cover length and see the real end time (BR-05) |
| Props | `lengths: Length[]`, `value`, `now`, `marketStatus: Record<Length, 'exists' \| 'new' \| 'capReached'>`, `onChange()` |
| Behaviour | Each chip: label ("1 hour"); below the row: `builder.endsAt` with the mapped expiry; `new` chips dashed; `capReached` chips disabled with reason |
| A11y | `radiogroup` "Cover length"; each chip's name includes its end time ("1 hour, ends 5:00 PM") |
| Responsive | Horizontal scroll with snap < 480; wraps to two rows never |
| Tests | Expiry mapping (e.g. 14:20 + 1h → 16:00); status styles; keyboard arrow navigation |

---

# Part E — UX writing

> Source: formerly `DESIGN.md Part E`

> Owner: UX writer · Status: v1.0 (Nov 17, 2026)
> Related: [Brand Guidelines §2](#2-voice-and-communication) (voice, banned words) · [UI Spec](#part-c--ui-specification) (where each key appears) · [04 SRS §6](PRODUCT.md#6-error-handling-and-system-responses) (error codes and behaviour)
>
> **Home of all interface text.** Components use these keys (e.g. `t('builder.review')`); no hard-coded strings. SRS §6 defines *when* an error happens; this file defines the exact words. If they differ, this file wins for wording.
> `{braces}` are variables, formatted per [03 §4](#4-formatting-rules-numbers-money-time-addresses).

---

## 1. Rules

1. **Name the action.** "Review cover", "Redeem $100" — never "Continue", "Submit", "OK" when a specific verb exists.
2. **Numbers before words.** "You pay $6.12" beats "The cost of your cover will be $6.12".
3. **Say what happens next** and **when**.
4. **Errors:** what happened · whether money moved · what to do. No blame, no codes in the main text.
5. **Sentence case.** No exclamation marks except none. No emoji in the app.
6. **Banned words:** insurance, insured, policy, premium, claim, guaranteed, risk-free, safe (as a promise), never lose, degen, WAGMI, revolutionary, seamless. See [Brand §2.2](#22-vocabulary).
7. **Max length:** buttons ≤ 24 characters; toasts ≤ 80; error body ≤ 140.

## 2. Product terms (use exactly these)

| Term | Meaning shown to users (S-13 glossary) |
|---|---|
| Cover | What you buy. Pays out if price touches your strike before it ends |
| Strike | The price that triggers your cover |
| Touches / hits | Price reaches the strike at any moment before the end time |
| Ends / end time | When the market closes and is settled |
| Paid if hit | What you receive if it touches: 1 USDC per cover |
| Paid out at | Always the end time, even if price touched earlier |
| Gap | How far the strike is from your liquidation price |
| Proof | The public page showing the price data and transaction behind a result |

---

## 3. Global

| Key | Text |
|---|---|
| `nav.connect` | Connect |
| `nav.walletMenu` | Wallet menu |
| `nav.disconnect` | Disconnect |
| `nav.positions` / `nav.covers` / `nav.stats` / `nav.more` | Positions / Covers / Stats / More |
| `common.back` | Back |
| `common.close` | Close |
| `common.refresh` | Refresh |
| `common.retry` | Try again |
| `common.copy` | Copy |
| `common.viewExplorer` | View on explorer |
| `toast.copied` | Copied |
| `toast.saved` | Saved |
| `toast.disconnected` | Wallet disconnected |
| `banner.offline` | You're offline. Showing the last data we had. |
| `offline.disabled` | You're offline. Reconnect to continue. *(reason under money buttons while offline; added Dec 3)* |
| `banner.wrongNetwork` | Your wallet is on the wrong network. Switch to Solana {cluster} to continue. |
| `banner.buyingPaused` | New cover is paused while we check something. Your existing covers are safe and still pay out. |
| `banner.resolvingLate` | Results are taking longer than usual. Your payout isn't affected. |

## 4. Screens

### S-01 Landing
| Key | Text |
|---|---|
| `hero.kicker` | For leveraged traders on Solana *(Dec 7 plain-words pass)* |
| `hero.title` | Get your margin back if price hits your liquidation level. *(Dec 7 plain-words pass)* |
| `hero.sub` | Cushn is liquidation cover for perps on Phoenix and Jupiter. You pay a small, fixed amount now. If price reaches the level you pick before your cover ends, you get paid in USDC. *(Dec 7 plain-words pass)* |
| `landing.exampleTitle`, `landing.example1`–`4` | Example · You have a SOL long with $100 margin… · You pay $8.16 now… · SOL touches $66 before then: you get $100. · It doesn't: you've spent $8.16… *(Dec 7 plain-words pass)* |
| `landing.ctaHint` | Connect to see your positions and pick cover. Nothing is bought until you confirm in your wallet. *(Dec 7 plain-words pass)* |
| `landing.forYouTitle`, `forYou1`–`3` | Is this for you? · leveraged long or short on Phoenix or Jupiter Perps · worried a wick could liquidate you · rather pay a small, known amount *(Dec 7 plain-words pass)* |
| `landing.needTitle`, `need1`–`3` | What you need to try it · a Solana wallet · free test money (devnet, “Get 1,000 test USDC”, faucet.solana.com) · “Cover manually” if no position *(Dec 7 plain-words pass)* |
| `footer.builtOn` | Built on Solana with pm-AMM markets and Pyth prices. *(the only place the interface names pm-AMM)* |
| `landing.cta` | Connect wallet |
| `landing.goToPositions` | Go to your positions |
| `landing.howItWorks` | How it works |
| `landing.openInSolflare` | Open in Solflare |
| `positions.venuePhoenix` / `positions.venueJupiter` | Phoenix / Jupiter |
| `positions.crossNotSupported` | This cross-margin account has other positions, so its liquidation price depends on all of them. Cover it manually. *(changed Dec 3: single-position cross accounts are now coverable, BR-01)* |
| `positions.crossSingleNote` | Cross margin: this price moves if you open more positions or withdraw cash. *(added Dec 3, under "Not covered" on a coverable cross card)* |
| `landing.step1` / `step2` / `step3` | Connect your wallet · Pick a position, how long to cover it, and how much you want back · Get paid in USDC if price hits your level before the end time *(Dec 7 plain-words pass)* |
| `landing.statsUsers` / `statsCovers` / `statsPaid` | Traders · Covers bought · Paid out |
| `landing.resolutionsTitle` | Latest results |
| `landing.noResolutions` | No results yet. The first ones will show here with their proof. |
| `landing.demoMeterLabel` | Example: SOL at {price}, covered at {strike} |
| ~~`landing.ctaSoon`~~ | *(Removed in Feature 5: Connect works now)* |
| `meter.liq` / `meter.strike` / `meter.now` | Liq · Strike · Now *(C-07 marker labels, added Dec 1)* |
| `footer.github` | GitHub *(added Dec 1)* |
| `footer.home` | Cushn home *(accessible name of the wordmark link, added Dec 1)* |
| `status.live` / `touched` / `ready` / `redeemed` / `expired` / `resolving` / `new` | Live · Touched · Ready · Redeemed · Expired · Resolving · New market *(C-05 badge words from Part C S-08 and Part B C-05, added Dec 2)* |
| `meter.noData` | Price unavailable *(C-07 no-data state, Part D, added Dec 2)* |
| `meter.a11y` | {asset} at {price}. Cover pays at {strike}, {pct} away. *(C-07 screen-reader text, Part D, added Dec 2)* |
| `meter.a11yLiq` | Liquidation at {liq}. *(added Dec 2)* |

### S-02 Connect
| Key | Text |
|---|---|
| `connect.title` | Connect a wallet |
| `connect.body` | Cushn only reads your positions. You approve every trade yourself. |
| `connect.waiting` | Check your wallet… |
| `connect.notInstalled` | Not installed — get {wallet} |
| `connect.mobileWallet` | Use mobile wallet |
| `connect.newToWallets` | New to wallets? Get Phantom *(links to phantom.com/download)* |
| `connect.otherWallets` | Other wallets *(heading, from S-02 text; added Dec 2)* |
| `connect.noWallets` | No Solana wallet found in this browser. *(added Dec 2)* |
| `connect.openInWallet` | On a phone, open Cushn inside your wallet app: *(added Dec 3)* |
| `connect.openInPhantom` | Open in Phantom *(added Dec 3)* |
| `connect.openInSolflare` | Open in Solflare *(added Dec 3)* |
| `network.devnetNote` | Demo on Solana devnet. Test money only. *(shown while markets run on devnet; added Dec 2)* |
| `positions.soon` | Your Phoenix and Jupiter positions will show here in the next build. *(Temporary, Feature 5 only — removed in Feature 6)* |

### S-03 Positions
*(Feature 24, devnet only)* A "Get free test money" card at the top of S-03 when the wallet has no pm-AMM test USDC (`faucet.getUsdc` button) and/or under 0.01 SOL (`faucet.getSol` link); hidden when both are there and always on mainnet. The same button sits under E-02 in S-05, and the SOL link under E-04.
| Key | Text |
|---|---|
| `faucet.cardTitle` | Get free test money |
| `faucet.cardBody` | Cushn runs on devnet for now. Covers are paid in pm-AMM test USDC, and fees in devnet SOL. Both are free. |
| `faucet.getUsdc` | Get 1,000 test USDC |
| `faucet.getting` | Asking the faucet… |
| `faucet.sent` | 1,000 test USDC is on its way. It arrives in a few seconds. |
| `faucet.cooldown` | This wallet already got test USDC in the last hour. Try again later. |
| `faucet.failed` | The test faucet didn't answer. Try again in a minute. |
| `faucet.getSol` | Get devnet SOL for fees (faucet.solana.com, pick Devnet) |
| `positions.title` | Positions |
| `positions.cover` | Cover this · from {amount} |
| `positions.away` | {pct} away |
| `positions.notCovered` | Not covered |
| `positions.coveredUntil` | Covered · ends {time} |
| `positions.coverManually` | No position here? Cover manually |
| `positions.updatedAgo` | Updated {ago} |
| `positions.empty` | No open perps found on Phoenix or Jupiter for this wallet. *(Phoenix added Dec 2, D-10)* |
| `positions.openJupiter` | Open a trade on Jupiter |
| `positions.openPhoenix` | Open a trade on Phoenix *(added Dec 2)* |
| `positions.cardTitle` / `positions.cardTitleCross` | {asset} {side} {leverage}x · {asset} {side} · cross *(C-03 heading, Part D example "SOL long 20x"; added Dec 2)* |
| `positions.entry` / `size` / `liq` | Entry · Size · Liq *(added Dec 2)* |
| `positions.liqEstimate` | estimate *(shown after Jupiter liquidation prices, which are Cushn's estimate; added Dec 2)* |
| `positions.coverThis` / `positions.coverThisA11y` | Cover this · Cover this {asset} {side} *(until quotes exist, the "from {amount}" part of `positions.cover` is left out; added Dec 2)* |
| ~~`positions.coverSoon`~~ | *(Removed in Feature 9, Dec 2)* |
| `builder.buySoon` | Buying arrives in the next build. *(Temporary, Feature 9 only — removed in Feature 10)* |
| `error.badCoverLink` | That cover link isn't valid. Go back to your positions and tap Cover this. *(Added Dec 2: builder opened with a broken or incomplete link)* |
| `positions.venueError` | Couldn't load your {venue} positions. Showing the rest. *(one venue failed; added Dec 2)* |

### S-04 Builder
| Key | Text |
|---|---|
| `builder.title` | Cover {asset} {side} |
| `builder.header` | Liquidation {liq} · Your margin {margin} *(Dec 7 plain-words pass)* |
| `builder.meterCaption` | {amount} ({pct}) until cover pays |
| `builder.lengthLabel` | Cover length |
| `builder.length.5m` … `30d` | 5 min · 15 min · 1 hour · 4 hours · 24 hours · 7 days · 30 days |
| `builder.endsAt` | Ends {time} |
| `builder.strikeLabel` | Strike |
| `builder.strikeDown` | Lower strike to {value} |
| `builder.strikeUp` | Raise strike to {value} |
| `builder.bestMatch` | Best match · {gap} from your liq |
| `builder.openMarketTag` | Open market |
| `builder.newMarketTag` | New market · opens in about 30 seconds |
| `builder.tooClose` | Too close to the current price |
| `builder.gapWarn` | Big gap: price could liquidate you without touching this strike. |
| `builder.beyondLiqWarn` | This strike is past your liquidation price. You could be liquidated before cover pays. |
| `builder.gapContinue` | I understand, continue |
| `builder.coverageLabel` | How much you get back if price hits *(Dec 7 plain-words pass)*; chips read “$100 · 100%” |
| `builder.coverageHint` | Part of your margin. More back costs more. *(Dec 7 plain-words pass)* |
| `builder.summary` | You pay {total} now. If {asset} {falls to/rises to} {strike} before {time}, you get {payout}. If not, you get nothing back. *(Dec 7 plain-words pass)*; first line of C-06 |
| `builder.youPay` | You pay |
| `builder.paidIfHit` | You get if hit *(Dec 7 plain-words pass)* |
| `builder.fee` | Fee (2%) |
| `builder.multiple` | If hit, that pays {x} what you pay. *(Feature 25: under the quote rows; payout ÷ cost rounded down, whole from 10x up, else one decimal)* |
| `builder.payoutAt` | Paid out at |
| `builder.nextPrice` | New price in {s}s |
| `builder.quoteExpired` | This price is out of date. |
| `builder.refreshQuote` | Get a new price |
| `builder.openMarket` | Open market |
| `builder.opening` | Opening market… {s}s |
| `builder.capReached` | No new markets today. Pick an open one. |
| `builder.review` | Review cover |
| `builder.capNote` | Reduced to the {cap} maximum per cover. |

### S-05 Review
| Key | Text |
|---|---|
| `review.title` | Review your cover |
| `review.question` | You get paid if {asset} touches {strike} before {time} *(Dec 7 plain-words pass)* |
| `review.networkFee` | Network fee |
| `review.payoutNote` | Paid out at the end time, not the moment price touches. |
| `review.disclosureCheck` | I understand cover pays after the end time, the market program it uses isn’t audited, and Cushn settles markets using Pyth prices. *(Dec 7 plain-words pass)* |
| `review.readRisks` | Read the risks |
| `review.disclosureAccept` | I understand — back to review |
| `review.confirm` | Confirm in wallet |
| `review.waitingWallet` | Waiting for your wallet… |

### S-06 Transaction
| Key | Text |
|---|---|
| `tx.pending` | Confirming on Solana… |
| `tx.successBuy` | You're covered. {payout} if {asset} hits {strike} before {time}. |
| `tx.successRedeem` | {amount} USDC is in your wallet. |
| `tx.fail` | That didn't go through. No funds moved. |
| `tx.slow` | This is taking longer than usual. Check the explorer, or check again. |
| `tx.viewCover` | View cover |
| `tx.viewProof` | View proof |
| `tx.tryAgain` | Try again |
| `tx.checkAgain` | Check again |
| `tx.done` | Done |

### S-07 / S-08 Covers
| Key | Text |
|---|---|
| `covers.title` | My covers |
| `covers.sectionReady` / `Touched` / `Active` / `Past` | Ready to redeem · Touched · Active · Past |
| `covers.redeem` | Redeem {amount} |
| `covers.showPast` | Show past covers |
| `covers.empty` | No covers yet. |
| `covers.goToPositions` | Cover a position |
| `covers.syncing` | Syncing… |
| `cover.title` | {asset} {below/above} {strike} |
| `cover.endsIn` | Ends in {countdown} *(Feature 25: on live cards, a small pulsing safe-colour dot before it)* |
| `cover.liveNow` | Now {price} · {amount} ({pct}) to the strike *(Feature 25: live cards on S-07, ↘ for down / ↗ for up, warn colour within 2%)* |
| `cover.liveAtStrike` | Now {price} · at the strike |
| `cover.yourCover` | Your cover · {payout} if hit *(Dec 7 plain-words pass)*: no token count |
| `cover.howResolves` | Pays if the Pyth {asset}/USD price is at or {below/above} {strike} before the end. *(Dec 7 plain-words pass)* |
| `cover.touched` | Price touched {strike}. You'll be paid at the end time, in {countdown}. |
| `cover.resolving` | Settling this market. Usually takes a few minutes. |
| `cover.expired` | Ended — price never reached {strike}. |
| `cover.redeemed` | Redeemed {amount} |
| `cover.shareBlink` | Share as Blink *(Feature 22)* |
| `cover.shareBlinkHint` | Anyone with the link can buy this cover from their wallet. |
| `cover.shareBlinkCopied` | Link copied. |
| `cover.shareBlinkFailed` | Couldn't copy the link. Long-press to copy it: {url} |
| `proof.feedManual` | Manual devnet test (not a real price touch) *(Dec 2: label for the devnet-only `dev-touch` test tool)* |

### Blink card (Feature 22, added Dec 3)
**S-14 Blink** · `/blink/[market]` · public (in the app frame, no wallet needed to see it). Cushn's own rendering of the Action: icon + kicker `blink.kicker` + title, description, size radios (each ≥ 44 px), "Other amount" number box (shown only when picked), risk tick box `blink.acceptLabel` + `blink.howItWorks` link, one primary button (the Action's label, or `blink.connect` with no wallet; disabled with `blink.tickFirst` until ticked). Loading: `blink.preparing` → `blink.signing` → `tx.pending`. Success: the Action's message + `tx.viewCover` (→ S-08) + explorer link. Refusal: the Action's message, in danger colour. Disabled card (kill switch, touched, ended): the reason, no form.
UI keys: `blink.kicker` Cushn · liquidation cover · `blink.connect` Connect wallet to buy · `blink.acceptLabel` I understand cover can expire worthless. · `blink.howItWorks` How it works · `blink.tickFirst` Tick the box to confirm you understand the risk. · `blink.preparing` Preparing… · `blink.signing` Approve in your wallet… · `blink.cancelled` You cancelled in your wallet. Nothing was sent. · `blink.failed` Can't prepare the buy right now. Try again in a minute. · `blink.loadFailed` Couldn't load this cover. Check your connection and try again. · `blink.closed` This market is closed to new cover.

The card texts below come from the Action itself (`apps/web/lib/blink.ts`, same voice and banned-word rules), so wallets and Blink clients show the same words.
| Part | Text |
|---|---|
| Title | Cushn cover: {asset} drops to / rises to {strike} |
| Description | Pays $1 per token if {asset} falls to / rises to {strike} or beyond (Pyth price) before {HH:MM} UTC, {Mon D}. If it doesn't, the cover expires and pays nothing. You redeem in Cushn → My covers. *(devnet adds:)* Devnet test market: test USDC only. |
| Size options | ${50/100/250} payout · costs ${cost} ({x}x) (only sizes under the market's cap; multiple added Feature 25) · Other amount (enter below) |
| Custom field | Other payout in $ (1–{cap}) |
| Risk box (required) | I understand cover can expire worthless. How it works: {origin}/how-it-works |
| Button | Buy cover |
| After signing | Cover bought: ${tokens} if {asset} touches {strike} by {time}. See it in Cushn → My covers. |
| Disabled / refused | New cover is paused while we check something. Existing covers are safe and still pay out. · This market just closed to new cover. Open Cushn to pick another. · Price already touched the strike, so this market is closed to new cover. · The price moved more than 1%. Reload the card to see the new price. · Not enough USDC in this wallet for that cover. · Keep at least 0.01 SOL in this wallet for network fees. · Not enough liquidity for that size. Try a smaller payout. · That's over the $1,000 limit per wallet for this market. You can add up to ${left}. · Tick the box to confirm you understand the risk. |

### S-09 Proof
| Key | Text |
|---|---|
| `proof.title` | Market proof |
| `proof.rule` | YES if Pyth {asset}/USD is at or {below/above} {strike} at any moment before {time}, using prices with confidence ≤ 0.5% and age ≤ {age} s. *(age is 90 for Pyth's on-chain accounts, 10 for Hermes — Dec 2, Q-16)* |
| `proof.live` | No result yet. This page fills in when the market ends. |
| `proof.awaitingResolution` | Price touched the strike. The market settles at {time}. |
| `proof.noTouch` | Price never reached the strike before the end. Result: NO. |
| `proof.share` | Copy link |
| `proof.question` / `result` / `touchPrice` / `touchTime` / `feed` / `resolveTx` / `marketAddress` / `createTx` | Market · Result · Touch price · Touch time · Price feed · Resolve transaction · Market address · Created *(row labels, added Dec 2)* |
| `proof.resultYes` | Touched: price reached the strike *(Dec 7 plain-words pass)*; the rule reads “Touched if…”, no-touch reads “Result: not touched.” |
| `proof.feedOnchain` | Pyth {asset}/USD price account on Solana *(links the mainnet account; Dec 2)* |

### S-10 Stats
| Key | Text |
|---|---|
| `stats.title` | Stats |
| `stats.users` / `covers` / `volume` / `fees` / `paid` | Traders · Covers · Volume · Fees · Paid out |
| `stats.excludesCushn` | Counts real traders only. Cushn's own wallets are excluded. |
| `stats.reservesTitle` | Cushn's money *(Feature 23)* |
| `stats.seeded` / `stats.seededSub` | Seeded · into {count} markets |
| `stats.atRisk` / `stats.atRiskSub` | Could still pay out · if every open cover hits · {count} markets |
| `stats.reclaimed` / `stats.reclaimedSub` | Back to Cushn · from {count} settled markets |
| `stats.reservesNote` | Payouts come from each market's own pool on Solana (Cushn's seed plus what traders paid), not from a promise. Every result has a public proof. |
| `stats.empty` | No covers yet. |
| `stats.stale` | Last updated {ago} |
| `stats.liveTitle` / `stats.liveEnds` / `stats.liveHeld` / `stats.liveNone` / `stats.liveGet` | Open for cover now · Ends in {countdown} · {count} covers · {payout} if hit · No covers in this market yet · Get this cover *(Feature 25)* |
| `stats.liveEmpty` | No markets are open right now. A new one opens when a trader needs it. |
| `stats.recentTitle` / `stats.resultYes` / `stats.resultNo` | Recent results · Touched · paid · Not touched *(added Dec 2, Feature 14)* |
| `error.statsUnavailable` | Can't load stats right now. |

### S-11 Manual
| Key | Text |
|---|---|
| `manual.title` | Cover manually |
| `manual.asset` / `side` / `liq` / `margin` | Asset · Side · Liquidation price · Your margin *(Dec 7 plain-words pass)* |
| `manual.marginHelp` | The money you opened this position with. Next, you choose how much of it you want paid back. *(Dec 7 plain-words pass)* |
| `manual.liqHelp` | Find it on your exchange's position screen. |
| `manual.currentPrice` | Current price {price} |
| `manual.continue` | Continue to cover |
| `manual.errorAsset` | Pick an asset. |
| `manual.errorSide` | Pick long or short. |
| `manual.errorNumber` | Enter a number, like 143.20. |
| `manual.errorLiqSide` | For a {side}, liquidation is {below/above} the current price ({price}). |
| `manual.errorLiqRange` | That's more than 50% from the current price. Check the number. |
| `manual.errorMargin` | Enter between $1 and $10,000. |
| `manual.long` / `manual.short` | Long · Short *(side chip labels, added Dec 3)* |
| `manual.errorNoPrice` | Can't check this without the current price. Try again in a moment. *(added Dec 3: V-10 needs the live price)* |
| `manual.below` / `manual.above` | below · above *(fills `{below/above}` in `manual.errorLiqSide`)* |

### S-12 Settings / S-13 How it works
| Key | Text |
|---|---|
| `settings.title` | Settings |
| `settings.linkTelegram` | Get Telegram alerts |
| `settings.unlinkTelegram` | Turn off Telegram alerts |
| `settings.linked` | Telegram alerts are on. |
| `settings.telegramTitle` | Telegram alerts |
| `settings.telegramHint` | Get a message when your cover's price is touched and when it settles. |
| `settings.waiting` | Tap Start in Telegram, then come back here. |
| `settings.unlinked` | Telegram alerts are off. |
| `settings.unavailable` | Telegram alerts aren't available right now. |
| `settings.howItWorks` | How Cushn works and the risks |
| `settings.slippage` | Price tolerance |
| `settings.clearLocal` | Clear saved choices on this device |
| `howItWorks.title` | How Cushn works |
| `howItWorks.risksTitle` | The risks, plainly |
| `howItWorks.backToApp` | Back to Cushn |
| `back.*` (S-15 `/back`, Feature 27) | Back a market · Earn what traders pay by taking the other side of their cover… · How backing works (4 steps: your own wallet, no touch → you get your share, touch → you get back less, collect after the end) · risk line (warn colour) · Markets you can back ($25 / $50 / $100 chips, “Back with $50”) · Markets you backed (You added $X · Running / settling / Collect $Y / Collected) |
| `landing.backTitle` / `backText` / `backLink`, `settings.back`, `money.depositors` | Want to earn instead? card on S-01 · link on S-12 · paragraph on S-13 *(Feature 27)* |
| `builder.exposureNote` / `builder.exposureFull` | Reduced to {room}: Cushn limits how much cover on {asset} {falling/rising} is open at once… · Cushn has sold as much cover on {asset} {dir} as its limits allow right now… *(Feature 26)* |
| `error.exposureFull` | Cushn can only take {room} more of this cover right now… Pick a smaller amount. Nothing was sent. *(Feature 26, code `EXPOSURE_FULL`)* |
| `stats.limitsTitle`, `limitsSide`, `limitsTotal`, `limitsOf`, `limitsNote` | Cushn's limits · {asset} {dir} · All open cover · {open} of {cap} · Open cover is what Cushn would pay if every open cover hit… *(Feature 26: S-10 section with a meter per limit, warn colour from 90%)* |
| `stats.hedgeTitle`, `hedgeIntro`, `hedgeOpen`, `hedgeShort` / `hedgeLong` / `hedgeNone`, `hedgeCost`, `hedgeEmpty`, `hedgeLoading`, `hedgeDevnet` | How Cushn would hedge · why the hedge is on the asset, not USDC · {asset}: {down} if every “falls to” hits · {up} if every “rises to” hits · Short {units} {asset} (about {usd}) · If {asset} moves 5% the other way, this hedge loses about {cost}… · Plan only. On devnet no orders are placed… (warn colour) *(Feature 28: S-10 card per asset under the limits)* |
| `money.hedgeTitle` / `money.hedge` | Can Cushn hedge a crash? · Yes, on the asset, not the stablecoin… $72 → $66 example… plan only on devnet *(Feature 28, S-13)* |
| `money.limitsTitle` / `money.limits` | What stops one crash from draining Cushn? · Limits on open cover… *(Feature 26, S-13)* |
| `money.title` | Where the money comes from *(added Dec 4; S-01 and S-13)* |
| `money.p1` / `p2` / `p3` | You still get liquidated on your exchange… · What you pay goes into that market’s pool, next to the $500 Cushn puts in… · If price touches your strike, the pool pays you $1 per cover after the end time… *(full text in `lib/copy.ts`)* |
| `money.fullExample` | See it with numbers |
| `money.exampleTitle` / `exampleIntro` | Example: 100 covers at $0.08 · A trader with $100 margin buys 100 covers for $8.00, plus the 2% fee… |
| `money.row*`, `money.*Touched` / `*Not` | Table rows: Cushn puts in · Trader pays in · Pool pays the trader · Back to Cushn · For the trader |
| `money.otherSideTitle` / `otherSide` | So who pays a win? · Cushn does, through the pool it funds… |
| `money.basis` / `seeStats` | Pays on the Pyth touch, not the exchange's liquidation · See Cushn's money on Stats… |

---

## 5. Errors

Every message: what happened · money line · next step.

| Code | Key | Text |
|---|---|---|
| E-01 | `error.E-01` | You cancelled in your wallet. Nothing was sent. |
| E-02 | `error.E-02` | You need {need} USDC. You have {have}. Nothing was sent. |
| E-02 (devnet) | `error.E-02devnet` | You need {need} test USDC. You have {have}. Tap “Get 1,000 test USDC”; other devnet USDC doesn’t work here. Nothing was sent. *(Feature 24; Dec 7 plain-words pass)* |
| E-03 | `error.E-03` | Your wallet is on the wrong network. Switch to Solana {cluster}. |
| E-04 | `error.E-04` | Add about 0.01 SOL to pay network fees. Nothing was sent. |
| E-05 | `error.E-05` | The price changed to {new}. Nothing was sent. Confirm the new price? |
| E-06 | `error.E-06` | This market just closed to new cover. Nothing was sent. Pick another strike or length. *(Also shown when price already touched the strike, `MARKET_TOUCHED`, bug 11)* |
| E-07 | `error.E-07` | That didn't go through. No funds moved. Try again. |
| E-08 | `error.E-08` | That position is closed. You can still cover manually. |
| E-09 | `error.E-09` | Couldn't open that market right now. These open markets are close to it: |
| E-09 (none near) | `error.E-09none` | Couldn't open that market right now, and no other markets are open near it. Try again in a minute. |
| E-10 | `error.E-10` | Can't reach the network. Showing the last data we had. |
| E-11 | (field-level, see S-11 keys) | — |
| E-12 | `error.E-12` | Too many requests. Try again in {s}s. |
| E-13 | `builder.capNote` | Reduced to the {cap} maximum per cover. |
| E-14 | `banner.buyingPaused` | (see §3) |
| E-15 | `banner.resolvingLate` | (see §3) |
| E-16 | — | Internal only (admin alert); users see E-15 if it causes a delay |
| — | `error.generic` | Something went wrong on our side. Nothing was sent. Try again in a moment. |
| — | `error.positionsUnavailable` | Can't load your positions right now. |
| — | `error.quoteUnavailable` | Can't get a price right now. Retrying… |
| — | `error.coversUnavailable` | Can't load your covers right now. |
| — | `error.proofNotFound` | There's no Cushn market at this address. *(Added Dec 2, Feature 12; S-09 named the key)* |
| — | `error.coverNotFound` | We couldn't find that cover in this wallet. *(Added Dec 2, Feature 11: S-08 "not found" state named the key but had no text)* |
| — | `error.statsUnavailable` | Stats are unavailable right now. |
| — | `error.coverNotFound` | We couldn't find that cover. |
| — | `error.proofNotFound` | We couldn't find that market. |

## 6. Confirmations
Only one destructive-ish action exists: disconnect. It doesn't need a confirmation dialog (easily undone). Signing always happens in the wallet, which is its own confirmation.

## 7. Telegram alerts
| Event | Text |
|---|---|
| Touched | ⚡ {asset} touched {strike}. Your cover pays {payout} at {time}. Proof: {link} |
| Ready | ✓ Your {asset} cover settled YES. Redeem {payout}: {link} |
| Expired | Your {asset} cover ended without a touch. Proof: {link} |
| Ending soon (24h+ covers only) | Your {asset} cover ends in 1 hour. Price is {pct} from your strike. |

(The only place emoji are used, because Telegram notifications are scanned quickly.)

## 8. FAQ (S-13)
1. **Is this insurance?** No. Cover is a position in a prediction market that pays 1 USDC per cover if price touches your strike before the end time.
2. **When do I get paid?** At the end time, even if price touched earlier. You redeem in My covers.
3. **What if I'm liquidated without the strike being touched?** Cover doesn't pay. That's why the builder shows the gap between your strike and liquidation price.
4. **Who decides the result?** Cushn settles each market from Pyth prices using a fixed rule. Every result has a public proof page.
5. **What are the risks?** The pm-AMM isn't audited, payouts wait until the end time, and Cushn settles markets. Amounts are capped while we're new.
6. **What does it cost?** The price shown when you choose cover, plus a 2% fee and a tiny Solana network fee.

---

# Part F — Accessibility (WCAG 2.2 AA)

> Source: formerly `DESIGN.md Part F`

> Owner: Accessibility specialist · Status: v1.0 (Nov 17, 2026) · WCAG 2.2 AA
> Related: [03 Design System](#part-b--design-system) · [UI Spec](#part-c--ui-specification) · [Component Spec](#part-d--component-specification) · [UX Writing](#part-e--ux-writing) · [Design QA](#part-g--design-qa) · [TDD §20](TDD.md#20-testing-strategy)
>
> Target: WCAG 2.2 Level AA for the web app. Each requirement says how it's built and how it's tested.

---

## 1. Visual

| # | Requirement | WCAG | How we build it | How we test it |
|---|---|---|---|---|
| A-01 | Text contrast ≥ 4.5:1 (large ≥ 3:1) | 1.4.3 | Tokens in [03 §2.1](#21-colour-dark-theme--mvp) all pass on `bg` and `surface` | Contrast checker on built screens; axe |
| A-02 | UI boundaries and icons ≥ 3:1 | 1.4.11 | Inputs/chips use `border-strong` (3.3:1+); focus ring `accent` | Contrast checker |
| A-03 | Status not by colour alone | 1.4.1 | C-05 badges = icon + word; meter markers labelled | Grayscale screenshot review |
| A-04 | Text resizes to 200% without loss | 1.4.4 | `rem` sizes; no fixed heights on text containers | Browser zoom 200% on S-03, S-04, S-05 |
| A-05 | Reflow at 320 px width, no 2-D scrolling | 1.4.10 | Mobile-first layout; only the chip row scrolls horizontally (allowed: it's one component) | 320 × 568 viewport |
| A-06 | Text spacing override doesn't break layout | 1.4.12 | No clipped containers | Text-spacing bookmarklet |
| A-07 | Reduced motion respected | 2.3.3 (AAA, adopted) | `prefers-reduced-motion` in [03 §2.4](#24-motion) | OS setting on; check pulses/shimmer off |
| A-08 | No flashing | 2.3.1 | Single 400 ms pulse max | Review |

## 2. Keyboard and focus

| # | Requirement | WCAG | Build | Test |
|---|---|---|---|---|
| A-10 | Everything works by keyboard | 2.1.1 | Native buttons/links; chips as radio groups with arrow keys | Keyboard-only run of UF-02 |
| A-11 | No keyboard traps | 2.1.2 | Sheets trap focus but Esc/close exits | Tab through every sheet |
| A-12 | Logical focus order | 2.4.3 | DOM order = visual order | Tab order review |
| A-13 | Visible focus | 2.4.7 | 2 px `accent` ring, 2 px offset | Visual check every control |
| A-14 | Focus not hidden by sticky bars | **2.4.11 (new in 2.2)** | `scroll-padding-bottom` = action bar + tab bar; `scroll-padding-top` = header | Tab to fields near the bottom on 375 × 667 |
| A-15 | Focus management | 2.4.3 | Opening a sheet → focus title; closing → back to the trigger; S-06 state change → focus heading | Screen reader + keyboard |
| A-16 | Esc closes overlays | — | C-10 | Keyboard |

## 3. Screen readers

| # | Requirement | WCAG | Build | Test |
|---|---|---|---|---|
| A-20 | Semantic structure | 1.3.1 | One `h1` per screen; `header`/`nav`/`main`; cards as `article`; stats/proofs as `dl` | axe; heading list in VoiceOver/TalkBack |
| A-21 | Accessible names | 4.1.2 | Icon-only buttons (×, ←, copy) have `aria-label`; buttons include context ("Cover this SOL long") | axe; screen reader |
| A-22 | Form labels and errors | 1.3.1, 3.3.1, 3.3.3 | Visible labels; errors linked with `aria-describedby`; first invalid field focused on submit | Submit S-11 empty with a screen reader |
| A-23 | Live updates announced sensibly | 4.1.3 | Quote region `aria-live="polite"` on user changes only; S-06 `assertive`; countdown announced once a minute | VoiceOver on S-04, S-06 |
| A-24 | Meter has a text alternative | 1.1.1 | C-07 `role="img"` + generated `aria-label` | Screen reader |
| A-25 | ARIA only when needed | — | Prefer native elements | Code review |

## 4. Interaction

| # | Requirement | WCAG | Build | Test |
|---|---|---|---|---|
| A-30 | Touch targets ≥ 24 × 24 (we use 44 × 44) | **2.5.8 (new in 2.2)** | Buttons 48 px, chips 44 px, checkbox hit area 44 px | Measure in DevTools |
| A-31 | Dragging has a single-tap alternative | **2.5.7 (new in 2.2)** | Sheets: drag handle **plus** close button; no drag-only controls | Close every sheet without dragging |
| A-32 | No timing traps | 2.2.1 | Quote expiry doesn't lose choices — it just asks for a new price | Wait 20 s on S-05, confirm still possible after refresh |
| A-33 | Don't re-ask for entered info | **3.3.7 (new in 2.2)** | Builder choices kept 10 min; manual values kept when going back | Leave and return to S-04/S-11 |
| A-34 | Accessible authentication | **3.3.8 (new in 2.2)** | Wallet signing only; no CAPTCHA, no memory tests | Review |
| A-35 | Help in the same place | **3.2.6 (new in 2.2)** | "How it works" always in the More tab / top bar | Check every screen |
| A-36 | Predictable | 3.2.1, 3.2.2 | Selecting a chip never navigates; only buttons navigate | Review |
| A-37 | Inputs accept common formats | 3.3.2 | Commas and spaces allowed in numbers; helper text gives an example | S-11 tests |

## 5. Content and media

| # | Requirement | Build | Test |
|---|---|---|---|
| A-40 | Descriptive links | "View proof for SOL below $143.50", not "click here" | Link list in screen reader |
| A-41 | Page titles | `<title>` per route ("Cover SOL long — Cushn") | Check tabs |
| A-42 | Language set | `<html lang="en">` | Inspect |
| A-43 | Video captions | Pitch and walkthrough videos have burned-in captions | Watch muted |

## 6. Testing routine

| When | What |
|---|---|
| Every feature (`BUILD.md` Part B, Step 3) | axe in Playwright on the changed screens; keyboard pass |
| Feature 4 (UI kit) | Every component in every state checked against §1–§4 |
| Feature 18 (polish) | Full manual pass: VoiceOver (iOS Safari), TalkBack (Android Chrome), keyboard-only desktop, 200% zoom, 320 px width, reduced motion |
| Before submission | Repeat Feature 18 pass on the main journey; record results in Part G |

Known limits: wallet pop-ups and in-app browsers are third-party UIs we can't fix; we note issues found there in the README's known limitations.

---

# Part G — Design QA

> Source: formerly `DESIGN.md Part G`

> Owner: Design QA specialist · Status: v1.0 (Nov 17, 2026)
> Related: [03 Design System](#part-b--design-system) · [UI Spec](#part-c--ui-specification) · [Component Spec](#part-d--component-specification) · [UX Writing](#part-e--ux-writing) · [Accessibility](#part-f--accessibility-wcag-22-aa) · `BUILD.md Part B` (Phase 4 phone testing) · `BUILD.md Part A` §5 gate
>
> Used in **every feature approval** (for the screens that feature touches) and once more in Feature 18 and before submission. Every item is pass/fail.

---

## 1. Severity

| Level | Meaning | Rule |
|---|---|---|
| S1 Blocker | Wrong money number, broken main journey, misleading copy, accessibility blocker | Must fix before approval |
| S2 Major | Wrong component/state, layout broken at a tested size, missing error/empty state | Fix before approval unless I accept it in writing |
| S3 Minor | Spacing off by one step, small alignment issue | Fix in Feature 18 |

## 2. Test matrix

| Viewport | Size | Why |
|---|---|---|
| Small phone | 320 × 568 | Reflow floor (A-05) |
| Standard phone | 375 × 667 | Design size, short screen |
| Modern phone | 390 × 844 | Common iPhone |
| Large phone | 430 × 932 | Big phones |
| Phone landscape | 844 × 390 | Landscape rules |
| Tablet | 768 × 1024 | `lg` breakpoint |
| Laptop | 1280 × 800 | `xl` two-column |
| Desktop | 1440 × 900 | Max width behaviour |

| Environment | Priority |
|---|---|
| My actual phone (Android or iOS) over Wi-Fi to the dev server, and over mobile data on the live link | Must |
| Phantom in-app browser (iOS and/or Android) | Must (World ships inside Phantom) |
| Solflare in-app browser | **Must** (Solflare is a judging partner) |
| Chrome Android, Safari iOS | Must |
| Desktop Chrome | Must |
| Desktop Firefox, Safari, Edge | Should |

## 3. Checklist

### 3.1 Visual and brand
- [ ] Only token colours, spacing, radius used (no stray hex values in code — grep check)
- [ ] One amber primary action per screen (P2)
- [ ] All numbers in Geist Mono, tabular, formatted by `format.ts` (spot-check 5 numbers per screen against [03 §4](#4-formatting-rules-numbers-money-time-addresses))
- [ ] No gradients, glass, extra colours, stock imagery ([Brand §3](#3-visual-identity))
- [ ] Wordmark and arc follow [Brand §3.2](#32-logo-wordmark)

### 3.2 Layout and responsive
- [ ] Matches the Part C wireframe hierarchy for the screen
- [ ] No horizontal scroll at 320 px except the length-chip row
- [ ] No overlapping or clipped text at any matrix size
- [ ] Primary action in thumb zone on 375 × 667 (P6)
- [ ] Landscape: action bar inline, sheets scroll
- [ ] ≥ 1200 two-column layout where specified
- [ ] Safe areas respected on iPhone (no content under the home indicator)

### 3.3 Components and states
- [ ] Every component used is in the library ([03 §6](#6-component-library))
- [ ] Loading, empty, error and success states all reachable and match the spec
- [ ] Buttons: pressed, disabled (with reason), loading (with verb) states work
- [ ] Double-tap on money buttons sends one request
- [ ] Banners (offline, wrong network, paused) appear and disappear correctly

### 3.4 Interaction and navigation
- [ ] Every action in the screen's Part C action table does what it says, including processing, success and failure
- [ ] Back button / browser back behaves as in [02 §3](PRODUCT.md#3-navigation-structure)
- [ ] Refresh mid-flow keeps builder choices; S-06 resumes from signature
- [ ] Deep links (`/proof/…`, `/stats`) work without a wallet

### 3.5 Copy
- [ ] All text comes from Part E keys (no hard-coded strings — grep check)
- [ ] No banned words ([UX Writing §1](#1-rules)) — grep for "insur", "guarantee", "risk-free"
- [ ] Every error says whether money moved

### 3.6 Accessibility (quick pass each feature; full pass in Feature 18)
- [ ] axe: 0 serious/critical issues on changed screens
- [ ] Keyboard-only: can complete the changed flow; focus visible and not hidden (A-14)
- [ ] Touch targets ≥ 44 px (A-30)
- [ ] Sheets close without dragging (A-31)
- [ ] Screen reader reads the main numbers correctly on S-04/S-05

### 3.7 Performance feel
- [ ] Lighthouse mobile ≥ 90 (Performance, Accessibility, Best Practices) on S-01 and S-04 — Feature 18 and submission
- [ ] No layout shift when fonts load (CLS < 0.1)
- [ ] Taps respond visually within 100 ms

## 4. Record

| Date | Feature | Screens | Viewports / devices | S1 | S2 | S3 | Result |
|---|---|---|---|---|---|---|---|
| — | — | — | — | — | — | — | — |
