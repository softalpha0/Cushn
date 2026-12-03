import { PublicKey } from '@solana/web3.js';
import { NextResponse } from 'next/server';
import { IS_DEVNET, PM_AMM_FAUCET } from '@/lib/faucet';

/**
 * POST /api/faucet { wallet } → asks the pm-AMM devnet faucet to send 1,000 test USDC (mUSDC)
 * to that wallet (Feature 24, F-22). Devnet only: 404 on mainnet. Goes through our server
 * because the browser can't call the faucet's site directly, and so we can check the address.
 * Moves no Cushn money and uses no keys.
 */
export const dynamic = 'force-dynamic';

const noStore = { 'cache-control': 'no-store' };
const err = (status: number, code: string, message: string) =>
  NextResponse.json({ error: { code, message } }, { status, headers: noStore });

export async function POST(req: Request) {
  if (!IS_DEVNET) return err(404, 'NOT_FOUND', 'Test money is only on devnet');
  const body = (await req.json().catch(() => ({}))) as { wallet?: unknown };
  const wallet = typeof body.wallet === 'string' ? body.wallet : '';
  try {
    new PublicKey(wallet);
  } catch {
    return err(400, 'BAD_WALLET', 'Not a Solana address');
  }
  try {
    const r = await fetch(PM_AMM_FAUCET, {
      method: 'POST',
      headers: { 'content-type': 'application/json' },
      body: JSON.stringify({ wallet }),
      signal: AbortSignal.timeout(20_000),
    });
    const out = (await r.json().catch(() => null)) as {
      ok?: boolean;
      signature?: string;
      amount?: number;
      error?: string;
    } | null;
    if (r.ok && out?.ok)
      return NextResponse.json(
        { ok: true, signature: out.signature, amount: out.amount ?? 1000 },
        { headers: noStore },
      );
    // The faucet answers 429 "This wallet already used the faucet — try again in 60 min".
    if (r.status === 429) return err(429, 'FAUCET_COOLDOWN', out?.error ?? 'Try again later');
    console.error(JSON.stringify({ at: 'api/faucet', status: r.status, error: out?.error }));
    return err(502, 'FAUCET_UNAVAILABLE', 'The test faucet did not answer');
  } catch (e) {
    console.error(JSON.stringify({ at: 'api/faucet', error: String(e) }));
    return err(502, 'FAUCET_UNAVAILABLE', 'The test faucet did not answer');
  }
}
