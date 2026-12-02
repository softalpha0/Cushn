import { PublicKey } from '@solana/web3.js';
import { NextResponse } from 'next/server';
import { CushnPmAmm, clusterConfig, quoteBuyYesFromAccount } from 'pm-amm-client';

/**
 * GET /api/quote?market=<pubkey>&tokens=<n> → pm-AMM quote for buying `tokens` YES (F-03, AC-04).
 * Server-side (Dec 2 change from TDD §14.1): the pm-AMM SDK needs Node-only code, and this keeps
 * any RPC key off the browser. Money is returned as raw 6-dp strings.
 */
export const dynamic = 'force-dynamic';

/** Error text for the server log, including Node's network cause (e.g. ENOTFOUND, ETIMEDOUT). */
function describe(e: unknown): string {
  if (!(e instanceof Error)) return String(e);
  const cause = (e as { cause?: { code?: string; message?: string } }).cause;
  return cause ? `${e.message} (cause: ${cause.code ?? cause.message})` : e.message;
}

const cluster = (process.env.NEXT_PUBLIC_MARKETS_CLUSTER ?? 'devnet') as 'devnet' | 'mainnet-beta';
let amm: CushnPmAmm | null = null;
const client = () =>
  (amm ??= new CushnPmAmm(
    clusterConfig(
      cluster,
      process.env.MARKETS_RPC_URL || process.env.NEXT_PUBLIC_MARKETS_RPC_URL || undefined,
    ),
  ));

const err = (status: number, code: string, message: string) =>
  NextResponse.json(
    { error: { code, message } },
    { status, headers: { 'cache-control': 'no-store' } },
  );

export async function GET(req: Request) {
  const url = new URL(req.url);
  const tokens = Number(url.searchParams.get('tokens'));
  let market: PublicKey;
  try {
    market = new PublicKey(url.searchParams.get('market') ?? '');
  } catch {
    return err(400, 'BAD_MARKET', 'Not a market address');
  }
  if (!Number.isInteger(tokens) || tokens <= 0 || tokens > 100_000)
    return err(400, 'BAD_TOKENS', 'tokens must be a whole number > 0');
  try {
    const m = await client().fetchMarket(market);
    const now = Math.floor(Date.now() / 1000);
    const endTs = Number(m.endTs);
    if (m.resolved || endTs - now < 60) return err(409, 'MARKET_CLOSED', 'This market is closed'); // BR-14
    const q = quoteBuyYesFromAccount(market, m, tokens, 100, now);
    return NextResponse.json(
      {
        market: market.toBase58(),
        tokens,
        usdcInRaw: String(q.usdcInRaw),
        feeRaw: String(q.feeRaw),
        expectedYesRaw: String(q.expectedYesRaw),
        minYesRaw: String(q.minYesRaw),
        priceBefore: q.priceBefore,
        quotedAt: q.quotedAt,
        endTs,
      },
      { headers: { 'cache-control': 'no-store' } },
    );
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error(JSON.stringify({ at: 'api/quote', error: describe(e) }));
    if (msg.includes('Not enough liquidity'))
      return err(409, 'NO_LIQUIDITY', 'Not enough liquidity for that size');
    if (msg.includes('No pm-AMM market')) return err(404, 'NO_MARKET', 'Market not found');
    return err(503, 'QUOTE_UNAVAILABLE', "Can't get a price right now");
  }
}
