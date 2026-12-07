/**
 * Blink helpers (Feature 22, F-20, TDD §13.5b): a Solana Action that sells cover from a shared
 * link. Pure functions here (tested); the route is app/api/actions/cover/[market]/route.ts.
 * Spec: https://solana.com/docs/advanced/actions
 */

/** Payout sizes offered on the card (1 token = $1 payout). */
export const BLINK_SIZES = [50, 100, 250] as const;

const CHAIN_ID = {
  devnet: 'solana:EtWTRABZaYq6iMfeYKouRu166VU2xqa1',
  'mainnet-beta': 'solana:5eykt4UsFv8P8NJdTREpY1vzqKqZKvdp',
} as const;

/** Headers every Action response needs: open CORS, plus the spec version and the chain. */
export function actionHeaders(cluster: 'devnet' | 'mainnet-beta'): Record<string, string> {
  return {
    'access-control-allow-origin': '*',
    'access-control-allow-methods': 'GET,POST,PUT,OPTIONS',
    'access-control-allow-headers':
      'Content-Type, Authorization, Content-Encoding, Accept-Encoding, X-Accept-Action-Version, X-Accept-Blockchain-Ids',
    'access-control-expose-headers': 'X-Action-Version, X-Blockchain-Ids',
    'x-action-version': '2.4',
    'x-blockchain-ids': CHAIN_ID[cluster],
    'cache-control': 'no-store',
  };
}

/** BR-07 per-buy cap by cover length: 500 for ≤ 24 h, 200 for 7d/30d. */
export function capForLength(startTs: number, endTs: number): number {
  return endTs - startTs <= 25 * 3600 ? 500 : 200;
}

/** The sizes that fit under the cap. */
export const sizesUnder = (cap: number) => BLINK_SIZES.filter((s) => s <= cap);

/**
 * The link a trader shares: Cushn's own page, which shows the card on any device (S-14).
 * Blink clients map it to the Action through /actions.json; once the domain is in Dialect's
 * registry (mainnet), X shows the card inside the post.
 */
export function blinkShareUrl(origin: string, market: string): string {
  return `${origin}/blink/${market}`;
}

/** A radio option's value carries the size and the cost shown, so the buy can check E-05. */
export const sizeValue = (tokens: number, usdcInRaw: number | null) =>
  usdcInRaw === null ? String(tokens) : `${tokens}:${usdcInRaw}`;

export type ParsedChoice =
  { ok: true; tokens: number; shownUsdcInRaw?: number } | { ok: false; message: string };

/** Unfilled template params arrive empty or as the literal "{name}". */
const filled = (v: string | null) => (v && !/^\{.*\}$/.test(v) ? v.trim() : '');

/**
 * Read the card's form: size (a sizeValue or "custom"), custom (whole dollars) and accept.
 * The risk tick box is required on every Blink buy, because a wallet card can't remember an
 * earlier acceptance the way the app does (F-17, BR-17).
 */
export function parseChoice(q: URLSearchParams, cap: number): ParsedChoice {
  const accept = filled(q.get('accept'));
  if (!accept.split(',').includes('yes'))
    return { ok: false, message: 'Tick the box to confirm you understand the risk.' };
  const size = filled(q.get('size'));
  if (!size) return { ok: false, message: 'Pick a cover size.' };
  if (size === 'custom') {
    const custom = filled(q.get('custom')).replace(/^\$/, '');
    const n = Number(custom);
    if (!custom || !Number.isInteger(n) || n < 1 || n > cap)
      return { ok: false, message: `Enter a whole-dollar payout from $1 to $${cap}.` };
    return { ok: true, tokens: n };
  }
  const [t, shown] = size.split(':');
  const tokens = Number(t);
  if (!Number.isInteger(tokens) || tokens < 1 || tokens > cap)
    return { ok: false, message: `Pick a payout up to $${cap}.` };
  const s = Number(shown);
  return {
    ok: true,
    tokens,
    ...(shown && Number.isFinite(s) && s > 0 ? { shownUsdcInRaw: s } : {}),
  };
}

