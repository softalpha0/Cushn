import { NextResponse } from 'next/server';
import { prepareDepositTx } from '@/lib/server/backing';

/**
 * POST /api/deposit-tx → an UNSIGNED deposit into a Cushn market's pool (Feature 27, F-25).
 * Body: { market, wallet, usdc }. The depositor signs; the money goes to the pm-AMM pool under
 * their own LP position. Cushn never signs or holds it.
 */
export const dynamic = 'force-dynamic';
const noStore = { 'cache-control': 'no-store' };

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const r = await prepareDepositTx({
    market: String(body.market),
    wallet: String(body.wallet),
    usdc: Number(body.usdc),
  });
  if (!r.ok)
    return NextResponse.json(
      { error: { code: r.code, message: r.message } },
      { status: r.status, headers: noStore },
    );
  return NextResponse.json(
    { tx: r.tx, lastValidBlockHeight: r.lastValidBlockHeight, amountRaw: r.amountRaw },
    { headers: noStore },
  );
}
