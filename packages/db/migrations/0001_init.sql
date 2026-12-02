-- Cushn schema v1 — copied from TDD.md §11.3 (Dec 2). Chain is the source of truth;
-- these tables are an index/cache that can be rebuilt from transaction signatures (D-9).

create table markets (
  id           bigserial primary key,
  pubkey       text unique not null,
  market_id    bigint not null,                      -- pm-AMM market id
  asset        text not null check (asset in ('SOL','ETH','BTC')),
  direction    text not null check (direction in ('down','up')),
  strike       numeric(18,6) not null,
  end_ts       timestamptz not null,
  seed_usdc    numeric(18,6) not null,
  status       text not null default 'created'
               check (status in ('created','live','touched','expired','resolved')),
  outcome      text check (outcome in ('yes','no')),
  create_tx    text unique not null,
  resolve_tx   text unique,
  created_at   timestamptz not null default now(),
  unique (asset, direction, strike, end_ts)          -- no duplicate markets (D-1)
);

create table touch_proofs (
  market_id    bigint primary key references markets(id),
  pyth_feed_id text not null,
  price        numeric(18,8) not null,
  conf         numeric(18,8) not null,
  publish_time timestamptz not null,
  raw_update   bytea not null
);

create table covers (
  id           bigserial primary key,
  wallet       text not null,
  market_id    bigint not null references markets(id),
  tokens       numeric(18,6) not null,
  cost_usdc    numeric(18,6) not null,
  fee_usdc     numeric(18,6) not null,
  buy_tx       text unique not null,
  redeem_tx    text unique,
  status       text not null default 'open'
               check (status in ('open','won','lost','redeemed')),
  is_internal  boolean not null default false,       -- Cushn's own wallets (D-6)
  created_at   timestamptz not null default now()
);

create table config (
  id             int primary key default 1 check (id = 1),
  buying_paused  boolean not null default false,
  cap_short      int not null default 500,
  cap_long       int not null default 200,
  cap_wallet_mkt int not null default 1000,
  seed_usdc      numeric(18,6) not null default 20,
  max_new_markets_per_day int not null default 10,   -- 50 on devnet
  max_open_long_expiry    int not null default 2,    -- open 7d/30d markets (mainnet)
  updated_at     timestamptz not null default now()
);

create table alert_links (
  wallet        text primary key,
  telegram_chat bigint not null,
  linked_at     timestamptz not null default now()
);

create index on covers (wallet);
create index on markets (status, end_ts);

create view stats as
select
  count(distinct wallet)                               as users,
  count(*)                                             as covers,
  coalesce(sum(cost_usdc), 0)                          as volume_usdc,
  coalesce(sum(fee_usdc), 0)                           as fees_usdc,
  coalesce(sum(tokens) filter (where status in ('won','redeemed')), 0) as payouts_usdc
from covers
where not is_internal;

-- The single config row (defaults above; the keeper sets devnet values in Feature 8).
insert into config (id) values (1);
