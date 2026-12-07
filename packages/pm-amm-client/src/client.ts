import { AnchorProvider, Wallet } from '@anchor-lang/core';
import { createHash } from 'node:crypto';
import { CU, PROTOCOL_DAO, PmAmmClient, deriveMarketPda, type MarketAccount } from '@pm-amm/sdk';
import {
  createAssociatedTokenAccountIdempotentInstruction,
  getAssociatedTokenAddressSync,
} from '@solana/spl-token';
import {
  ComputeBudgetProgram,
  Connection,
  Keypair,
  PublicKey,
  Transaction,
  TransactionMessage,
  VersionedTransaction,
  type TransactionInstruction,
} from '@solana/web3.js';
import { PM_AMM_PROGRAM_ID, USDC_BASE, type ClusterConfig } from './config';
import { marketState, quoteSwap, type MarketState } from './helpers';

/** pm-AMM on-chain limits (https://predict-pm-amm.dev/llms.txt, "Limits enforced on-chain"). */
export const MIN_DURATION_SECS = 300;
/**
 * The SDK sets end_ts = local clock + duration when it builds the transaction, and the program
 * checks end_ts against the chain clock when the transaction runs. Transit time eats into the
 * margin, so exactly 300 s fails with InvalidDuration (6012), as seen on devnet Dec 1.
 * Cushn never asks for less than 300 s + a 30 s buffer.
 */
export const MIN_SAFE_DURATION_SECS = MIN_DURATION_SECS + 30;
export const MAX_NAME_BYTES = 64;

export type Side = 'yes' | 'no';

/** USDC (base units) paid by claim_winnings, from its "Settled: N USDC paid" log line. */
export function parseReclaimLogs(logs: string[]): bigint {
  for (const l of logs) {
    const m = /Settled: (\d+) USDC paid/.exec(l);
    if (m) return BigInt(m[1]!);
  }
  return 0n;
}

export interface CreateMarketParams {
  name: string;
  durationSecs: number;
  /** Starting YES price in basis points (100..9900). */
  initialPriceBps: number;
  /** Seed liquidity in whole USDC (human units, e.g. 20 = 20 USDC). */
  seedUsdc: number;
}

export interface BuyYesQuote {
  market: PublicKey;
  /** Number of YES tokens asked for (1 token pays 1 USDC if YES). */
  tokens: number;
  /** USDC to send, raw 6-dp units, including the 2% fee. */
  usdcInRaw: number;
  /** The 2% fee inside usdcInRaw, raw units. */
  feeRaw: number;
  /** YES tokens expected, raw 6-dp units (≥ tokens × 1e6). */
  expectedYesRaw: number;
  /** Minimum YES accepted (slippage protection), raw units. */
  minYesRaw: number;
  /** YES price before the buy, 0..1. */
  priceBefore: number;
  quotedAt: number;
}

export function validateCreateMarket(p: CreateMarketParams): void {
  const nameBytes = Buffer.byteLength(p.name, 'utf8');
  if (nameBytes < 1 || nameBytes > MAX_NAME_BYTES) {
    throw new Error(`Market name must be 1-${MAX_NAME_BYTES} bytes (got ${nameBytes})`);
  }
  if (!Number.isInteger(p.durationSecs) || p.durationSecs < MIN_SAFE_DURATION_SECS) {
    throw new Error(
      `Duration must be a whole number ≥ ${MIN_SAFE_DURATION_SECS} s (pm-AMM minimum ${MIN_DURATION_SECS} s + transit buffer; got ${p.durationSecs})`,
    );
  }
  if (!Number.isInteger(p.initialPriceBps) || p.initialPriceBps < 100 || p.initialPriceBps > 9900) {
    throw new Error(`initialPriceBps must be 100-9900 (got ${p.initialPriceBps})`);
  }
  if (!(p.seedUsdc > 0)) throw new Error(`Seed must be > 0 USDC (got ${p.seedUsdc})`);
}

