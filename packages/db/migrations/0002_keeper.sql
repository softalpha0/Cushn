-- Feature 8 (keeper), Dec 2. Starting-price volatility per asset (decision Dec 2, option A)
-- and a marker so cluster defaults are applied once, never over an admin's later change.
alter table config add column vol_sol_bps int not null default 8000;  -- 80% yearly
alter table config add column vol_eth_bps int not null default 6000;  -- 60%
alter table config add column vol_btc_bps int not null default 5000;  -- 50%
alter table config add column defaults_for text;                     -- cluster whose defaults were applied
