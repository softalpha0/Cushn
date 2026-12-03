-- Feature 19, Dec 3. After a market resolves, the keeper claims back what is left of its seed
-- (pm-AMM claim_lp_residuals + claim_winnings). Null = not reclaimed yet.
alter table markets add column reclaim_tx text unique;
alter table markets add column reclaimed_usdc numeric(18,6);
