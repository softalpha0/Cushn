import { PublicKey } from '@solana/web3.js';
import { NextResponse } from 'next/server';
import { quoteBuyYesFromAccount } from 'pm-amm-client';
import {
  type BlinkMarket,
  actionHeaders,
  blinkCard,
  blinkErrorText,
  boughtMessage,
  capForLength,
  parseChoice,
  sizeLabel,
  sizeValue,
  sizesUnder,
} from '@/lib/blink';
import {
  WORKER,
  ammClient,
  buyingPaused,
  cluster,
  describe,
  prepareBuyTx,
} from '@/lib/server/buyTx';

/**
 * Solana Action for one Cushn market (Feature 22, F-20, TDD §13.5b).
 * GET  → the "Buy cover" card (sizes with live costs, a custom payout, a required risk tick box).
 * POST → { type: 'transaction', transaction } : the SAME unsigned buy as POST /api/buy-tx, built
 *        by lib/server/buyTx.ts with the same checks, plus the per-length and per-wallet caps.
 * The trader signs in their wallet; Cushn never signs or holds money.
 */
export const dynamic = 'force-dynamic';

type Params = { params: Promise<{ market: string }> };

const headers = () => actionHeaders(cluster);
const json = (body: unknown, status = 200) =>
  NextResponse.json(body, { status, headers: headers() });
const refuse = (status: number, message: string) => json({ message }, status);

/** The market as Cushn's worker knows it (asset, strike, times, status). */
async function loadMarket(
  pubkey: string,
): Promise<{ market: BlinkMarket; status: string } | { error: number }> {
  try {
    new PublicKey(pubkey);
  } catch {
    return { error: 400 };
  }
  try {
    const r = await fetch(`${WORKER}/proof/${pubkey}`, { signal: AbortSignal.timeout(4_000) });
    if (r.status === 404) return { error: 404 };
    if (!r.ok) return { error: 503 };
    const b = (await r.json()) as { market: BlinkMarket & { status: string } };
    const { status, ...market } = b.market;
    return { market: { ...market, pubkey }, status };
  } catch {
    return { error: 503 };
  }
}

/** Why new cover is closed for this market, or null if it's open. */
function closedReason(status: string, endTs: number): string | null {
  if (status === 'touched') return 'MARKET_TOUCHED';
  if (status !== 'live' || endTs - Math.floor(Date.now() / 1000) < 60) return 'MARKET_CLOSED';
  return null;
}

export function OPTIONS() {
  return new NextResponse(null, { status: 204, headers: headers() });
}

export async function GET(req: Request, { params }: Params) {
  const { market: pubkey } = await params;
  const origin = new URL(req.url).origin;
  const loaded = await loadMarket(pubkey);
  if ('error' in loaded)
    return refuse(loaded.error, blinkErrorText(loaded.error === 503 ? 'UNAVAILABLE' : 'NO_MARKET'));
  const { market: m, status } = loaded;
  const card = {
    type: 'action' as const,
    icon: `${origin}/icons/icon-512.png`,
    ...blinkCard(m, cluster),
    label: 'Buy cover',
  };

  // Kill switch (fail closed) and closed markets: show the card, disabled, with the reason.
  const paused = await buyingPaused();
  const closed = paused !== false ? 'BUYING_PAUSED' : closedReason(status, m.endTs);
  if (closed) return json({ ...card, disabled: true, error: { message: blinkErrorText(closed) } });

  const cap = capForLength(m.startTs, m.endTs);
  // Live costs for the fixed sizes; if the chain can't be read, show sizes without costs.
  let costs: (number | null)[] = sizesUnder(cap).map(() => null);
  try {
    const acct = await ammClient().fetchMarket(new PublicKey(pubkey));
    const now = Math.floor(Date.now() / 1000);
    costs = sizesUnder(cap).map((s) => {
      try {
        return quoteBuyYesFromAccount(new PublicKey(pubkey), acct, s, now).usdcInRaw;
      } catch {
        return null; // e.g. not enough liquidity for that size
      }
    });
  } catch (e) {
    console.error(JSON.stringify({ at: 'api/actions GET', error: describe(e) }));
  }

  const href = `/api/actions/cover/${pubkey}?size={size}&custom={custom}&accept={accept}`;
  return json({
    ...card,
    links: {
      actions: [
        {
          type: 'transaction',
          label: 'Buy cover',
          href,
          parameters: [
            {
              type: 'radio',
              name: 'size',
              label: 'Cover size',
              required: true,
              options: [
                ...sizesUnder(cap).map((s, i) => ({
                  label: sizeLabel(s, costs[i] ?? null),
                  value: sizeValue(s, costs[i] ?? null),
                  selected: i === 1,
                })),
                { label: 'Other amount (enter below)', value: 'custom' },
              ],
            },
            {
              type: 'number',
              name: 'custom',
              label: `Other payout in $ (1–${cap})`,
              required: false,
              min: 1,
              max: cap,
            },
            {
              type: 'checkbox',
              name: 'accept',
              label: 'Risk',
              required: true,
              options: [
                {
                  label: `I understand cover can expire worthless. How it works: ${origin}/how-it-works`,
                  value: 'yes',
                },
              ],
            },
          ],
        },
      ],
    },
  });
}

export async function POST(req: Request, { params }: Params) {
  const { market: pubkey } = await params;
  const body = (await req.json().catch(() => ({}))) as { account?: unknown };
  const account = typeof body.account === 'string' ? body.account : '';
  try {
    new PublicKey(account);
  } catch {
    return refuse(400, blinkErrorText('BAD_ACCOUNT'));
  }

  const loaded = await loadMarket(pubkey);
  if ('error' in loaded)
    return refuse(loaded.error, blinkErrorText(loaded.error === 503 ? 'UNAVAILABLE' : 'NO_MARKET'));
  const { market: m, status } = loaded;
  const closed = closedReason(status, m.endTs);
  if (closed) return refuse(409, blinkErrorText(closed));

  const cap = capForLength(m.startTs, m.endTs);
  const choice = parseChoice(new URL(req.url).searchParams, cap);
  if (!choice.ok) return refuse(400, choice.message);

  const r = await prepareBuyTx({
    market: pubkey,
    wallet: account,
    tokens: choice.tokens,
    shownUsdcInRaw: choice.shownUsdcInRaw,
    maxTokens: cap,
    checkWalletCap: true,
  });
  if (!r.ok) return refuse(r.status, blinkErrorText(r.code, r.extra, cluster));
  return json({ type: 'transaction', transaction: r.tx, message: boughtMessage(m, choice.tokens) });
}
