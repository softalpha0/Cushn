-- Feature 11 (indexer), Dec 2. Newest transaction signature already indexed for each market,
-- so each poll only reads what's new. Null = never indexed (backfill everything).
alter table markets add column last_indexed_sig text;