/**
 * Smallest USDC input (raw units) whose quoted YES output is at least `yesRaw`.
 * pm-AMM swaps are priced by input; Cushn sells cover by tokens, so we search the
 * official quote function (monotonic in the input) by bisection.
 */
export function usdcForYes(m: MarketAccount, yesRaw: number, now?: number): number {
  if (!Number.isInteger(yesRaw) || yesRaw <= 0)
    throw new Error(`yesRaw must be a positive integer`);
  const out = (usdcIn: number) => quoteSwap(m, 'usdcToYes', usdcIn, now).out;
  // Buying N YES can never cost more than ~N / 0.98 while the price is below 1; 2N is a safe ceiling.
  let hi = yesRaw * 2;
  if (out(hi) < yesRaw)
    throw new Error('Not enough liquidity in this market for that many YES tokens');
  let lo = 0;
  while (hi - lo > 1) {
    const mid = Math.floor((lo + hi) / 2);
    if (out(mid) >= yesRaw) hi = mid;
    else lo = mid;
  }
  return hi;
}

/**
 * Seconds a buy may take between quote and execution (reading the sheet, approving in the wallet).
 * pm-AMM liquidity decays over time, so the same USDC buys slightly fewer YES later; quoting the
 * input for `now + BUY_GRACE_SECS` keeps the promised payout. Found Dec 2 (Feature 10): a buy
 * quoted for "now" filled 99.85 of 100 YES.
 */
export const BUY_GRACE_SECS = 60;

/**
 * Quote buying exactly `tokens` YES (1 YES pays 1 USDC if hit). The on-chain minimum is the full
 * `tokens`: the buy either delivers what the screen promised or fails (E-05), never fills short.
 */
export function quoteBuyYesFromAccount(
  market: PublicKey,
  m: MarketAccount,
  tokens: number,
  now = Math.floor(Date.now() / 1000),
): BuyYesQuote {
  if (!Number.isInteger(tokens) || tokens <= 0)
    throw new Error(`tokens must be a positive integer`);
  const yesRaw = tokens * USDC_BASE;
  const endTs = Number(m.endTs);
  // Quote for later, but never past the market's end (the program refuses swaps after it anyway).
  const later = Math.min(now + BUY_GRACE_SECS, endTs - 1);
  const usdcInRaw = Math.max(usdcForYes(m, yesRaw, now), usdcForYes(m, yesRaw, later));
  const q = quoteSwap(m, 'usdcToYes', usdcInRaw, now);
  return {
    market,
    tokens,
    usdcInRaw,
    feeRaw: q.fee,
    expectedYesRaw: q.out,
    minYesRaw: yesRaw,
    priceBefore: marketState(m, now).price,
    quotedAt: now,
  };
}

/** Largest pm-AMM market id the SDK uses (48 bits). */
const U48 = 2n ** 48n;

/**
 * Market id from a stable key (D-1 market key: asset, direction, strike, end). The market's
 * address is derived from this id, and Solana can't create the same address twice, so the same
 * key can never produce two markets, even across worker restarts or retries.
 */
export function marketIdForKey(key: string): bigint {
  const digest = createHash('sha256').update(`cushn:v1:${key}`).digest();
  return digest.readBigUInt64LE(0) % U48;
}

export function marketAddress(marketId: bigint): PublicKey {
  return deriveMarketPda(PM_AMM_PROGRAM_ID, marketId);
}

export interface ScheduledMarketParams {
  marketId: bigint;
  /** Exact end time, unix seconds (a scheduled expiry, BR-05). */
  endTs: number;
  name: string;
  initialPriceBps: number;
  /** Seed in raw 6-dp USDC units. */
  seedRaw: bigint;
}

/** Cushn's pm-AMM client. Signing calls need a keypair (worker / scripts). */
export class CushnPmAmm {
  readonly sdk: PmAmmClient;
  readonly connection: Connection;

