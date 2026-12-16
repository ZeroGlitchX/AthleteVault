create unique index if not exists users_normalized_email_idx on users (lower(email));

create table if not exists external_identities (
  id text primary key,
  provider text not null check (provider in ('clerk')),
  provider_subject text not null,
  user_id text not null references users(id) on delete cascade,
  email text not null,
  email_verified boolean not null default false,
  created_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now(),
  unique (provider, provider_subject)
);

create index if not exists external_identities_user_idx
  on external_identities(user_id);
