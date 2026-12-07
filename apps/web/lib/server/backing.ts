import { getAssociatedTokenAddressSync } from '@solana/spl-token';
import { PublicKey } from '@solana/web3.js';
import { WORKER, ammClient, buyingPaused, cushnMarket, describe } from './buyTx';

/**
 * Server-only (Feature 27, outside depositors): anyone can back a Cushn market by adding USDC to
 * its pool. pm-AMM records each depositor's own LP position on chain, so Cushn never holds this
 * money; the depositor signs every deposit and claim. Same fail-closed checks as buying.
 */

/** Per deposit, whole USDC (devnet; a setting to revisit before mainnet). */
export const MAX_DEPOSIT_USDC = 1_000;
/** No deposits in a market's last 2 minutes. */
const MIN_SECS_LEFT = 120;
/** V-03: keep ≥ 0.01 SOL for fees. */
const MIN_SOL_LAMPORTS = 10_000_000;

export type Fail = { ok: false; status: number; code: string; message: string };
const fail = (status: number, code: string, message: string): Fail => ({
  ok: false,
  status,
  code,
  message,
});
const serialize = (tx: { serialize: (o: object) => Buffer }) =>
  tx.serialize({ requireAllSignatures: false, verifySignatures: false }).toString('base64');

function keys(market: string, wallet: string): { market: PublicKey; wallet: PublicKey } | null {
  try {
    return { market: new PublicKey(market), wallet: new PublicKey(wallet) };
  } catch {
    return null;
  }
}

export async function prepareDepositTx(p: {
  market: string;
  wallet: string;
  usdc: number;
}): Promise<{ ok: true; tx: string; lastValidBlockHeight: number; amountRaw: string } | Fail> {
  const k = keys(p.market, p.wallet);
  if (!k) return fail(400, 'BAD_REQUEST', 'market and wallet must be Solana addresses');
  if (!Number.isInteger(p.usdc) || p.usdc < 1 || p.usdc > MAX_DEPOSIT_USDC)
    return fail(400, 'BAD_AMOUNT', `Back with $1 to $${MAX_DEPOSIT_USDC}`);

  if ((await buyingPaused()) !== false) return fail(423, 'BUYING_PAUSED', 'Cushn is paused');
  const info = await cushnMarket(p.market);
  if (info === null) return fail(503, 'BACKING_UNAVAILABLE', "Can't check this market right now");
  if (info === 'missing') return fail(404, 'NO_MARKET', 'Not a Cushn market');
  if (info.status === 'touched')
    return fail(409, 'MARKET_TOUCHED', 'Price already touched the strike');
  if (info.status !== 'live' && info.status !== 'created')
    return fail(409, 'MARKET_CLOSED', 'This market is closed');

  try {
    const amm = ammClient();
    const m = await amm.fetchMarket(k.market);
    if (m.resolved || Number(m.endTs) - Math.floor(Date.now() / 1000) < MIN_SECS_LEFT)
      return fail(409, 'MARKET_CLOSED', 'This market is closed');
    const amountRaw = BigInt(p.usdc) * 1_000_000n;
    const [lamports, usdcRaw] = await Promise.all([
      amm.connection.getBalance(k.wallet),
      amm.connection
        .getTokenAccountBalance(getAssociatedTokenAddressSync(m.collateralMint, k.wallet))
        .then((r) => BigInt(r.value.amount))
        .catch(() => 0n),
    ]);
    if (usdcRaw < amountRaw) return fail(402, 'NOT_ENOUGH_USDC', 'Not enough USDC');
    if (lamports < MIN_SOL_LAMPORTS) return fail(402, 'NOT_ENOUGH_SOL', 'Not enough SOL for fees');
    const built = await amm.buildDepositTx(k.wallet, k.market, m, amountRaw);
    return {
      ok: true,
      tx: serialize(built.tx),
      lastValidBlockHeight: built.lastValidBlockHeight,
      amountRaw: amountRaw.toString(),
    };
  } catch (e) {
    console.error(JSON.stringify({ at: 'deposit-tx', error: describe(e) }));
    return fail(503, 'BACKING_UNAVAILABLE', "Can't prepare this right now");
  }
}

