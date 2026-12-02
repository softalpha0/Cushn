import { getAssociatedTokenAddressSync } from '@solana/spl-token';
import { PublicKey } from '@solana/web3.js';
import { NextResponse } from 'next/server';
import { CushnPmAmm, clusterConfig, marketState } from 'pm-amm-client';

/**
 * POST /api/redeem-tx → an UNSIGNED redeem ("claim winnings") transaction (F-07, AC-09).
 * Body: { market, wallet, dryRun? }. The trader signs; USDC goes from the pool to their wallet.
 * Deliberately NOT blocked by the kill switch: redeem must keep working while buying is paused
 * (BR-16, AC-17).
 */
export const dynamic = 'force-dynamic';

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

/** Error text for the server log, including Node's network cause (e.g. ENOTFOUND). */
function describe(e: unknown): string {
  if (!(e instanceof Error)) return String(e);
  const cause = (e as { cause?: { code?: string; message?: string } }).cause;
  return cause ? `${e.message} (cause: ${cause.code ?? cause.message})` : e.message;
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
  try {
    const amm = client();
    const m = await amm.fetchMarket(market);
    if (!m.resolved) return err(409, 'NOT_RESOLVED', 'This market has not been settled yet');
    const winner = marketState(m).winner;
    if (winner !== 'yes') return err(409, 'NOT_A_WIN', 'This cover did not pay out'); // BR-02
    const yesRaw = await amm.connection
      .getTokenAccountBalance(getAssociatedTokenAddressSync(amm.sdk.yesMint(market), wallet, true))
      .then((r) => BigInt(r.value.amount))
      .catch(() => 0n);
    if (yesRaw === 0n) return err(409, 'NOTHING_TO_REDEEM', 'Nothing left to redeem here');
    const payoutRaw = yesRaw.toString(); // 1 YES = 1 USDC (BR-02); both have 6 decimals
    if (body.dryRun === true)
      return NextResponse.json({ payoutRaw }, { headers: { 'cache-control': 'no-store' } });
    const built = await amm.buildRedeemTx(wallet, market, m);
    return NextResponse.json(
      {
        payoutRaw,
        tx: built.tx
          .serialize({ requireAllSignatures: false, verifySignatures: false })
          .toString('base64'),
        lastValidBlockHeight: built.lastValidBlockHeight,
      },
      { headers: { 'cache-control': 'no-store' } },
    );
  } catch (e) {
    console.error(JSON.stringify({ at: 'api/redeem-tx', error: describe(e) }));
    if (describe(e).includes('No pm-AMM market')) return err(404, 'NO_MARKET', 'Market not found');
    return err(503, 'REDEEM_UNAVAILABLE', "Can't prepare the redeem right now");
  }
}
