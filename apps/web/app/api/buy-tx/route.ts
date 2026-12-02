import { getAssociatedTokenAddressSync } from '@solana/spl-token';
import { PublicKey } from '@solana/web3.js';
import { NextResponse } from 'next/server';
import { CushnPmAmm, clusterConfig, quoteBuyYesFromAccount } from 'pm-amm-client';

/**
 * POST /api/buy-tx → an UNSIGNED "buy YES" transaction for the trader's wallet (F-04, V-01–V-09).
 * The trader signs and pays; Cushn never signs or holds funds, so this route moves no money.
 * Body: { market, tokens, wallet, shownUsdcInRaw?, dryRun? }. dryRun = checks only, no tx.
 */
export const dynamic = 'force-dynamic';

/** Error text for the server log, including Node's network cause (e.g. ENOTFOUND, ETIMEDOUT). */
function describe(e: unknown): string {
  if (!(e instanceof Error)) return String(e);
  const cause = (e as { cause?: { code?: string; message?: string } }).cause;
  return cause ? `${e.message} (cause: ${cause.code ?? cause.message})` : e.message;
}

const cluster = (process.env.NEXT_PUBLIC_MARKETS_CLUSTER ?? 'devnet') as 'devnet' | 'mainnet-beta';
const WORKER = process.env.NEXT_PUBLIC_WORKER_URL ?? 'http://localhost:4000';
/** BR-07: never more than the larger cap in one buy (the builder applies the per-length cap). */
const MAX_TOKENS = 500;
/** V-03: keep ≥ 0.01 SOL for fees. */
const MIN_SOL_LAMPORTS = 10_000_000;
const SIGNATURE_FEE_LAMPORTS = 5_000;
/** E-05: a higher price than shown by more than the 1% tolerance (BR-13) needs a new confirm. */
const PRICE_TOLERANCE_BPS = 100;

let amm: CushnPmAmm | null = null;
const client = () =>
  (amm ??= new CushnPmAmm(
    clusterConfig(
      cluster,
      process.env.MARKETS_RPC_URL || process.env.NEXT_PUBLIC_MARKETS_RPC_URL || undefined,
    ),
  ));

const err = (status: number, code: string, message: string, extra: Record<string, unknown> = {}) =>
  NextResponse.json(
    { error: { code, message, ...extra } },
    { status, headers: { 'cache-control': 'no-store' } },
  );

async function buyingPaused(): Promise<boolean | null> {
  try {
    const r = await fetch(`${WORKER}/config`, { signal: AbortSignal.timeout(3_000) });
    if (!r.ok) return null;
    return ((await r.json()) as { buyingPaused: boolean }).buyingPaused;
  } catch {
    return null;
  }
}

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  let market: PublicKey;
  let wallet: PublicKey;
  try {
    market = new PublicKey(String(body.market));
    wallet = new PublicKey(String(body.wallet));
  } catch {
    return err(400, 'BAD_REQUEST', 'market and wallet must be Solana addresses');
  }
  const tokens = Number(body.tokens);
  if (!Number.isInteger(tokens) || tokens <= 0 || tokens > MAX_TOKENS)
    return err(400, 'BAD_TOKENS', `tokens must be 1–${MAX_TOKENS}`);

  // V-09 kill switch (fail closed: if we can't check it, don't build a buy).
  const paused = await buyingPaused();
  if (paused !== false) return err(423, 'BUYING_PAUSED', 'New cover is paused');

  try {
    const amm = client();
    const m = await amm.fetchMarket(market);
    const now = Math.floor(Date.now() / 1000);
    if (m.resolved || Number(m.endTs) - now < 60)
      return err(409, 'MARKET_CLOSED', 'This market just closed to new cover'); // V-07, E-06
    const q = quoteBuyYesFromAccount(market, m, tokens, PRICE_TOLERANCE_BPS, now);

    const shown = Number(body.shownUsdcInRaw);
    if (
      Number.isFinite(shown) &&
      shown > 0 &&
      q.usdcInRaw * 10_000 > shown * (10_000 + PRICE_TOLERANCE_BPS)
    )
      return err(409, 'PRICE_CHANGED', 'The price changed', { newUsdcInRaw: String(q.usdcInRaw) }); // E-05

    // V-02 / V-03 balances.
    const [lamports, usdcRaw] = await Promise.all([
      amm.connection.getBalance(wallet),
      amm.connection
        .getTokenAccountBalance(getAssociatedTokenAddressSync(m.collateralMint, wallet))
        .then((r) => Number(r.value.amount))
        .catch(() => 0),
    ]);
    if (usdcRaw < q.usdcInRaw)
      return err(402, 'NOT_ENOUGH_USDC', 'Not enough USDC', {
        needRaw: String(q.usdcInRaw),
        haveRaw: String(usdcRaw),
      }); // E-02

    const built = await amm.buildBuyYesTx(wallet, q, m);
    const feeLamports = SIGNATURE_FEE_LAMPORTS + built.rentLamports;
    if (lamports < Math.max(MIN_SOL_LAMPORTS, feeLamports))
      return err(402, 'NOT_ENOUGH_SOL', 'Not enough SOL for fees'); // E-04

    const quote = {
      usdcInRaw: String(q.usdcInRaw),
      feeRaw: String(q.feeRaw),
      minYesRaw: String(q.minYesRaw),
      tokens,
      endTs: Number(m.endTs),
      quotedAt: q.quotedAt,
    };
    if (body.dryRun === true)
      return NextResponse.json(
        { quote, feeLamports },
        { headers: { 'cache-control': 'no-store' } },
      );

    return NextResponse.json(
      {
        quote,
        feeLamports,
        tx: built.tx
          .serialize({ requireAllSignatures: false, verifySignatures: false })
          .toString('base64'),
        lastValidBlockHeight: built.lastValidBlockHeight,
      },
      { headers: { 'cache-control': 'no-store' } },
    );
  } catch (e) {
    const msg = e instanceof Error ? e.message : String(e);
    console.error(JSON.stringify({ at: 'api/buy-tx', error: describe(e) }));
    if (msg.includes('Not enough liquidity'))
      return err(409, 'NO_LIQUIDITY', 'Not enough liquidity for that size');
    if (msg.includes('No pm-AMM market')) return err(404, 'NO_MARKET', 'Market not found');
    return err(503, 'BUY_UNAVAILABLE', "Can't prepare the buy right now");
  }
}
