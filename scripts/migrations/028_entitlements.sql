-- Entitlement & capacity enforcement (migration 028).
-- See docs/entitlement_capacity_plan.md for semantics.

alter table account_subscriptions
  add column paid_through timestamptz,
  add column purchased_blocks integer not null default 1 check (purchased_blocks >= 1);

alter table billing_orders
  add column order_type text not null default 'new_league'
    check (order_type in ('new_league', 'renewal', 'add_blocks'));

create table entitlement_notices (
  id bigserial primary key,
  organization_id text not null references organizations(id) on delete cascade,
  kind text not null check (kind in ('renewal_30d', 'expired', 'locked')),
  period_paid_through timestamptz not null,
  sent_at timestamptz not null default now(),
  unique (organization_id, kind, period_paid_through)
);

-- Backfill: paid customers get paid_through = purchase + 1 year and their
-- purchased block count. Beta/comped orgs stay exempt (paid_through null).
update account_subscriptions subscription
set paid_through = orders.paid_at + interval '1 year',
    purchased_blocks = orders.block_quantity
from (
  select distinct on (league.organization_id)
    league.organization_id,
    billing_order.paid_at,
    billing_order.block_quantity
  from billing_orders billing_order
  join leagues league on league.id = billing_order.provisioned_league_id
  where billing_order.status = 'provisioned'
    and billing_order.paid_at is not null
  order by league.organization_id, billing_order.paid_at desc
) orders
where orders.organization_id = subscription.organization_id
  and subscription.subscription_status <> 'beta';
