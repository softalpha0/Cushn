-- Feature 14, Dec 2. "Paid out" = tokens of real traders' covers in markets that resolved YES
-- (each YES token pays 1 USDC, BR-02), whether or not they have redeemed yet. The v1 view counted
-- covers.status in ('won','redeemed'), but nothing sets 'won'. Same columns, so `replace` works.
create or replace view stats as
select
  count(distinct c.wallet)                                   as users,
  count(*)                                                   as covers,
  coalesce(sum(c.cost_usdc), 0)                              as volume_usdc,
  coalesce(sum(c.fee_usdc), 0)                               as fees_usdc,
  coalesce(sum(c.tokens) filter (where m.outcome = 'yes'), 0) as payouts_usdc
from covers c
join markets m on m.id = c.market_id
where not c.is_internal;
