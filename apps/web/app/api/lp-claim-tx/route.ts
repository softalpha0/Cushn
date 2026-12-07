import { NextResponse } from 'next/server';
import { prepareLpClaimTx } from '@/lib/server/backing';

/**
 * POST /api/lp-claim-tx → an UNSIGNED claim of a depositor's share after the market settles
 * (Feature 27). Body: { market, wallet }. Not blocked by the kill switch, like redeem (BR-16).
 */
export const dynamic = 'force-dynamic';
const noStore = { 'cache-control': 'no-store' };

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const r = await prepareLpClaimTx({ market: String(body.market), wallet: String(body.wallet) });
  if (!r.ok)
    return NextResponse.json(
      { error: { code: r.code, message: r.message } },
      { status: r.status, headers: noStore },
    );
  return NextResponse.json(
    { tx: r.tx, lastValidBlockHeight: r.lastValidBlockHeight, claimRaw: r.claimRaw },
    { headers: noStore },
  );
}
