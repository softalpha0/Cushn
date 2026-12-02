import { readFileSync } from 'node:fs';
import { Keypair, PublicKey } from '@solana/web3.js';
import { CushnPmAmm, clusterConfig, marketAddress, marketIdForKey } from 'pm-amm-client';
import type { KeeperChain } from './keeper';

/**
 * AUTHORITY_KEYPAIR is either the keypair JSON itself ("[12,34,...]", how it's pasted into
 * Render) or a path to the file (local dev). The key is never logged.
 */
export function loadKeypair(value: string): Keypair {
  const text = value.trim().startsWith('[') ? value : readFileSync(value, 'utf8');
  const bytes = JSON.parse(text) as number[];
  if (!Array.isArray(bytes) || bytes.length !== 64)
    throw new Error('AUTHORITY_KEYPAIR is not a keypair');
  return Keypair.fromSecretKey(Uint8Array.from(bytes));
}

/** KeeperChain backed by the real pm-AMM program. */
export function pmAmmChain(p: {
  cluster: 'devnet' | 'mainnet-beta';
  rpcUrl: string;
  authority: Keypair;
}): KeeperChain {
  const amm = new CushnPmAmm(clusterConfig(p.cluster, p.rpcUrl), p.authority);
  return {
    authority: p.authority.publicKey.toBase58(),
    addressFor(key) {
      const marketId = marketIdForKey(key);
      return { marketId, pubkey: marketAddress(marketId).toBase58() };
    },
    exists: (pubkey) => amm.marketExists(new PublicKey(pubkey)),
    firstSignature: (pubkey) => amm.firstSignature(new PublicKey(pubkey)),
    async create(c) {
      const r = await amm.createScheduledMarket(c);
      return { signature: r.signature };
    },
    balances: () => amm.authorityBalances(),
  };
}
