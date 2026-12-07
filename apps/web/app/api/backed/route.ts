import { NextResponse } from 'next/server';
import { listBacked } from '@/lib/server/backing';

/** GET /api/backed?wallet=… → the markets this wallet backed, with what it can claim (Feature 27). */
export const dynamic = 'force-dynamic';

export async function GET(req: Request) {
  const wallet = new URL(req.url).searchParams.get('wallet') ?? '';
  const r = await listBacked(wallet);
  if (!r.ok)
    return NextResponse.json(
      { error: { code: r.code, message: r.message } },
      { status: r.status, headers: { 'cache-control': 'no-store' } },
    );
  return NextResponse.json(r.markets, { headers: { 'cache-control': 'no-store' } });
}