  constructor(
    readonly config: ClusterConfig,
    readonly signer?: Keypair,
  ) {
    this.connection = new Connection(config.rpcUrl, 'confirmed');
    if (signer) {
      const provider = new AnchorProvider(this.connection, new Wallet(signer), {
        commitment: 'confirmed',
      });
      this.sdk = PmAmmClient.fromProvider(provider, PM_AMM_PROGRAM_ID, config.usdcMint);
    } else {
      this.sdk = PmAmmClient.readOnly(this.connection, PM_AMM_PROGRAM_ID, config.usdcMint);
    }
  }

  /** Create a binary market and seed it in one transaction. The signer becomes its only resolver. */
  async createMarket(p: CreateMarketParams) {
    validateCreateMarket(p);
    const r = await this.sdk.send.createMarket({
      name: p.name,
      durationSecs: p.durationSecs,
      initialPriceBps: p.initialPriceBps,
      depositUsdc: p.seedUsdc,
    });
    return { marketId: r.marketId, market: new PublicKey(r.marketPda), signature: r.signature };
  }

  /**
   * Create + seed a market that ends exactly at `endTs`, in one transaction. The SDK's
   * `send.createMarket` sets end = local clock + duration and picks a random id; Cushn needs an
   * exact scheduled end and a deterministic id, so it uses the SDK's instruction builders.
   */
  async createScheduledMarket(p: ScheduledMarketParams) {
    if (!this.signer) throw new Error('createScheduledMarket needs a signer');
    const ixs = await this.buildScheduledMarketIxs(this.signer.publicKey, p);
    const signature = await this.sdk.sendIxs(ixs);
    return { marketId: p.marketId, market: marketAddress(p.marketId), signature };
  }

  /** The instructions for createScheduledMarket (also used to simulate it). */
  async buildScheduledMarketIxs(authority: PublicKey, p: ScheduledMarketParams) {
    const nowSecs = Math.floor(Date.now() / 1000);
    validateCreateMarket({
      name: p.name,
      durationSecs: p.endTs - nowSecs,
      initialPriceBps: p.initialPriceBps,
      seedUsdc: Number(p.seedRaw) / USDC_BASE,
    });
    const market = marketAddress(p.marketId);
    const ata = getAssociatedTokenAddressSync(this.config.usdcMint, authority);
    if (!(await this.connection.getAccountInfo(ata))) {
      throw new Error('Authority has no USDC token account');
    }
    return [
      ComputeBudgetProgram.setComputeUnitLimit({ units: CU.HEAVY }),
      await this.sdk.ix.initializeMarket({
        authority,
        marketId: p.marketId,
        endTs: p.endTs,
        name: p.name,
        initialPriceBps: p.initialPriceBps,
        collateralMint: this.config.usdcMint,
      }),
      await this.sdk.ix.depositLiquidity({
        signer: authority,
        market,
        amount: p.seedRaw,
        collateralMint: this.config.usdcMint,
      }),
    ];
  }

  /** True if an account already exists at the market address. */
  async marketExists(market: PublicKey): Promise<boolean> {
    return (await this.connection.getAccountInfo(market)) !== null;
  }

  /** Oldest transaction signature touching an address (the create tx for a market). */
  async firstSignature(address: PublicKey): Promise<string | null> {
    let before: string | undefined;
    let oldest: string | null = null;
    for (let page = 0; page < 10; page++) {
      const sigs = await this.connection.getSignaturesForAddress(address, { before, limit: 1000 });
      if (sigs.length === 0) break;
      oldest = sigs[sigs.length - 1]!.signature;
      if (sigs.length < 1000) break;
      before = oldest;
    }
    return oldest;
  }

  /** SOL (lamports) and USDC (raw) held by the signer. */
  async authorityBalances(): Promise<{ lamports: number; usdcRaw: bigint }> {
    if (!this.signer) throw new Error('authorityBalances needs a signer');
    const owner = this.signer.publicKey;
    const [lamports, usdcRaw] = await Promise.all([
      this.connection.getBalance(owner),
      this.connection
        .getTokenAccountBalance(getAssociatedTokenAddressSync(this.config.usdcMint, owner))
        .then((r) => BigInt(r.value.amount))
        .catch(() => 0n),
    ]);
    return { lamports, usdcRaw };
  }

