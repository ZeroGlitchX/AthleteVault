create table if not exists player_registrations (
  id text primary key,
  league_id text not null references leagues(id) on delete cascade,
  season_id text not null references seasons(id) on delete restrict,
  division_id text references divisions(id) on delete restrict,
  player_name text not null,
  birthdate date not null,
  grade text,
  guardian_name text not null,
  guardian_email text not null,
  guardian_phone text,
  relationship_label text,
  requested_teammate text,
  preferred_coach text,
  preferred_team text,
  skill_level text check (
    skill_level is null
    or skill_level in ('beginner', 'basic', 'intermediate', 'advanced', 'unknown')
  ),
  balancing_notes text,
  registration_status text not null default 'pending' check (
    registration_status in ('pending', 'reviewed', 'assigned', 'waitlisted', 'withdrawn')
  ),
  payment_status text not null default 'not_applicable' check (
    payment_status in ('not_applicable', 'pending', 'paid', 'waived')
  ),
  waiver_status text not null default 'not_applicable' check (
    waiver_status in ('not_applicable', 'pending', 'received')
  ),
  source text not null default 'manual' check (
    source in ('manual', 'csv', 'hosted_form', 'embedded_form', 'provider', 'seed')
  ),
  assigned_team_id text references teams(id) on delete set null,
  assigned_player_id text references players(id) on delete set null,
  assigned_by_user_id text references users(id) on delete set null,
  assigned_at timestamptz,
  admin_notes text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (registration_status = 'assigned' and assigned_team_id is not null)
    or registration_status <> 'assigned'
  )
);

create index if not exists player_registrations_league_status_idx
  on player_registrations(league_id, registration_status, created_at desc);

create index if not exists player_registrations_assignment_pool_idx
  on player_registrations(season_id, division_id, registration_status, player_name);