export interface BackedMarket {
  pubkey: string;
  asset: string;
  direction: 'down' | 'up';
  strike: string;
  endTs: number;
  depositedRaw: string;
  /** open: still running · settling: ended, result pending · claimable: claimRaw ready · done: nothing left */
  state: 'open' | 'settling' | 'claimable' | 'done';
  claimRaw?: string;
}

interface WorkerLpMarket {
  pubkey: string;
  asset: string;
  direction: 'down' | 'up';
  strike: string;
  endTs: number;
  status: string;
  outcome: 'yes' | 'no' | null;
}

/** The markets this wallet has backed (open and ended in the last 14 days), with what it can claim. */
export async function listBacked(
  wallet: string,
): Promise<{ ok: true; markets: BackedMarket[] } | Fail> {
  let owner: PublicKey;
  try {
    owner = new PublicKey(wallet);
  } catch {
    return fail(400, 'BAD_REQUEST', 'wallet must be a Solana address');
  }
  try {
    const r = await fetch(`${WORKER}/lp-markets`, { signal: AbortSignal.timeout(5_000) });
    if (!r.ok) return fail(503, 'BACKING_UNAVAILABLE', "Can't load markets right now");
    const all = (await r.json()) as WorkerLpMarket[];
    const amm = ammClient();
    const held = await amm.lpPositions(
      owner,
      all.map((m) => new PublicKey(m.pubkey)),
    );
    const markets = await Promise.all(
      all
        .filter((m) => held.has(m.pubkey))
        .map(async (m): Promise<BackedMarket> => {
          const base = {
            pubkey: m.pubkey,
            asset: m.asset,
            direction: m.direction,
            strike: m.strike,
            endTs: m.endTs,
            depositedRaw: held.get(m.pubkey)!.toString(),
          };
          if (m.outcome === null)
            return { ...base, state: m.endTs * 1000 > Date.now() ? 'open' : 'settling' };
          const pk = new PublicKey(m.pubkey);
          const claim = await amm.simulateLpClaim(owner, pk, await amm.fetchMarket(pk));
          return claim
            ? { ...base, state: 'claimable', claimRaw: claim.toString() }
            : { ...base, state: 'done' };
        }),
    );
    return { ok: true, markets };
  } catch (e) {
    console.error(JSON.stringify({ at: 'backed', error: describe(e) }));
    return fail(503, 'BACKING_UNAVAILABLE', "Can't load your backed markets right now");
  }
}

/** An UNSIGNED claim of the wallet's share of a settled market. Works while Cushn is paused. */
export async function prepareLpClaimTx(p: {
  market: string;
  wallet: string;
}): Promise<{ ok: true; tx: string; lastValidBlockHeight: number; claimRaw: string } | Fail> {
  const k = keys(p.market, p.wallet);
  if (!k) return fail(400, 'BAD_REQUEST', 'market and wallet must be Solana addresses');
  try {
    const amm = ammClient();
    const m = await amm.fetchMarket(k.market);
    if (!m.resolved) return fail(409, 'NOT_RESOLVED', 'This market has not been settled yet');
    const claim = await amm.simulateLpClaim(k.wallet, k.market, m);
    if (!claim) return fail(409, 'NOTHING_TO_CLAIM', 'Nothing left to claim here');
    const built = await amm.buildLpClaimTx(k.wallet, k.market, m);
    return {
      ok: true,
      tx: serialize(built.tx),
      lastValidBlockHeight: built.lastValidBlockHeight,
      claimRaw: claim.toString(),
    };
  } catch (e) {
    console.error(JSON.stringify({ at: 'lp-claim-tx', error: describe(e) }));
    return fail(503, 'BACKING_UNAVAILABLE', "Can't prepare the claim right now");
  }
}
