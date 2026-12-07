import {
  bigint,
  bigserial,
  boolean,
  customType,
  integer,
  numeric,
  pgTable,
  pgView,
  text,
  timestamp,
} from 'drizzle-orm/pg-core';

/** Drizzle mirror of migrations/*.sql (TDD §11.3). The SQL file is the source of truth. */
const bytea = customType<{ data: Buffer }>({ dataType: () => 'bytea' });

export const markets = pgTable('markets', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  pubkey: text('pubkey').notNull().unique(),
  marketId: bigint('market_id', { mode: 'bigint' }).notNull(),
  asset: text('asset', { enum: ['SOL', 'ETH', 'BTC'] }).notNull(),
  direction: text('direction', { enum: ['down', 'up'] }).notNull(),
  strike: numeric('strike', { precision: 18, scale: 6 }).notNull(),
  endTs: timestamp('end_ts', { withTimezone: true }).notNull(),
  seedUsdc: numeric('seed_usdc', { precision: 18, scale: 6 }).notNull(),
  status: text('status', { enum: ['created', 'live', 'touched', 'expired', 'resolved'] })
    .notNull()
    .default('created'),
  outcome: text('outcome', { enum: ['yes', 'no'] }),
  createTx: text('create_tx').notNull().unique(),
  resolveTx: text('resolve_tx').unique(),
  /** Feature 19: the keeper's reclaim of its leftover after resolution (0005_reclaim.sql). */
  reclaimTx: text('reclaim_tx').unique(),
  reclaimedUsdc: numeric('reclaimed_usdc', { precision: 18, scale: 6 }),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
  lastIndexedSig: text('last_indexed_sig'),
});

export const touchProofs = pgTable('touch_proofs', {
  marketId: bigint('market_id', { mode: 'number' })
    .primaryKey()
    .references(() => markets.id),
  pythFeedId: text('pyth_feed_id').notNull(),
  price: numeric('price', { precision: 18, scale: 8 }).notNull(),
  conf: numeric('conf', { precision: 18, scale: 8 }).notNull(),
  publishTime: timestamp('publish_time', { withTimezone: true }).notNull(),
  rawUpdate: bytea('raw_update').notNull(),
});

export const covers = pgTable('covers', {
  id: bigserial('id', { mode: 'number' }).primaryKey(),
  wallet: text('wallet').notNull(),
  marketId: bigint('market_id', { mode: 'number' })
    .notNull()
    .references(() => markets.id),
  tokens: numeric('tokens', { precision: 18, scale: 6 }).notNull(),
  costUsdc: numeric('cost_usdc', { precision: 18, scale: 6 }).notNull(),
  feeUsdc: numeric('fee_usdc', { precision: 18, scale: 6 }).notNull(),
  buyTx: text('buy_tx').notNull().unique(),
  redeemTx: text('redeem_tx').unique(),
  status: text('status', { enum: ['open', 'won', 'lost', 'redeemed'] })
    .notNull()
    .default('open'),
  isInternal: boolean('is_internal').notNull().default(false),
  createdAt: timestamp('created_at', { withTimezone: true }).notNull().defaultNow(),
});

export const config = pgTable('config', {
  id: integer('id').primaryKey().default(1),
  buyingPaused: boolean('buying_paused').notNull().default(false),
  capShort: integer('cap_short').notNull().default(500),
  capLong: integer('cap_long').notNull().default(200),
  capWalletMkt: integer('cap_wallet_mkt').notNull().default(1000),
  seedUsdc: numeric('seed_usdc', { precision: 18, scale: 6 }).notNull().default('20'),
  maxNewMarketsPerDay: integer('max_new_markets_per_day').notNull().default(10),
  maxOpenLongExpiry: integer('max_open_long_expiry').notNull().default(2),
  /** Feature 26 (0006_exposure.sql): max open cover per asset + direction, and in total. */
  capOpenSide: integer('cap_open_side').notNull().default(2000),
  capOpenTotal: integer('cap_open_total').notNull().default(5000),
  volSolBps: integer('vol_sol_bps').notNull().default(8000),
  volEthBps: integer('vol_eth_bps').notNull().default(6000),
  volBtcBps: integer('vol_btc_bps').notNull().default(5000),
  defaultsFor: text('defaults_for'),
  updatedAt: timestamp('updated_at', { withTimezone: true }).notNull().defaultNow(),
});

export const alertLinks = pgTable('alert_links', {
  wallet: text('wallet').primaryKey(),
  telegramChat: bigint('telegram_chat', { mode: 'bigint' }).notNull(),
  linkedAt: timestamp('linked_at', { withTimezone: true }).notNull().defaultNow(),
});

export const stats = pgView('stats', {
  users: bigint('users', { mode: 'number' }),
  covers: bigint('covers', { mode: 'number' }),
  volumeUsdc: numeric('volume_usdc'),
  feesUsdc: numeric('fees_usdc'),
  payoutsUsdc: numeric('payouts_usdc'),
}).existing();
