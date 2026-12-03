import { NextResponse } from 'next/server';
import { prepareBuyTx } from '@/lib/server/buyTx';

/**
 * POST /api/buy-tx → an UNSIGNED "buy YES" transaction for the trader's wallet (F-04, V-01–V-09).
 * The trader signs and pays; Cushn never signs or holds funds, so this route moves no money.
 * Body: { market, tokens, wallet, shownUsdcInRaw?, dryRun? }. dryRun = checks only, no tx.
 * The checks and the transaction live in lib/server/buyTx.ts (shared with the Blink, Feature 22).
 */
export const dynamic = 'force-dynamic';

const noStore = { 'cache-control': 'no-store' };

export async function POST(req: Request) {
  const body = (await req.json().catch(() => ({}))) as Record<string, unknown>;
  const shown = Number(body.shownUsdcInRaw);
  const r = await prepareBuyTx({
    market: String(body.market),
    wallet: String(body.wallet),
    tokens: Number(body.tokens),
    shownUsdcInRaw: Number.isFinite(shown) ? shown : undefined,
    dryRun: body.dryRun === true,
  });
  if (!r.ok) {
    // Keep the public error shape: { error: { code, message, ...extra } } (bad-tokens extra stays internal).
    const extra = r.code === 'BAD_TOKENS' ? {} : (r.extra ?? {});
    return NextResponse.json(
      { error: { code: r.code, message: r.message, ...extra } },
      { status: r.status, headers: noStore },
    );
  }
  return NextResponse.json(
    {
      quote: r.quote,
      feeLamports: r.feeLamports,
      ...(r.tx ? { tx: r.tx, lastValidBlockHeight: r.lastValidBlockHeight } : {}),
    },
    { headers: noStore },
  );
}
