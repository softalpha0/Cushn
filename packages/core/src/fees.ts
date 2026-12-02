/**
 * BR-08: the pm-AMM swap fee is 2% of the USDC leg; 50% goes to the market creator (Cushn).
 */
export const FEE_BPS = 200n;
export const CREATOR_SHARE_BPS = 5_000n;

/** Fee charged on a USDC input (what pm-AMM does on a buy): floor(input × 2%). */
export function feeOnInput(usdcInBase: bigint): bigint {
  if (usdcInBase < 0n) throw new Error('Amount must be ≥ 0');
  return (usdcInBase * FEE_BPS) / 10_000n;
}

/** Cost plus a 2% fee on top, as in the docs' worked example ($8.00 → $8.16). */
export function withFee(costBase: bigint): bigint {
  return costBase + feeOnInput(costBase);
}

/** Cushn's half of a fee as market creator. */
export function creatorShare(feeBase: bigint): bigint {
  return (feeBase * CREATOR_SHARE_BPS) / 10_000n;
}
