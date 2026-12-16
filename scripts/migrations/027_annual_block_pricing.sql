-- Annual block pricing (migration 027): orders record how many 100-player
-- blocks were purchased. season_price_id becomes block_price_id to match.

alter table billing_orders rename column season_price_id to block_price_id;
alter table billing_orders add column block_quantity integer not null default 1
  check (block_quantity >= 1);