/** Plain-language reason for a refused buy (the card shows it). Matches lib/copy error texts. */
export function blinkErrorText(
  code: string,
  extra: Record<string, string> = {},
  cluster: 'devnet' | 'mainnet-beta' = 'mainnet-beta',
): string {
  switch (code) {
    case 'BUYING_PAUSED':
      return 'New cover is paused while we check something. Existing covers are safe and still pay out.';
    case 'MARKET_CLOSED':
      return 'This market just closed to new cover. Open Cushn to pick another.';
    case 'MARKET_TOUCHED':
      return 'Price already touched the strike, so this market is closed to new cover.';
    case 'PRICE_CHANGED':
      return 'The price moved more than 1%. Reload the card to see the new price.';
    case 'NOT_ENOUGH_USDC':
      return cluster === 'devnet'
        ? 'Not enough test USDC in this wallet. Other devnet USDC does not work here. Get 1,000 free in Cushn → Positions.'
        : 'Not enough USDC in this wallet for that cover.';
    case 'NOT_ENOUGH_SOL':
      return 'Keep at least 0.01 SOL in this wallet for network fees.';
    case 'EXPOSURE_FULL':
      return `Cushn can only take $${extra.room ?? '0'} more of this cover right now (its limits stop one crash from taking more than it can pay). Pick a smaller payout.`;
    case 'NO_LIQUIDITY':
      return 'Not enough liquidity for that size. Try a smaller payout.';
    case 'WALLET_CAP':
      return `That's over the $1,000 limit per wallet for this market. You can add up to $${extra.left ?? '0'}.`;
    case 'NO_MARKET':
      return 'This Cushn market was not found.';
    case 'BAD_TOKENS':
      return `Pick a payout up to $${extra.max ?? '500'}.`;
    case 'BAD_ACCOUNT':
      return 'That wallet address is not valid.';
    default:
      return "Can't prepare the buy right now. Try again in a minute.";
  }
}

export interface BlinkMarket {
  pubkey: string;
  asset: string;
  direction: 'down' | 'up';
  /** Decimal dollars, e.g. "57" or "57.5". */
  strike: string;
  startTs: number;
  endTs: number;
}

const usd2 = (v: number) =>
  `$${v.toLocaleString('en-US', { minimumFractionDigits: 2, maximumFractionDigits: 2 })}`;

export const blinkStrike = (m: BlinkMarket) => usd2(Number(m.strike));

/** "23:00 UTC, Dec 3" */
export function blinkTime(ts: number): string {
  const d = new Date(ts * 1000);
  const month = d.toLocaleString('en-US', { month: 'short', timeZone: 'UTC' });
  return `${d.toISOString().slice(11, 16)} UTC, ${month} ${d.getUTCDate()}`;
}

/** Card title and description (DESIGN Part E §8). */
export function blinkCard(m: BlinkMarket, cluster: 'devnet' | 'mainnet-beta') {
  const move = m.direction === 'down' ? 'drops to' : 'rises to';
  const touch = m.direction === 'down' ? 'falls to' : 'rises to';
  const net = cluster === 'devnet' ? ' Devnet test market: test USDC only.' : '';
  return {
    title: `Cushn cover: ${m.asset} ${move} ${blinkStrike(m)}`,
    description:
      `Pick how much you want back. If ${m.asset} ${touch} ${blinkStrike(m)} or beyond (Pyth price) before ${blinkTime(m.endTs)}, you get that amount. ` +
      `If it doesn't, the cover expires and pays nothing. You redeem in Cushn → My covers.${net}`,
  };
}

/** Radio label: "$100 payout · costs $3.12 (32x)" (cost unknown → just the payout). */
export function sizeLabel(tokens: number, usdcInRaw: number | null): string {
  const payout = `$${tokens.toLocaleString('en-US')} payout`;
  if (usdcInRaw === null || usdcInRaw <= 0) return payout;
  // Same rounding as formatMultiple (lib/format): rounded down, whole from 10x up.
  const tenths = Math.floor((tokens * 1_000_000 * 10) / usdcInRaw);
  const x = tenths >= 100 ? `${Math.floor(tenths / 10)}x` : `${(tenths / 10).toFixed(1)}x`;
  return `${payout} · costs ${usd2(usdcInRaw / 1_000_000)} (${x})`;
}

/** The wallet's message after signing. */
export function boughtMessage(m: BlinkMarket, tokens: number): string {
  return `Cover bought: $${tokens.toLocaleString('en-US')} if ${m.asset} touches ${blinkStrike(m)} by ${blinkTime(m.endTs)}. See it in Cushn → My covers.`;
}
