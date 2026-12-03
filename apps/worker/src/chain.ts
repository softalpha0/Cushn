import { readFileSync } from 'node:fs';
import { Keypair, PublicKey } from '@solana/web3.js';
import {
  CushnPmAmm,
  clusterConfig,
  marketAddress,
  marketIdForKey,
  marketState,
} from 'pm-amm-client';
import {
  type IndexerChain,
  type ParsedBuy,
  type ParsedRedeem,
  buyFromBalances,
  redeemFromBalances,
} from './indexer';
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
    async parseActivity(market, signatures) {
      const yesMint = amm.sdk.yesMint(new PublicKey(market)).toBase58();
      const noMint = amm.sdk.noMint(new PublicKey(market)).toBase58();
      const txs = await amm.connection.getParsedTransactions(signatures, {
        maxSupportedTransactionVersion: 0,
        commitment: 'confirmed',
      });
      const buys: ParsedBuy[] = [];
      const redeems: ParsedRedeem[] = [];
      // Use each transaction's own signature: batched RPC answers can come back in a different
      // order than asked (bug 2: a buy was saved under the market's create tx).
      txs.forEach((tx) => {
        if (!tx?.meta || tx.meta.err) return;
        const signature = tx.transaction.signatures[0];
        if (!signature || !signatures.includes(signature)) return;
        const logs = tx.meta.logMessages ?? [];
        const map = (b: NonNullable<typeof tx.meta.preTokenBalances>) =>
          b.map((x) => ({
            accountIndex: x.accountIndex,
            mint: x.mint,
            owner: x.owner,
            amount: x.uiTokenAmount.amount,
          }));
        const pre = map(tx.meta.preTokenBalances ?? []);
        const post = map(tx.meta.postTokenBalances ?? []);
        if (logs.some((l) => l.includes('Instruction: Swap'))) {
          const buy = buyFromBalances({
            signature,
            market,
            yesMint,
            usdcMint,
            blockTime: tx.blockTime ?? null,
            pre,
            post,
          });
          if (buy) buys.push(buy);
        } else if (logs.some((l) => l.includes('Instruction: ClaimWinnings'))) {
          const r = redeemFromBalances({ signature, market, yesMint, noMint, usdcMint, pre, post });
          if (r) redeems.push(r);
        }
      });
      return { buys, redeems };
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
      // Shared helper: winningSide 0 = unresolved, 1 = YES, 2 = NO (bug 3: was guessed as 0/1).
      const winning = m.resolved ? marketState(m).winner : null;
      return { resolved: m.resolved, winning };
    },
    resolve: (pubkey, side) => amm.resolve(new PublicKey(pubkey), side),
    reclaim: (pubkey) => amm.reclaim(new PublicKey(pubkey)),
  };
}