  /**
   * Unsigned "buy YES" transaction for a trader to sign in their wallet (F-04). The trader pays
   * the fee and any token-account rent; Cushn never signs or holds funds. Token accounts are
   * created idempotently (YES, NO, and the DAO / creator fee accounts if missing).
   */
  async buildBuyYesTx(trader: PublicKey, q: BuyYesQuote, market: MarketAccount) {
    const mint = market.collateralMint;
    const yesMint = this.sdk.yesMint(q.market);
    const noMint = this.sdk.noMint(q.market);
    const wanted: [PublicKey, PublicKey][] = [
      [yesMint, trader],
      [noMint, trader],
      [mint, PROTOCOL_DAO],
    ];
    if (!market.authority.equals(trader)) wanted.push([mint, market.authority]);
    const atas = wanted.map(([m, owner]) => getAssociatedTokenAddressSync(m, owner, true));
    const infos = await this.connection.getMultipleAccountsInfo(atas);
    const pre: TransactionInstruction[] = [];
    wanted.forEach(([m, owner], i) => {
      if (!infos[i])
        pre.push(createAssociatedTokenAccountIdempotentInstruction(trader, atas[i]!, owner, m));
    });
    const swap = await this.sdk.ix.swap({
      signer: trader,
      market: q.market,
      direction: 'usdcToYes',
      amountIn: q.usdcInRaw,
      minOutput: q.minYesRaw,
      creatorAuthority: market.authority,
      collateralMint: mint,
    });
    const { blockhash, lastValidBlockHeight } =
      await this.connection.getLatestBlockhash('confirmed');
    const tx = new Transaction({ feePayer: trader, blockhash, lastValidBlockHeight }).add(
      ComputeBudgetProgram.setComputeUnitLimit({ units: CU.HEAVY }),
      ...pre,
      swap,
    );
    const rent = pre.length > 0 ? await this.connection.getMinimumBalanceForRentExemption(165) : 0;
    return { tx, lastValidBlockHeight, newAccounts: pre.length, rentLamports: rent * pre.length };
  }

  /**
   * Unsigned redeem ("claim winnings") transaction for a trader (F-07). After resolution it burns
   * the trader's YES and NO tokens and pays the winning side 1 USDC each (BR-02). Missing token
   * accounts are created idempotently, as the SDK's own send does.
   */
  async buildRedeemTx(trader: PublicKey, market: PublicKey, m: MarketAccount) {
    const mint = m.collateralMint;
    const yesMint = this.sdk.yesMint(market);
    const noMint = this.sdk.noMint(market);
    const pre = [yesMint, noMint, mint].map((t) =>
      createAssociatedTokenAccountIdempotentInstruction(
        trader,
        getAssociatedTokenAddressSync(t, trader, true),
        trader,
        t,
      ),
    );
    const ix = await this.sdk.ix.claimWinnings({ signer: trader, market, collateralMint: mint });
    const { blockhash, lastValidBlockHeight } =
      await this.connection.getLatestBlockhash('confirmed');
    const tx = new Transaction({ feePayer: trader, blockhash, lastValidBlockHeight }).add(
      ComputeBudgetProgram.setComputeUnitLimit({ units: CU.HEAVY }),
      ...pre,
      ix,
    );
    return { tx, lastValidBlockHeight };
  }

