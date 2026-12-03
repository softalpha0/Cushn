import { PGlite } from '@electric-sql/pglite';
import { Keypair } from '@solana/web3.js';
import { runMigrations, schema } from 'db';
import { eq } from 'drizzle-orm';
import { drizzle } from 'drizzle-orm/pglite';
import { beforeEach, describe, expect, it } from 'vitest';
import {
  type IndexerChain,
  Indexer,
  type ParsedBuy,
  buyFromBalances,
  redeemFromBalances,
} from './indexer';
import { buildServer, coverStatus } from './server';

const MKT = 'Mkt1111111111111111111111111111111111111111';
const ME = Keypair.generate().publicKey.toBase58();
const OTHER = Keypair.generate().publicKey.toBase58();

let db: ReturnType<typeof drizzle<typeof schema>>;
let marketId: number;
beforeEach(async () => {
  const pg = new PGlite();
  await runMigrations(pg);
  db = drizzle(pg, { schema });
  const [m] = await db
    .insert(schema.markets)
    .values({
      pubkey: MKT,
      marketId: 1n,
      asset: 'SOL',
      direction: 'down',
      strike: '66',
      endTs: new Date(Date.UTC(2026, 11, 2, 13, 30)),
      seedUsdc: '500',
      status: 'live',
      createTx: 'create1',
    })
    .returning();
  marketId = m!.id;
});

/** Fake chain: a list of transactions (newest last) and the buys inside them. */
function chain(
  txs: {
    sig: string;
    buy?: Omit<ParsedBuy, 'signature'>;
    redeem?: { wallet: string; payoutRaw: bigint };
    failed?: boolean;
  }[],
) {
  const calls: (string | null)[] = [];
  const c: IndexerChain = {
    async signaturesFor(_m, until) {
      calls.push(until);
      const newestFirst = [...txs].reverse();
      const stop = until ? newestFirst.findIndex((t) => t.sig === until) : -1;
      return (stop >= 0 ? newestFirst.slice(0, stop) : newestFirst).map((t) => ({
        signature: t.sig,
        failed: !!t.failed,
      }));
    },
    async parseActivity(_m, sigs) {
      return {
        buys: txs
          .filter((t) => sigs.includes(t.sig) && t.buy)
          .map((t) => ({ signature: t.sig, ...t.buy! })),
        redeems: txs
          .filter((t) => sigs.includes(t.sig) && t.redeem)
          .map((t) => ({ signature: t.sig, ...t.redeem! })),
      };
    },
  };
  return { c, calls };
}
const buy = (wallet: string, tokens = 100_000_000n) => ({
  wallet,
  tokensRaw: tokens,
  costRaw: 1_964_851n,
  feeRaw: 39_297n,
  blockTime: 1_796_215_000,
});

describe('Indexer (DP-6)', () => {
  it('records buys once, skips non-buys and failed txs, and moves the cursor', async () => {
    const txs = [
      { sig: 'create1' },
      { sig: 'buy1', buy: buy(ME) },
      { sig: 'bad', failed: true, buy: buy(ME) },
      { sig: 'buy2', buy: buy(OTHER, 50_000_000n) },
    ];
    const { c, calls } = chain(txs);
    const ix = new Indexer({ db, chain: c, internalWallets: new Set([OTHER]) });
    expect(await ix.run()).toEqual({ markets: 1, buys: 2 });
    const covers = await db.select().from(schema.covers);
    expect(covers.map((x) => [x.buyTx, x.wallet, x.tokens, x.isInternal])).toEqual([
      ['buy1', ME, '100.000000', false],
      ['buy2', OTHER, '50.000000', true],
    ]);
    // Second run only asks for what's newer than the cursor, and records nothing twice.
    txs.push({ sig: 'buy3', buy: buy(ME) });
    expect(await ix.run()).toEqual({ markets: 1, buys: 1 });
    expect(calls).toEqual([null, 'buy2']);
  });

  it('a full re-index (nightly) re-reads everything without duplicates', async () => {
    const { c } = chain([{ sig: 'buy1', buy: buy(ME) }]);
    const ix = new Indexer({ db, chain: c, internalWallets: new Set() });
    await ix.run();
    expect(await ix.run(true)).toEqual({ markets: 1, buys: 0 });
    expect(await db.select().from(schema.covers)).toHaveLength(1);
  });

  it('keeps going when one market fails', async () => {
    const c: IndexerChain = {
      signaturesFor: async () => Promise.reject(new Error('rpc down')),
      parseActivity: async () => ({ buys: [], redeems: [] }),
    };
    expect(await new Indexer({ db, chain: c, internalWallets: new Set() }).run()).toEqual({
      markets: 1,
      buys: 0,
    });
  });
});

