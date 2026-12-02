import { schema } from 'db';
import { and, asc, eq, gt, isNull, or } from 'drizzle-orm';

/**
 * Indexer (DP-6): reads Cushn markets' transactions from the chain and records each cover buy in
 * `covers` (DS-2). The chain is the source of truth; `buy_tx` is unique, so re-reading the same
 * transaction (restart, nightly re-index) never creates a duplicate.
 */

/** A YES buy found in a transaction (raw 6-dp amounts). */
export interface ParsedBuy {
  signature: string;
  wallet: string;
  tokensRaw: bigint;
  costRaw: bigint;
  feeRaw: bigint;
  blockTime: number | null;
}

export interface IndexerChain {
  /** Signatures touching `market`, newest first, stopping before `until` (exclusive). */
  signaturesFor(
    market: string,
    until: string | null,
  ): Promise<{ signature: string; failed: boolean }[]>;
  /** YES buys and redeems in these transactions on this market (anything else is skipped). */
  parseActivity(
    market: string,
    signatures: string[],
  ): Promise<{ buys: ParsedBuy[]; redeems: ParsedRedeem[] }>;
}

/** A redeem ("claim winnings") found in a transaction (F-07). */
export interface ParsedRedeem {
  signature: string;
  wallet: string;
  payoutRaw: bigint;
}

export interface IndexerDeps {
  // eslint-disable-next-line @typescript-eslint/no-explicit-any -- drizzle instances differ by driver
  db: any;
  chain: IndexerChain;
  /** Cushn's own wallets (D-6): their buys are recorded but marked internal. */
  internalWallets: Set<string>;
  nowMs?: () => number;
  log?: { info: (o: object, m: string) => void; error: (o: object, m: string) => void };
}

const raw6 = (v: bigint) => {
  const whole = v / 1_000_000n;
  const frac = (v % 1_000_000n).toString().padStart(6, '0');
  return `${whole}.${frac}`;
};
const DAY_MS = 86_400_000;
const BATCH = 50;

export class Indexer {
  private running = false;
  constructor(private readonly d: IndexerDeps) {}

  /** Markets worth polling: not resolved, or ended less than 2 days ago. */
  private async activeMarkets() {
    const cutoff = new Date((this.d.nowMs ?? Date.now)() - 2 * DAY_MS);
    return (await this.d.db
      .select()
      .from(schema.markets)
      .where(
        or(isNull(schema.markets.outcome), gt(schema.markets.endTs, cutoff)),
      )) as (typeof schema.markets.$inferSelect)[];
  }

  /** One pass. `full` ignores cursors and re-reads every market's whole history (nightly job). */
  async run(full = false): Promise<{ markets: number; buys: number }> {
    if (this.running) return { markets: 0, buys: 0 };
    this.running = true;
    let buys = 0;
    try {
      const markets = full
        ? ((await this.d.db
            .select()
            .from(schema.markets)) as (typeof schema.markets.$inferSelect)[])
        : await this.activeMarkets();
      for (const m of markets) {
        try {
          buys += await this.indexMarket(m, full);
        } catch (err) {
          this.d.log?.error(
            { market: m.pubkey, error: err instanceof Error ? err.message : String(err) },
            'indexing failed for market',
          );
        }
      }
      return { markets: markets.length, buys };
    } finally {
      this.running = false;
    }
  }

