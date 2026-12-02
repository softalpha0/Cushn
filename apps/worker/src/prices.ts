import type { Asset } from 'core';

/**
 * Current price for the 0.5% strike rule and the starting price. Pyth needs an API key
 * (R-14, Q-16 open), so the keeper uses Phoenix's public oracle price, in 6-dp base units.
 */
export async function phoenixOraclePrice(asset: Asset): Promise<bigint> {
  const res = await fetch(`https://perp-api.phoenix.trade/v1/market/${asset}/stats/latest`, {
    signal: AbortSignal.timeout(5_000),
  });
  if (!res.ok) throw new Error(`Phoenix price → HTTP ${res.status}`);
  const st = (await res.json()) as { oracle_price?: number; mark_price?: number };
  const v = st.oracle_price ?? st.mark_price;
  if (typeof v !== 'number' || !(v > 0)) throw new Error('Phoenix price missing');
  return BigInt(Math.round(v * 1e6));
}