describe('buyFromBalances', () => {
  // Numbers from the real Feature 10 buy (tx ozCrF689…): trader paid 1.964851, got 99.854620 YES.
  const USDC = 'USDC';
  const YES = 'YES';
  it('finds the buyer, tokens, cost and fee from balance changes', () => {
    const b = buyFromBalances({
      signature: 'ozCrF689',
      market: MKT,
      yesMint: YES,
      usdcMint: USDC,
      blockTime: 1,
      pre: [
        { accountIndex: 1, mint: USDC, owner: ME, amount: '1000000000' },
        { accountIndex: 2, mint: USDC, owner: MKT, amount: '500000000' },
      ],
      post: [
        { accountIndex: 1, mint: USDC, owner: ME, amount: '998035149' },
        { accountIndex: 2, mint: USDC, owner: MKT, amount: '501925554' },
        { accountIndex: 3, mint: YES, owner: ME, amount: '99854620' },
      ],
    });
    expect(b).toEqual({
      signature: 'ozCrF689',
      wallet: ME,
      tokensRaw: 99_854_620n,
      costRaw: 1_964_851n,
      feeRaw: 39_297n,
      blockTime: 1,
    });
  });
  it('ignores transactions where nobody gained YES for USDC', () => {
    expect(
      buyFromBalances({
        signature: 's',
        market: MKT,
        yesMint: YES,
        usdcMint: USDC,
        blockTime: null,
        pre: [{ accountIndex: 1, mint: USDC, owner: ME, amount: '5' }],
        post: [{ accountIndex: 1, mint: USDC, owner: ME, amount: '3' }],
      }),
    ).toBeNull();
  });
});

describe('GET /covers', () => {
  const app = () =>
    buildServer({
      db,
      cluster: 'devnet',
      allowedOrigins: [],
      getSlot: async () => 1,
      nowMs: () => Date.UTC(2026, 11, 2, 13, 0),
    });
  it("returns only that wallet's covers, summed per market, with status", async () => {
    await db.insert(schema.covers).values([
      { wallet: ME, marketId, tokens: '100', costUsdc: '1.96', feeUsdc: '0.04', buyTx: 'a' },
      { wallet: ME, marketId, tokens: '50', costUsdc: '1', feeUsdc: '0.02', buyTx: 'b' },
      { wallet: OTHER, marketId, tokens: '7', costUsdc: '1', feeUsdc: '0', buyTx: 'c' },
    ]);
    const res = await app().inject({ method: 'GET', url: `/covers?wallet=${ME}` });
    expect(res.statusCode).toBe(200);
    const list = res.json();
    expect(list).toHaveLength(1);
    expect(list[0]).toMatchObject({
      status: 'live',
      tokensRaw: '150000000',
      costRaw: '2960000',
      feeRaw: '60000',
      market: { pubkey: MKT, strike: '66', asset: 'SOL', direction: 'down' },
    });
    expect(list[0].buys).toHaveLength(2);
    const empty = await app().inject({
      method: 'GET',
      url: `/covers?wallet=${Keypair.generate().publicKey.toBase58()}`,
    });
    expect(empty.json()).toEqual([]);
    expect((await app().inject({ method: 'GET', url: '/covers?wallet=nope' })).statusCode).toBe(
      400,
    );
  });
  it('maps market state to the S-08 status table', () => {
    const end = 1000;
    expect(coverStatus({ status: 'live', outcome: null }, end, 999, 'open')).toBe('live');
    expect(coverStatus({ status: 'live', outcome: null }, end, 1001, 'open')).toBe('resolving');
    expect(coverStatus({ status: 'touched', outcome: null }, end, 999, 'open')).toBe('touched');
    expect(coverStatus({ status: 'resolved', outcome: 'yes' }, end, 1001, 'open')).toBe('ready');
    expect(coverStatus({ status: 'resolved', outcome: 'yes' }, end, 1001, 'redeemed')).toBe(
      'redeemed',
    );
    expect(coverStatus({ status: 'resolved', outcome: 'no' }, end, 1001, 'open')).toBe('expired');
  });
});