  private async indexMarket(m: typeof schema.markets.$inferSelect, full: boolean): Promise<number> {
    const sigs = await this.d.chain.signaturesFor(m.pubkey, full ? null : m.lastIndexedSig);
    if (sigs.length === 0) return 0;
    const ok = sigs
      .filter((s) => !s.failed)
      .map((s) => s.signature)
      .reverse(); // oldest first
    let inserted = 0;
    for (let i = 0; i < ok.length; i += BATCH) {
      const { buys, redeems } = await this.d.chain.parseActivity(m.pubkey, ok.slice(i, i + BATCH));
      for (const b of buys) {
        const rows = await this.d.db
          .insert(schema.covers)
          .values({
            wallet: b.wallet,
            marketId: m.id,
            tokens: raw6(b.tokensRaw),
            costUsdc: raw6(b.costRaw),
            feeUsdc: raw6(b.feeRaw),
            buyTx: b.signature,
            isInternal: this.d.internalWallets.has(b.wallet),
            ...(b.blockTime ? { createdAt: new Date(b.blockTime * 1000) } : {}),
          })
          .onConflictDoNothing()
          .returning({ id: schema.covers.id });
        inserted += rows.length;
      }
      // Redeems: mark that wallet's covers in this market redeemed. redeem_tx is unique, so it goes
      // on one row (the oldest without one); every row gets status 'redeemed'.
      for (const r of redeems) {
        const rows = (await this.d.db
          .select({ id: schema.covers.id, redeemTx: schema.covers.redeemTx })
          .from(schema.covers)
          .where(and(eq(schema.covers.marketId, m.id), eq(schema.covers.wallet, r.wallet)))
          .orderBy(asc(schema.covers.id))) as { id: number; redeemTx: string | null }[];
        if (rows.length === 0 || rows.some((x) => x.redeemTx === r.signature)) continue;
        await this.d.db
          .update(schema.covers)
          .set({ status: 'redeemed' })
          .where(and(eq(schema.covers.marketId, m.id), eq(schema.covers.wallet, r.wallet)));
        const target = rows.find((x) => x.redeemTx === null);
        if (target)
          await this.d.db
            .update(schema.covers)
            .set({ redeemTx: r.signature })
            .where(eq(schema.covers.id, target.id));
        this.d.log?.info(
          { market: m.pubkey, wallet: r.wallet, payoutRaw: r.payoutRaw.toString() },
          'redeem indexed',
        );
      }
    }
    // Move the cursor to the newest signature seen (only after every batch succeeded).
    await this.d.db
      .update(schema.markets)
      .set({ lastIndexedSig: sigs[0]!.signature })
      .where(and(eq(schema.markets.id, m.id)));
    if (inserted > 0) this.d.log?.info({ market: m.pubkey, inserted }, 'covers indexed');
    return inserted;
  }
}

/**
 * Pull a YES buy out of a parsed transaction's token balance changes. The buyer is the owner whose
 * YES balance went up and whose USDC went down; the pool's share is what the market-owned vault
 * received; the fee (2%: DAO + creator) is the rest. Exported for tests.
 */
export function buyFromBalances(p: {
  signature: string;
  market: string;
  yesMint: string;
  usdcMint: string;
  blockTime: number | null;
  pre: { accountIndex: number; mint: string; owner?: string; amount: string }[];
  post: { accountIndex: number; mint: string; owner?: string; amount: string }[];
}): ParsedBuy | null {
  const delta = (mint: string, owner: string) => {
    let d = 0n;
    for (const a of p.post) if (a.mint === mint && a.owner === owner) d += BigInt(a.amount);
    for (const a of p.pre) if (a.mint === mint && a.owner === owner) d -= BigInt(a.amount);
    return d;
  };
  const owners = new Set([...p.pre, ...p.post].map((a) => a.owner).filter((o): o is string => !!o));
  for (const owner of owners) {
    if (owner === p.market) continue;
    const yes = delta(p.yesMint, owner);
    const usdc = delta(p.usdcMint, owner);
    if (yes > 0n && usdc < 0n) {
      const cost = -usdc;
      const toPool = delta(p.usdcMint, p.market);
      const fee = toPool > 0n && toPool <= cost ? cost - toPool : 0n;
      return {
        signature: p.signature,
        wallet: owner,
        tokensRaw: yes,
        costRaw: cost,
        feeRaw: fee,
        blockTime: p.blockTime,
      };
    }
  }
  return null;
}

/**
 * Pull a redeem out of a claim-winnings transaction's balance changes: the redeemer is the owner
 * whose YES or NO balance went down (burned); payout is their USDC increase (0 for a loss).
 * Exported for tests.
 */
export function redeemFromBalances(p: {
  signature: string;
  market: string;
  yesMint: string;
  noMint: string;
  usdcMint: string;
  pre: { accountIndex: number; mint: string; owner?: string; amount: string }[];
  post: { accountIndex: number; mint: string; owner?: string; amount: string }[];
}): ParsedRedeem | null {
  const delta = (mint: string, owner: string) => {
    let d = 0n;
    for (const a of p.post) if (a.mint === mint && a.owner === owner) d += BigInt(a.amount);
    for (const a of p.pre) if (a.mint === mint && a.owner === owner) d -= BigInt(a.amount);
    return d;
  };
  const owners = new Set([...p.pre, ...p.post].map((a) => a.owner).filter((o): o is string => !!o));
  for (const owner of owners) {
    if (owner === p.market) continue;
    if (delta(p.yesMint, owner) < 0n || delta(p.noMint, owner) < 0n) {
      const usdc = delta(p.usdcMint, owner);
      return { signature: p.signature, wallet: owner, payoutRaw: usdc > 0n ? usdc : 0n };
    }
  }
  return null;
}
