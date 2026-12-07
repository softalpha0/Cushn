-- Feature 26, Dec 7: exposure limits. The most open cover (USDC paid if every open cover hits)
-- Cushn allows per asset and direction (e.g. all SOL "falls to" cover) and in total, so one
-- crash can't take more than this. Devnet defaults; change with `admin limits`.
alter table config add column cap_open_side integer not null default 2000;
alter table config add column cap_open_total integer not null default 5000;