describe('redeems (Feature 13)', () => {
  it('marks the wallet’s covers redeemed once; a re-index changes nothing', async () => {
    const txs = [
      { sig: 'buy1', buy: buy(ME) },
      { sig: 'buy2', buy: buy(ME, 50_000_000n) },
      { sig: 'buyOther', buy: buy(OTHER) },
      { sig: 'redeem1', redeem: { wallet: ME, payoutRaw: 150_000_000n } },
    ];
    const ix = new Indexer({ db, chain: chain(txs).c, internalWallets: new Set() });
    await ix.run();
    const rows = await db.select().from(schema.covers);
    const mine = rows.filter((r) => r.wallet === ME);
    expect(mine.map((r) => r.status)).toEqual(['redeemed', 'redeemed']);
    expect(mine.filter((r) => r.redeemTx === 'redeem1')).toHaveLength(1);
    expect(rows.find((r) => r.wallet === OTHER)?.status).toBe('open');
    await ix.run(true);
    expect(
      (await db.select().from(schema.covers)).filter((r) => r.redeemTx === 'redeem1'),
    ).toHaveLength(1);
  });
  it('GET /covers shows redeemed', async () => {
    const ix = new Indexer({
      db,
      chain: chain([
        { sig: 'b', buy: buy(ME) },
        { sig: 'r', redeem: { wallet: ME, payoutRaw: 100_000_000n } },
      ]).c,
      internalWallets: new Set(),
    });
    await ix.run();
    const app = buildServer({ db, cluster: 'devnet', allowedOrigins: [], getSlot: async () => 1 });
    const res = await app.inject({ method: 'GET', url: `/covers?wallet=${ME}` });
    expect(res.json()[0].status).toBe('redeemed');
  });
  it('redeemFromBalances: YES burned + USDC received', () => {
    expect(
      redeemFromBalances({
        signature: 's',
        market: MKT,
        yesMint: 'YES',
        noMint: 'NO',
        usdcMint: 'USDC',
        pre: [
          { accountIndex: 1, mint: 'YES', owner: ME, amount: '100000000' },
          { accountIndex: 2, mint: 'USDC', owner: ME, amount: '5' },
        ],
        post: [
          { accountIndex: 1, mint: 'YES', owner: ME, amount: '0' },
          { accountIndex: 2, mint: 'USDC', owner: ME, amount: '100000005' },
        ],
      }),
    ).toEqual({ signature: 's', wallet: ME, payoutRaw: 100_000_000n });
  });
});

