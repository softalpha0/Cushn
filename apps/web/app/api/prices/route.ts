import { NextResponse } from 'next/server';
import { referencePrices } from 'perps-adapter';

/**
 * GET /api/prices → { SOL, ETH, BTC } current prices as 6-dp base-unit strings.
 * Pyth when PYTH_API_KEY is set, otherwise Phoenix's public oracle price (R-14, Q-16).
 * Server-side so the Pyth key never reaches the browser.
 */
export const dynamic = 'force-dynamic';

/** Error text for the server log, including Node's network cause (e.g. ENOTFOUND, ETIMEDOUT). */
function describe(e: unknown): string {
  if (!(e instanceof Error)) return String(e);
  const cause = (e as { cause?: { code?: string; message?: string } }).cause;
  return cause ? `${e.message} (cause: ${cause.code ?? cause.message})` : e.message;
}

export async function GET() {
  try {
    const prices = await referencePrices(process.env.PYTH_API_KEY || undefined)([
      'SOL',
      'ETH',
      'BTC',
    ]);
    return NextResponse.json(
      Object.fromEntries(Object.entries(prices).map(([k, v]) => [k, String(v)])),
      { headers: { 'cache-control': 'no-store' } },
    );
  } catch (e) {
    console.error(JSON.stringify({ at: 'api/prices', error: describe(e) }));
    return NextResponse.json(
      { error: { code: 'PRICE_UNAVAILABLE', message: 'Prices unavailable' } },
      { status: 503 },
    );
  }
}
