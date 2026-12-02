import { PublicKey } from '@solana/web3.js';
import { NextResponse } from 'next/server';
import { getJupiterPositions, getPhoenixPositions, referencePrices } from 'perps-adapter';
import { type PositionsResponse, toJson } from '@/lib/positions';

/**
 * GET /api/positions?wallet=<pubkey>: the wallet's SOL/ETH/BTC perp positions on Phoenix and
 * Jupiter (mainnet, read-only). Runs on the server so RPC and Pyth keys never reach the browser
 * (TDD §9.3; decision Dec 2). One venue failing doesn't hide the other's positions.
 */
export const runtime = 'nodejs';
export const dynamic = 'force-dynamic';

const TIMEOUT_MS = 8_000;

function withTimeout<T>(p: Promise<T>, label: string): Promise<T> {
  return Promise.race([
    p,
    new Promise<T>((_, reject) =>
      setTimeout(() => reject(new Error(`${label} timed out`)), TIMEOUT_MS),
    ),
  ]);
}

export async function GET(request: Request) {
  const wallet = new URL(request.url).searchParams.get('wallet') ?? '';
  try {
    new PublicKey(wallet);
  } catch {
    return NextResponse.json(
      { error: { code: 'BAD_WALLET', message: 'wallet must be a Solana public key' } },
      { status: 400 },
    );
  }

  const rpcUrl = process.env.POSITIONS_RPC_URL || 'https://api.mainnet-beta.solana.com';
  const prices = referencePrices(process.env.PYTH_API_KEY || undefined);
  const [phoenix, jupiter] = await Promise.allSettled([
    withTimeout(getPhoenixPositions(wallet), 'phoenix'),
    withTimeout(getJupiterPositions(wallet, { rpcUrl, prices }), 'jupiter'),
  ]);

  for (const [venue, r] of [
    ['phoenix', phoenix],
    ['jupiter', jupiter],
  ] as const) {
    if (r.status === 'rejected') {
      // Developer log only; users see a short message (TDD §17).
      console.error(JSON.stringify({ at: 'api/positions', venue, error: String(r.reason) }));
    }
  }

  const body: PositionsResponse = {
    wallet,
    updatedAt: Date.now(),
    venues: [
      { venue: 'phoenix', status: phoenix.status === 'fulfilled' ? 'ok' : 'error' },
      { venue: 'jupiter', status: jupiter.status === 'fulfilled' ? 'ok' : 'error' },
    ],
    positions: [
      ...(phoenix.status === 'fulfilled' ? phoenix.value : []),
      ...(jupiter.status === 'fulfilled' ? jupiter.value : []),
    ].map(toJson),
  };
  const allFailed = body.venues.every((v) => v.status === 'error');
  return NextResponse.json(body, {
    status: allFailed ? 502 : 200,
    headers: { 'Cache-Control': 'no-store' },
  });
}