  /**
   * Reclaim (Feature 19, Dec 3): after a market resolves, get the creator's leftover back.
   * claim_lp_residuals moves the pool's remaining YES+NO tokens to the LP (allowed after
   * resolution; withdraw_liquidity is not: MarketAlreadyResolved), then claim_winnings pays the
   * winning side 1 USDC each and burns the rest. Traders' tokens stay fully backed.
   */
  async buildReclaimIxs(authority: PublicKey, market: PublicKey, m: MarketAccount) {
    const mint = m.collateralMint;
    const pre = [this.sdk.yesMint(market), this.sdk.noMint(market), mint].map((t) =>
      createAssociatedTokenAccountIdempotentInstruction(
        authority,
        getAssociatedTokenAddressSync(t, authority, true),
        authority,
        t,
      ),
    );
    return [
      ComputeBudgetProgram.setComputeUnitLimit({ units: CU.HEAVY }),
      ...pre,
      await this.sdk.ix.claimLpResiduals({ signer: authority, market }),
      await this.sdk.ix.claimWinnings({ signer: authority, market, collateralMint: mint }),
    ];
  }

  /**
   * Simulate, then send, a reclaim for a resolved market this signer created. Nothing is sent
   * when the simulation fails (no fee). Returns the USDC paid back, read from the program's log.
   */
  async reclaim(market: PublicKey): Promise<{ signature: string; usdcRaw: bigint }> {
    if (!this.signer) throw new Error('reclaim needs a signer');
    const authority = this.signer.publicKey;
    const m = await this.fetchMarket(market);
    if (!m.resolved) throw new Error('Market is not resolved yet');
    if (!m.authority.equals(authority)) throw new Error('NOT_OUR_MARKET');
    const ixs = await this.buildReclaimIxs(authority, market, m);
    const { blockhash } = await this.connection.getLatestBlockhash('confirmed');
    const sim = await this.connection.simulateTransaction(
      new VersionedTransaction(
        new TransactionMessage({
          payerKey: authority,
          recentBlockhash: blockhash,
          instructions: ixs,
        }).compileToLegacyMessage(),
      ),
      { sigVerify: false, replaceRecentBlockhash: true },
    );
    const logs = sim.value.logs ?? [];
    if (sim.value.err) {
      const anchor = logs.find((l) => l.includes('Error Message:'));
      throw new Error(
        `Reclaim simulation failed: ${anchor?.split('Error Message:')[1]?.trim() ?? JSON.stringify(sim.value.err)}`,
      );
    }
    const usdcRaw = parseReclaimLogs(logs);
    const signature = await this.sdk.sendIxs(ixs);
    return { signature, usdcRaw };
  }

  /**
   * Feature 27 (outside depositors): an UNSIGNED deposit of `amountRaw` USDC into a market's pool.
   * pm-AMM gives the depositor their own LP position (PDA [lp, market, owner]); Cushn never holds it.
   */
  async buildDepositTx(
    depositor: PublicKey,
    market: PublicKey,
    m: MarketAccount,
    amountRaw: bigint,
  ) {
    const ix = await this.sdk.ix.depositLiquidity({
      signer: depositor,
      market,
      amount: amountRaw,
      collateralMint: m.collateralMint,
    });
    const { blockhash, lastValidBlockHeight } =
      await this.connection.getLatestBlockhash('confirmed');
    const tx = new Transaction({ feePayer: depositor, blockhash, lastValidBlockHeight }).add(
      ComputeBudgetProgram.setComputeUnitLimit({ units: CU.HEAVY }),
      ix,
    );
    return { tx, lastValidBlockHeight };
  }

  /** Feature 27: an UNSIGNED claim of a depositor's share after resolution (same steps as reclaim). */
  async buildLpClaimTx(owner: PublicKey, market: PublicKey, m: MarketAccount) {
    const ixs = await this.buildReclaimIxs(owner, market, m);
    const { blockhash, lastValidBlockHeight } =
      await this.connection.getLatestBlockhash('confirmed');
    const tx = new Transaction({ feePayer: owner, blockhash, lastValidBlockHeight }).add(...ixs);
    return { tx, lastValidBlockHeight };
  }

