import { phoenixOraclePrices } from 'perps-adapter';
import { NextResponse } from 'next/server';

// 🧪 TEMPORARY (Feature 8 dev page): current SOL/ETH/BTC prices so the tester can pick a valid strike.
export const dynamic = 'force-dynamic';

export async function GET() {
  const prices = await phoenixOraclePrices(['SOL', 'ETH', 'BTC']).catch(() => ({}));
  return NextResponse.json(
    Object.fromEntries(Object.entries(prices).map(([k, v]) => [k, String(v)])),
    { headers: { 'cache-control': 'no-store' } },
  );
}
