-- Stripe checkout for new-league onboarding (migration 025).
-- An order is created before redirecting to Stripe Checkout and marked paid
-- by the webhook (or the success page as a fallback). Provisioning the league
-- shell fills provisioned_league_id in a later step.

create table billing_orders (
  id bigserial primary key,
  purchaser_user_id text not null references users(id) on delete cascade,
  league_name text not null,
  status text not null default 'pending'
    check (status in ('pending', 'paid', 'provisioned', 'canceled')),
  stripe_checkout_session_id text,
  stripe_payment_intent_id text,
  stripe_customer_id text,
  setup_price_id text not null,
  season_price_id text not null,
  amount_total integer,
  currency text,
  created_at timestamptz not null default now(),
  paid_at timestamptz,
  provisioned_league_id text references leagues(id) on delete set null
);
create unique index billing_orders_checkout_session_uidx
  on billing_orders (stripe_checkout_session_id)
  where stripe_checkout_session_id is not null;
create index billing_orders_purchaser_idx
  on billing_orders (purchaser_user_id, created_at desc);
create index billing_orders_status_idx
  on billing_orders (status, created_at desc);

-- Raw Stripe webhook events, keyed by Stripe's event id for idempotency.
create table stripe_events (
  id text primary key,
  type text not null,
  payload jsonb not null,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  processing_error text
);
create index stripe_events_type_idx on stripe_events (type, received_at desc);