  /**
   * Feature 27: the USDC a depositor's claim would pay now, by simulation (nothing is sent).
   * null = nothing left to claim (already claimed, or the simulation fails).
   */
  async simulateLpClaim(
    owner: PublicKey,
    market: PublicKey,
    m: MarketAccount,
  ): Promise<bigint | null> {
    const ixs = await this.buildReclaimIxs(owner, market, m);
    const { blockhash } = await this.connection.getLatestBlockhash('confirmed');
    const sim = await this.connection.simulateTransaction(
      new VersionedTransaction(
        new TransactionMessage({
          payerKey: owner,
          recentBlockhash: blockhash,
          instructions: ixs,
        }).compileToLegacyMessage(),
      ),
      { sigVerify: false, replaceRecentBlockhash: true },
    );
    if (sim.value.err) return null;
    const paid = parseReclaimLogs(sim.value.logs ?? []);
    return paid > 0n ? paid : null;
  }

  /**
   * Feature 27: which of these markets the owner has an LP position in, with USDC deposited.
   * One getMultipleAccountsInfo call per 100 markets to find them, then a fetch for each found.
   */
  async lpPositions(owner: PublicKey, markets: PublicKey[]): Promise<Map<string, bigint>> {
    const out = new Map<string, bigint>();
    for (let i = 0; i < markets.length; i += 100) {
      const chunk = markets.slice(i, i + 100);
      const infos = await this.connection.getMultipleAccountsInfo(
        chunk.map((mk) => this.sdk.lpPosition(mk, owner)),
      );
      await Promise.all(
        chunk.map(async (mk, j) => {
          if (!infos[j]) return;
          const lp = await this.sdk.fetchLpPosition(mk, owner);
          if (lp) out.set(mk.toBase58(), BigInt(lp.collateralDeposited.toString()));
        }),
      );
    }
    return out;
  }

  /** Add liquidity (whole USDC). */
  async deposit(market: PublicKey, usdc: number): Promise<string> {
    if (!(usdc > 0)) throw new Error(`Deposit must be > 0 USDC`);
    return this.sdk.send.depositLiquidity(market, usdc);
  }

  async fetchMarket(market: PublicKey): Promise<MarketAccount> {
    const m = await this.sdk.fetchMarket(market);
    if (!m) throw new Error(`No pm-AMM market at ${market.toBase58()}`);
    return m;
  }

  async state(market: PublicKey): Promise<MarketState> {
    return marketState(await this.fetchMarket(market));
  }

  /** Quote the USDC cost (fee included) of `tokens` YES. */
  async quoteBuyYes(market: PublicKey, tokens: number): Promise<BuyYesQuote> {
    return quoteBuyYesFromAccount(market, await this.fetchMarket(market), tokens);
  }

  /** Execute a quote. Fails on-chain (SlippageExceeded) if the price moved too much. */
  async buyYes(q: BuyYesQuote): Promise<string> {
    return this.sdk.send.swap(q.market, 'usdcToYes', q.usdcInRaw, q.minYesRaw);
  }

  /** Resolve (authority only, after end_ts — pm-AMM rule). */
  async resolve(market: PublicKey, side: Side): Promise<string> {
    return this.sdk.send.resolveMarket(market, side);
  }

  /** Redeem winning tokens 1:1 for USDC (pm-AMM `claimWinnings`). */
  async redeem(market: PublicKey): Promise<string> {
    return this.sdk.send.claimWinnings(market);
  }

  /** Token balances for an owner, raw 6-dp units (0 if the account doesn't exist yet). */
  async balances(owner: PublicKey, market: PublicKey) {
    const read = async (mint: PublicKey) => {
      try {
        const ata = getAssociatedTokenAddressSync(mint, owner, true);
        return Number((await this.connection.getTokenAccountBalance(ata)).value.amount);
      } catch {
        return 0;
      }
    };
    const [usdc, yes, no] = await Promise.all([
      read(this.config.usdcMint),
      read(this.sdk.yesMint(market)),
      read(this.sdk.noMint(market)),
    ]);
    return { usdc, yes, no };
  }
}