describe('GET /stats (Feature 14, AC-11)', () => {
  it('totals match the covers table, excluding Cushn wallets; YES markets count as paid out', async () => {
    const ix = new Indexer({
      db,
      chain: chain([
        { sig: 'a', buy: buy(ME, 100_000_000n) },
        { sig: 'b', buy: buy(OTHER, 50_000_000n) },
        { sig: 'c', buy: buy(ME, 20_000_000n) },
      ]).c,
      internalWallets: new Set([OTHER]),
    });
    await ix.run();
    const app = buildServer({ db, cluster: 'devnet', allowedOrigins: [], getSlot: async () => 1 });
    let s = (await app.inject({ method: 'GET', url: '/stats' })).json();
    // OTHER is internal → excluded. ME: 2 covers, cost 1.964851 each, fee 0.039297 each.
    expect(s).toMatchObject({
      users: 1,
      covers: 2,
      volumeRaw: '3929702',
      feesRaw: '78594',
      payoutsRaw: '0',
      recent: [],
    });
    await db.update(schema.markets).set({ status: 'resolved', outcome: 'yes' });
    s = (await app.inject({ method: 'GET', url: '/stats' })).json();
    expect(s.payoutsRaw).toBe('120000000');
    expect(s.recent).toEqual([
      expect.objectContaining({ pubkey: MKT, outcome: 'yes', strike: '66' }),
    ]);
  });
  it('reserves (Feature 23): seeded, still at risk in open markets, claimed back; internal excluded', async () => {
    const ix = new Indexer({
      db,
      chain: chain([
        { sig: 'a', buy: buy(ME, 100_000_000n) },
        { sig: 'b', buy: buy(OTHER, 50_000_000n) },
        { sig: 'c', buy: buy(ME, 20_000_000n) },
      ]).c,
      internalWallets: new Set([OTHER]),
    });
    await ix.run();
    await db.insert(schema.markets).values({
      pubkey: 'Mkt2222222222222222222222222222222222222222',
      marketId: 2n,
      asset: 'SOL',
      direction: 'down',
      strike: '60',
      endTs: new Date(Date.UTC(2026, 11, 2, 12, 0)),
      seedUsdc: '500',
      status: 'resolved',
      outcome: 'no',
      createTx: 'create2',
      reclaimTx: 'reclaim2',
      reclaimedUsdc: '502.123456',
    });
    const app = buildServer({ db, cluster: 'devnet', allowedOrigins: [], getSlot: async () => 1 });
    let r = (await app.inject({ method: 'GET', url: '/stats' })).json().reserves;
    // ME holds 100 + 20 YES in the open market; OTHER is a Cushn wallet → not counted.
    expect(r).toEqual({
      seededRaw: '1000000000',
      seededMarkets: 2,
      atRiskRaw: '120000000',
      atRiskMarkets: 1,
      reclaimedRaw: '502123456',
      reclaimedMarkets: 1,
    });
    // Once the market settles, its covers are no longer "could still pay out".
    await db
      .update(schema.markets)
      .set({ status: 'resolved', outcome: 'yes' })
      .where(eq(schema.markets.pubkey, MKT));
    r = (await app.inject({ method: 'GET', url: '/stats' })).json().reserves;
    expect(r.atRiskRaw).toBe('0');
    expect(r.atRiskMarkets).toBe(0);
  });
  it("live markets (Feature 25): open to new cover only, with real traders' holdings", async () => {
    const ix = new Indexer({
      db,
      chain: chain([
        { sig: 'a', buy: buy(ME, 100_000_000n) },
        { sig: 'b', buy: buy(OTHER, 50_000_000n) },
      ]).c,
      internalWallets: new Set([OTHER]),
    });
    await ix.run();
    // A touched market is closed to new cover, so it is not listed.
    await db.insert(schema.markets).values({
      pubkey: 'Mkt3333333333333333333333333333333333333333',
      marketId: 3n,
      asset: 'SOL',
      direction: 'up',
      strike: '70',
      endTs: new Date(Date.UTC(2026, 11, 2, 14, 0)),
      seedUsdc: '500',
      status: 'touched',
      createTx: 'create3',
    });
    const at = (ms: number) =>
      buildServer({
        db,
        cluster: 'devnet',
        allowedOrigins: [],
        getSlot: async () => 1,
        nowMs: () => ms,
      });
    const live = (
      await (await at(Date.UTC(2026, 11, 2, 13, 0))).inject({ method: 'GET', url: '/stats' })
    ).json().live;
    expect(live).toEqual([
      {
        pubkey: MKT,
        asset: 'SOL',
        direction: 'down',
        strike: expect.any(String),
        endTs: Date.UTC(2026, 11, 2, 13, 30) / 1000,
        covers: 1,
        tokensRaw: '100000000',
      },
    ]);
    // Under 60 s left (BR-14): no longer open.
    const late = (
      await (await at(Date.UTC(2026, 11, 2, 13, 29, 30))).inject({ method: 'GET', url: '/stats' })
    ).json().live;
    expect(late).toEqual([]);
  });
  it('is all zeros on an empty database', async () => {
    const app = buildServer({ db, cluster: 'devnet', allowedOrigins: [], getSlot: async () => 1 });
    expect((await app.inject({ method: 'GET', url: '/stats' })).json()).toMatchObject({
      users: 0,
      covers: 0,
      volumeRaw: '0',
      payoutsRaw: '0',
      // the setup's one seeded market, nothing bought, nothing claimed back
      reserves: { seededRaw: '500000000', atRiskRaw: '0', reclaimedRaw: '0' },
    });
  });
});
