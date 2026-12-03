/**
 * Devnet test money (Feature 24, F-22, TDD §12). The pm-AMM devnet markets only accept the
 * pm-AMM test USDC ("mUSDC"), not Circle's devnet USDC, so testers get it here in one tap.
 * Never shown on mainnet.
 */
export const IS_DEVNET = (process.env.NEXT_PUBLIC_MARKETS_CLUSTER ?? 'devnet') === 'devnet';

/** pm-AMM devnet test USDC (HACKATHON.md §5.1). */
export const DEVNET_MUSDC_MINT = '3WQ8hCqTNwjrh8WzE2XyoZoUrd1miPcwWfMkmFPUMEWZ';
/** The pm-AMM faucet: 1,000 mUSDC, 1 claim per wallet per hour. */
export const PM_AMM_FAUCET = 'https://pm-amm-devnet.vercel.app/api/faucet';
export const SOL_FAUCET = 'https://faucet.solana.com';

export type ClaimResult = 'sent' | 'cooldown' | 'failed';

/** Ask Cushn's /api/faucet to send 1,000 test USDC to this wallet. */
export async function claimTestUsdc(wallet: string): Promise<ClaimResult> {
  try {
    const r = await fetch('/api/faucet', {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ wallet }),
    });
    if (r.ok) return 'sent';
    return r.status === 429 ? 'cooldown' : 'failed';
  } catch {
    return 'failed';
  }
}
