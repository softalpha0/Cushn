import { readFileSync } from 'node:fs';
import { Keypair, PublicKey } from '@solana/web3.js';
import { CushnPmAmm, clusterConfig, marketAddress, marketIdForKey } from 'pm-amm-client';
import { type IndexerChain, type ParsedBuy, buyFromBalances } from './indexer';
import type { KeeperChain } from './keeper';
import type { ResolverChain } from './resolver';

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

/** IndexerChain backed by a Solana RPC (read-only; no keys). */
export function solanaIndexerChain(p: {
  cluster: 'devnet' | 'mainnet-beta';
  rpcUrl: string;
}): IndexerChain {
  const cfg = clusterConfig(p.cluster, p.rpcUrl);
  const amm = new CushnPmAmm(cfg);
  const usdcMint = cfg.usdcMint.toBase58();
  return {
    async signaturesFor(market, until) {
      const out: { signature: string; failed: boolean }[] = [];
      let before: string | undefined;
      for (let page = 0; page < 20; page++) {
        const sigs = await amm.connection.getSignaturesForAddress(new PublicKey(market), {
          before,
          until: until ?? undefined,
          limit: 1000,
        });
        out.push(...sigs.map((s) => ({ signature: s.signature, failed: s.err !== null })));
        if (sigs.length < 1000) break;
        before = sigs[sigs.length - 1]!.signature;
      }
      return out;
    },
    async parseBuys(market, signatures) {
      const yesMint = amm.sdk.yesMint(new PublicKey(market)).toBase58();
      const txs = await amm.connection.getParsedTransactions(signatures, {
        maxSupportedTransactionVersion: 0,
        commitment: 'confirmed',
      });
      const buys: ParsedBuy[] = [];
      // Use each transaction's own signature: batched RPC answers can come back in a different
      // order than asked (found Dec 2: a buy was saved under the market's create tx).
      txs.forEach((tx) => {
        if (!tx?.meta || tx.meta.err) return;
        const signature = tx.transaction.signatures[0];
        if (!signature || !signatures.includes(signature)) return;
        if (!(tx.meta.logMessages ?? []).some((l) => l.includes('Instruction: Swap'))) return;
        const map = (b: NonNullable<typeof tx.meta.preTokenBalances>) =>
          b.map((x) => ({
            accountIndex: x.accountIndex,
            mint: x.mint,
            owner: x.owner,
            amount: x.uiTokenAmount.amount,
          }));
        const buy = buyFromBalances({
          signature,
          market,
          yesMint,
          usdcMint,
          blockTime: tx.blockTime ?? null,
          pre: map(tx.meta.preTokenBalances ?? []),
          post: map(tx.meta.postTokenBalances ?? []),
        });
        if (buy) buys.push(buy);
      });
      return buys;
    },
  };
}

/** ResolverChain: read a market's resolution and resolve it as the authority. */
export function pmAmmResolverChain(p: {
  cluster: 'devnet' | 'mainnet-beta';
  rpcUrl: string;
  authority: Keypair;
}): ResolverChain {
  const amm = new CushnPmAmm(clusterConfig(p.cluster, p.rpcUrl), p.authority);
  return {
    async marketState(pubkey) {
      const m = await amm.fetchMarket(new PublicKey(pubkey));
      // pm-AMM Side enum: 0 = Yes, 1 = No.
      const winning = m.resolved
        ? m.winningSide === 0
          ? 'yes'
          : m.winningSide === 1
            ? 'no'
            : null
        : null;
      return { resolved: m.resolved, winning };
    },
    resolve: (pubkey, side) => amm.resolve(new PublicKey(pubkey), side),
  };
}
