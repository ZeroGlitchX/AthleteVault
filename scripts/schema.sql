drop table if exists entitlement_notices cascade;
drop table if exists billing_orders cascade;
drop table if exists stripe_events cascade;
drop table if exists coach_applications cascade;
drop table if exists simple_scoreboard_events cascade;
drop table if exists deleted_users cascade;
drop table if exists message_delivery_logs cascade;
drop table if exists outbound_messages cascade;
drop table if exists notification_preferences cascade;
drop table if exists announcements cascade;
drop table if exists commercial_audit_events cascade;
drop table if exists app_error_events cascade;
drop table if exists platform_admin_audit_events cascade;
drop table if exists break_glass_auth_events cascade;
drop table if exists break_glass_sessions cascade;
drop table if exists platform_roles cascade;
drop table if exists usage_events cascade;
drop table if exists feature_entitlements cascade;
drop table if exists account_subscriptions cascade;
drop table if exists plans cascade;
drop table if exists stat_import_rows cascade;
drop table if exists stat_import_batches cascade;
drop table if exists official_result_attachments cascade;
drop table if exists official_result_audit_events cascade;
drop table if exists league_game_schedule_audit_events cascade;
drop table if exists non_official_score_audit_events cascade;
drop table if exists stat_correction_requests cascade;
drop table if exists stat_events cascade;
drop table if exists scorekeeper_access_reveals cascade;
drop table if exists scorekeeper_access_tokens cascade;
drop table if exists game_stat_sessions cascade;
drop table if exists player_game_stats cascade;
drop table if exists event_attendance_rsvps cascade;
drop table if exists game_player_availability cascade;
drop table if exists game_coaching_recommendation_runs cascade;
drop table if exists game_coaching_selection_history cascade;
drop table if exists game_coaching_selections cascade;
drop table if exists game_coaching_plans cascade;
drop table if exists games cascade;
drop table if exists practice_attendance cascade;
drop table if exists practices cascade;
drop table if exists parent_data_requests cascade;
drop table if exists parent_invite_reveals cascade;
drop table if exists registration_rate_limits cascade;
drop table if exists parent_invites cascade;
drop table if exists player_registrations cascade;
drop table if exists league_staff_invites cascade;
drop table if exists players cascade;
drop table if exists athlete_guardians cascade;
drop table if exists athletes cascade;
drop table if exists league_rule_audit_events cascade;
drop table if exists league_staff_audit_events cascade;
drop table if exists league_team_audit_events cascade;
drop table if exists league_structure_audit_events cascade;
drop table if exists memberships cascade;
drop table if exists teams cascade;
drop table if exists divisions cascade;
drop table if exists seasons cascade;
drop table if exists leagues cascade;
drop table if exists external_identities cascade;
drop table if exists auth_sessions cascade;
drop table if exists users cascade;
drop table if exists organizations cascade;

create table organizations (
  id text primary key,
  name text not null,
  type text not null check (type in ('personal', 'club', 'league_operator', 'system')),
  created_at timestamptz not null default now()
);

create table users (
  id text primary key,
  name text not null,
  email text not null unique,
  phone text,
  is_minor boolean not null default false,
  is_protected boolean not null default false,
  created_at timestamptz not null default now()
);

create unique index users_normalized_email_idx on users (lower(email));

create table deleted_users (
  id text primary key,
  name text not null,
  email text,
  deleted_by_user_id text references users(id) on delete set null,
  deleted_at timestamptz not null default now(),
  summary jsonb not null default '{}'::jsonb
);

create table external_identities (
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

create table platform_roles (
  user_id text not null references users(id) on delete cascade,
  role text not null check (role in ('platform_super_admin')),
  granted_by_user_id text references users(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);

create table break_glass_sessions (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table break_glass_auth_events (
  id bigserial primary key,
  user_id text references users(id) on delete set null,
  event_type text not null check (
    event_type in ('login_succeeded', 'login_failed', 'logout', 'session_expired')
  ),
  request_fingerprint text not null,
  detail text,
  created_at timestamptz not null default now()
);

create table platform_admin_audit_events (
  id bigserial primary key,
  changed_by_user_id text references users(id) on delete set null,
  target_user_id text references users(id) on delete set null,
  action_type text not null check (
    action_type in (
      'platform_role_granted',
      'platform_role_revoked',
      'league_created',
      'membership_granted',
      'membership_revoked'
    )
  ),
  scope_type text,
  scope_id text,
  role text not null,
  created_at timestamptz not null default now()
);

create table plans (
  id text primary key,
  name text not null,
  status text not null default 'active' check (
    status in ('active', 'archived')
  ),
  created_at timestamptz not null default now()
);

create table account_subscriptions (
  organization_id text primary key references organizations(id) on delete cascade,
  plan_id text not null references plans(id) on delete restrict,
  billing_customer_id text,
  paid_through timestamptz,
  purchased_blocks integer not null default 1 check (purchased_blocks >= 1),
  subscription_status text not null default 'beta' check (
    subscription_status in (
      'beta',
      'trialing',
      'active',
      'past_due',
      'canceled',
      'inactive'
    )
  ),
  trial_end timestamptz,
  updated_at timestamptz not null default now()
);

create table feature_entitlements (
  id bigserial primary key,
  plan_id text references plans(id) on delete cascade,
  organization_id text references organizations(id) on delete cascade,
  feature_key text not null,
  enabled boolean not null default true,
  limit_value integer check (limit_value is null or limit_value >= 0),
  granted_by_user_id text references users(id) on delete set null,
  created_at timestamptz not null default now(),
  check ((plan_id is null) <> (organization_id is null))
);

create table commercial_audit_events (
  id bigserial primary key,
  organization_id text not null references organizations(id) on delete cascade,
  changed_by_user_id text references users(id) on delete set null,
  action_type text not null check (
    action_type in (
      'plan_changed',
      'entitlement_granted',
      'entitlement_revoked',
      'beta_extended',
      'subscription_activated'
    )
  ),
  previous_values jsonb not null default '{}'::jsonb,
  new_values jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table app_error_events (
  id bigserial primary key,
  fingerprint text not null unique,
  source text not null check (
    source in ('global_render', 'service_worker', 'client_runtime')
  ),
  digest text,
  release text,
  occurrence_count integer not null default 1 check (occurrence_count > 0),
  first_seen_at timestamptz not null default now(),
  last_seen_at timestamptz not null default now()
);

create table auth_sessions (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  created_at timestamptz not null default now()
);

create table leagues (
  id text primary key,
  organization_id text not null references organizations(id) on delete restrict,
  name text not null,
  slug text not null,
  rules jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);
create unique index leagues_slug_uidx on leagues (lower(slug));

create table seasons (
  id text primary key,
  organization_id text not null references organizations(id) on delete restrict,
  league_id text references leagues(id) on delete restrict,
  name text not null,
  starts_on date,
  ends_on date,
  status text not null default 'open' check (
    status in ('open', 'closed', 'archived')
  ),
  registration_open boolean not null default false,
  registration_embed_key text unique,
  created_at timestamptz not null default now()
);

create table divisions (
  id text primary key,
  organization_id text not null references organizations(id) on delete restrict,
  league_id text references leagues(id) on delete restrict,
  season_id text references seasons(id) on delete restrict,
  name text not null,
  status text not null default 'active' check (
    status in ('active', 'archived')
  ),
  created_at timestamptz not null default now()
);

create table teams (
  id text primary key,
  organization_id text not null references organizations(id) on delete restrict,
  league_id text references leagues(id) on delete restrict,
  season_id text references seasons(id) on delete restrict,
  division_id text references divisions(id) on delete restrict,
  name text not null,
  age_group text,
  status text not null default 'active' check (
    status in ('active', 'archived')
  ),
  games_played integer not null default 0,
  ai_enabled boolean not null default true,
  notes text,
  created_at timestamptz not null default now()
);

create table usage_events (
  id bigserial primary key,
  organization_id text not null references organizations(id) on delete cascade,
  team_id text references teams(id) on delete set null,
  user_id text references users(id) on delete set null,
  feature_key text not null,
  event_type text not null,
  quantity integer not null default 1 check (quantity > 0),
  provider text,
  model text,
  input_tokens integer check (input_tokens is null or input_tokens >= 0),
  output_tokens integer check (output_tokens is null or output_tokens >= 0),
  latency_ms integer check (latency_ms is null or latency_ms >= 0),
  estimated_cost_micros bigint check (
    estimated_cost_micros is null or estimated_cost_micros >= 0
  ),
  status text not null default 'succeeded' check (
    status in ('succeeded', 'failed', 'fallback')
  ),
  fallback_reason text,
  metadata jsonb not null default '{}'::jsonb,
  created_at timestamptz not null default now()
);

create table memberships (
  id bigserial primary key,
  user_id text not null references users(id) on delete cascade,
  scope_type text not null check (scope_type in ('organization', 'league', 'team', 'game', 'player')),
  scope_id text not null,
  role text not null check (role in (
    'org_owner',
    'org_admin',
    'league_admin',
    'game_scorekeeper',
    'team_head_coach',
    'team_assistant_coach',
    'parent',
    'player_self'
  )),
  created_at timestamptz not null default now(),
  unique (user_id, scope_type, scope_id, role)
);

create table league_team_audit_events (
  id bigserial primary key,
  league_id text not null references leagues(id) on delete restrict,
  team_id text not null references teams(id) on delete restrict,
  changed_by_user_id text references users(id) on delete set null,
  action_type text not null check (action_type in ('updated', 'archived', 'restored')),
  previous_values jsonb not null,
  new_values jsonb not null,
  created_at timestamptz not null default now()
);

create table league_structure_audit_events (
  id bigserial primary key,
  league_id text not null references leagues(id) on delete cascade,
  entity_type text not null check (entity_type in ('season', 'division')),
  entity_id text not null,
  changed_by_user_id text references users(id) on delete set null,
  action_type text not null check (
    action_type in ('created', 'updated', 'activated', 'reopened', 'closed', 'archived', 'restored')
  ),
  previous_values jsonb,
  new_values jsonb not null,
  created_at timestamptz not null default now()
);

create table league_staff_audit_events (
  id bigserial primary key,
  league_id text not null references leagues(id) on delete cascade,
  team_id text not null references teams(id) on delete cascade,
  -- No FK: audit log is a historical record that survives user deletion. The
  -- live coaching relationship lives in memberships (on delete cascade).
  staff_user_id text not null,
  changed_by_user_id text references users(id) on delete set null,
  action_type text not null check (
    action_type in ('assigned', 'role_changed', 'removed')
  ),
  previous_role text check (
    previous_role is null
    or previous_role in ('team_head_coach', 'team_assistant_coach')
  ),
  new_role text check (
    new_role is null
    or new_role in ('team_head_coach', 'team_assistant_coach')
  ),
  created_at timestamptz not null default now()
);

create table league_staff_invites (
  id text primary key,
  league_id text not null references leagues(id) on delete cascade,
  team_id text not null references teams(id) on delete cascade,
  invitee_name text,
  invitee_email text not null,
  role text not null check (
    role in ('team_head_coach', 'team_assistant_coach')
  ),
  status text not null default 'queued' check (
    status in ('queued', 'sent', 'accepted', 'revoked')
  ),
  token_hash text,
  invited_by_user_id text references users(id) on delete set null,
  accepted_by_user_id text references users(id) on delete set null,
  revoked_by_user_id text references users(id) on delete set null,
  expires_at timestamptz not null,
  accepted_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now()
);

create table league_rule_audit_events (
  id bigserial primary key,
  league_id text not null references leagues(id) on delete cascade,
  changed_by_user_id text references users(id) on delete set null,
  previous_rules jsonb not null,
  new_rules jsonb not null,
  created_at timestamptz not null default now()
);

create table athletes (
  id text primary key,
  organization_id text not null references organizations(id) on delete restrict,
  league_id text references leagues(id) on delete restrict,
  legal_name text not null,
  preferred_name text,
  birthdate date not null,
  status text not null default 'active' check (
    status in ('active', 'inactive', 'merged')
  ),
  merged_into_athlete_id text references athletes(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (status = 'merged' and merged_into_athlete_id is not null)
    or (status <> 'merged' and merged_into_athlete_id is null)
  ),
  check (merged_into_athlete_id is null or merged_into_athlete_id <> id)
);

create table athlete_guardians (
  athlete_id text not null references athletes(id) on delete cascade,
  guardian_user_id text not null references users(id) on delete restrict,
  relationship_label text,
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (athlete_id, guardian_user_id)
);

-- At most one primary guardian per athlete; link paths demote others first.
create unique index athlete_guardians_one_primary_idx
  on athlete_guardians (athlete_id)
  where is_primary;

create table players (
  id text primary key,
  team_id text not null references teams(id) on delete cascade,
  athlete_id text not null references athletes(id) on delete restrict,
  guardian_user_id text references users(id) on delete set null,
  name text not null,
  jersey integer,
  position text,
  height_in integer,
  birthdate date not null,
  guardian_consent_at timestamptz,
  age_exception boolean not null default false,
  skill_tags text[] not null default array[]::text[],
  notes text,
  roster_status text not null default 'active' check (roster_status in ('active', 'retired')),
  retired_at timestamptz,
  retired_by_user_id text references users(id) on delete set null,
  retirement_note text,
  created_at timestamptz not null default now()
);

create table player_registrations (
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
    registration_status in ('pending', 'reviewed', 'assigned', 'waitlisted', 'withdrawn', 'not_placed')
  ),
  payment_status text not null default 'not_applicable' check (
    payment_status in ('not_applicable', 'pending', 'paid', 'waived')
  ),
  waiver_status text not null default 'not_applicable' check (
    waiver_status in ('not_applicable', 'pending', 'received')
  ),
  source text not null default 'manual' check (
    source in ('manual', 'csv', 'hosted_form', 'embedded_form', 'provider', 'seed', 'guardian')
  ),
  guardian_user_id text references users(id) on delete set null,
  consent_signer_name text,
  consent_signed_at timestamptz,
  verified_at timestamptz,
  verified_by_user_id text references users(id) on delete set null,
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

create table parent_invites (
  id text primary key,
  team_id text not null references teams(id) on delete cascade,
  player_id text not null references players(id) on delete cascade,
  guardian_user_id text references users(id) on delete set null,
  guardian_email text not null,
  status text not null default 'queued' check (status in ('queued', 'sent', 'accepted', 'revoked')),
  token_hash text unique,
  expires_at timestamptz,
  accepted_by_user_id text references users(id) on delete set null,
  accepted_at timestamptz,
  created_by_user_id text references users(id) on delete set null,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  unique (team_id, player_id, guardian_email)
);

create table parent_invite_reveals (
  id text primary key,
  parent_invite_id text not null references parent_invites(id) on delete cascade,
  team_id text not null references teams(id) on delete cascade,
  player_id text not null references players(id) on delete cascade,
  cleartext_token text not null,
  created_by_user_id text references users(id) on delete set null,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);

-- Fixed-window rate-limit counters for the public registration intake (AV-030).
-- Shared store so the limit holds across web instances; no FKs (buckets include
-- non-entity keys like client IPs).
create table registration_rate_limits (
  bucket_key text not null,
  window_start timestamptz not null,
  count integer not null default 0,
  primary key (bucket_key, window_start)
);

create index registration_rate_limits_window_idx
  on registration_rate_limits (window_start);

create table parent_data_requests (
  id text primary key,
  requested_by_user_id text not null references users(id) on delete restrict,
  player_id text not null references players(id) on delete restrict,
  team_id text not null references teams(id) on delete restrict,
  league_id text references leagues(id) on delete restrict,
  request_type text not null check (request_type in ('access', 'deletion')),
  status text not null default 'submitted' check (
    status in ('submitted', 'in_review', 'completed', 'denied')
  ),
  request_note text,
  reviewed_by_user_id text references users(id) on delete set null,
  reviewed_at timestamptz,
  resolution_note text,
  completed_at timestamptz,
  created_at timestamptz not null default now()
);

create table practices (
  id text primary key,
  team_id text not null references teams(id) on delete cascade,
  starts_at timestamptz not null,
  duration_min integer not null,
  location text,
  notes text,
  created_at timestamptz not null default now()
);

create table practice_attendance (
  id bigserial primary key,
  practice_id text not null references practices(id) on delete cascade,
  player_id text not null references players(id) on delete cascade,
  status text not null check (status in ('present', 'absent', 'excused')),
  notes text,
  recorded_by_user_id text references users(id) on delete set null,
  recorded_at timestamptz not null default now(),
  unique (practice_id, player_id)
);

create table games (
  id text primary key,
  team_id text not null references teams(id) on delete cascade,
  game_type text not null default 'official' check (game_type in ('official', 'scrimmage', 'exhibition')),
  competition_stage text not null default 'regular_season' check (
    competition_stage in ('preseason', 'regular_season', 'postseason')
  ),
  postseason_label text,
  home_seed integer check (home_seed is null or home_seed > 0),
  away_seed integer check (away_seed is null or away_seed > 0),
  opponent text not null,
  opponent_team_id text references teams(id) on delete set null,
  starts_at timestamptz not null,
  location text,
  our_score integer,
  opponent_score integer,
  outcome text check (outcome in ('W', 'L', 'T')),
  stats_status text not null default 'draft' check (stats_status in ('draft', 'capturing', 'submitted', 'verified', 'locked')),
  official_stat_source text check (
    official_stat_source in (
      'live_scorekeeper',
      'simple_scoreboard',
      'scoresheet_import'
    )
  ),
  stats_submitted_by_user_id text references users(id) on delete set null,
  stats_submitted_at timestamptz,
  stats_verified_by_user_id text references users(id) on delete set null,
  stats_verified_at timestamptz,
  notes text,
  created_at timestamptz not null default now(),
  check (game_type <> 'official' or opponent_team_id is not null),
  check (
    competition_stage = 'postseason'
    or (
      postseason_label is null
      and home_seed is null
      and away_seed is null
    )
  )
);

create table league_game_schedule_audit_events (
  id bigserial primary key,
  league_id text not null references leagues(id) on delete cascade,
  game_id text not null references games(id) on delete cascade,
  changed_by_user_id text references users(id) on delete set null,
  previous_values jsonb not null,
  new_values jsonb not null,
  created_at timestamptz not null default now()
);

create table game_player_availability (
  game_id text not null references games(id) on delete cascade,
  player_id text not null references players(id) on delete cascade,
  status text not null default 'available' check (
    status in ('available', 'limited', 'uncertain', 'out')
  ),
  notes text,
  recorded_by_user_id text references users(id) on delete set null,
  recorded_at timestamptz not null default now(),
  primary key (game_id, player_id)
);

-- Parent/guardian RSVP ("Is <child> going?") for upcoming games and practices
-- (migration 019). Parent-sourced, separate from coach availability/attendance.
create table event_attendance_rsvps (
  player_id text not null references players(id) on delete cascade,
  event_type text not null check (event_type in ('game', 'practice')),
  event_id text not null,
  status text not null check (status in ('going', 'maybe', 'not_going')),
  set_by_user_id text references users(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (player_id, event_type, event_id)
);

create table game_coaching_plans (
  game_id text primary key references games(id) on delete cascade,
  team_id text not null references teams(id) on delete cascade,
  preferred_lineup_id text not null default 'balanced' check (
    preferred_lineup_id in ('balanced', 'equal-play', 'pressure')
  ),
  primary_emphasis text not null default 'balanced' check (
    primary_emphasis in (
      'balanced',
      'ball_security',
      'rebounding',
      'defend_without_fouling',
      'equal_play',
      'transition'
    )
  ),
  pace text not null default 'balanced' check (
    pace in ('controlled', 'balanced', 'fast')
  ),
  opponent_notes text,
  recorded_by_user_id text references users(id) on delete set null,
  updated_at timestamptz not null default now()
);

create table game_coaching_selections (
  game_id text primary key references games(id) on delete cascade,
  team_id text not null references teams(id) on delete cascade,
  selected_lineup_id text check (
    selected_lineup_id is null
    or selected_lineup_id in ('balanced', 'equal-play', 'pressure')
  ),
  selected_player_ids text[] not null default array[]::text[],
  lineup_saved_by_user_id text references users(id) on delete set null,
  lineup_saved_at timestamptz,
  practice_plan jsonb,
  practice_saved_by_user_id text references users(id) on delete set null,
  practice_saved_at timestamptz,
  updated_at timestamptz not null default now()
);

create table game_coaching_selection_history (
  id bigserial primary key,
  game_id text not null references games(id) on delete cascade,
  team_id text not null references teams(id) on delete cascade,
  decision_type text not null check (
    decision_type in ('lineup', 'practice_plan')
  ),
  selected_lineup_id text check (
    selected_lineup_id is null
    or selected_lineup_id in ('balanced', 'equal-play', 'pressure')
  ),
  selected_player_ids text[] not null default array[]::text[],
  practice_plan jsonb,
  saved_by_user_id text references users(id) on delete set null,
  saved_at timestamptz not null default now(),
  check (
    (
      decision_type = 'lineup'
      and selected_lineup_id is not null
      and cardinality(selected_player_ids) = 5
      and practice_plan is null
    )
    or (
      decision_type = 'practice_plan'
      and selected_lineup_id is null
      and cardinality(selected_player_ids) = 0
      and practice_plan is not null
    )
  )
);

create table game_coaching_recommendation_runs (
  id bigserial primary key,
  game_id text not null references games(id) on delete cascade,
  team_id text not null references teams(id) on delete cascade,
  requested_by_user_id text references users(id) on delete set null,
  provider text not null,
  model text not null,
  prompt_version text not null,
  status text not null check (status in ('succeeded', 'fallback')),
  fallback_reason text,
  output jsonb not null,
  input_tokens integer not null default 0 check (input_tokens >= 0),
  output_tokens integer not null default 0 check (output_tokens >= 0),
  latency_ms integer not null default 0 check (latency_ms >= 0),
  estimated_cost_micros bigint not null default 0 check (
    estimated_cost_micros >= 0
  ),
  created_at timestamptz not null default now()
);

create table game_stat_sessions (
  id bigserial primary key,
  game_id text not null references games(id) on delete cascade,
  team_id text not null references teams(id) on delete cascade,
  scorekeeper_user_id text references users(id) on delete set null,
  status text not null default 'open' check (status in ('open', 'submitted', 'verified', 'locked')),
  current_period integer not null default 1 check (current_period > 0),
  started_at timestamptz not null default now(),
  submitted_at timestamptz,
  unique (game_id, team_id)
);

create table scorekeeper_access_tokens (
  id text primary key,
  game_id text not null references games(id) on delete cascade,
  team_id text not null references teams(id) on delete cascade,
  token_hash text not null unique,
  created_by_user_id text references users(id) on delete set null,
  claimed_by_user_id text references users(id) on delete set null,
  revoked_by_user_id text references users(id) on delete set null,
  expires_at timestamptz not null,
  claimed_at timestamptz,
  revoked_at timestamptz,
  created_at timestamptz not null default now()
);

create index scorekeeper_access_tokens_active_idx
  on scorekeeper_access_tokens (game_id, team_id)
  where claimed_at is null and revoked_at is null;

create table scorekeeper_access_reveals (
  id text primary key,
  access_token_id text not null references scorekeeper_access_tokens(id) on delete cascade,
  game_id text not null references games(id) on delete cascade,
  team_id text not null references teams(id) on delete cascade,
  cleartext_token text not null,
  created_by_user_id text references users(id) on delete set null,
  expires_at timestamptz not null,
  consumed_at timestamptz,
  created_at timestamptz not null default now()
);

create table stat_events (
  id bigserial primary key,
  game_id text not null references games(id) on delete cascade,
  team_id text not null references teams(id) on delete cascade,
  player_id text references players(id) on delete cascade,
  created_by_user_id text references users(id) on delete set null,
  event_type text not null check (event_type in (
    'point_1',
    'point_2',
    'point_2_missed',
    'point_3',
    'point_3_missed',
    'free_throw_made',
    'free_throw_missed',
    'rebound',
    'assist',
    'steal',
    'turnover',
    'player_in',
    'player_out',
    'foul'
  )),
  value integer not null default 1,
  period_number integer check (period_number > 0),
  occurred_at timestamptz not null default now(),
  undone_at timestamptz
);

create table player_game_stats (
  id bigserial primary key,
  game_id text not null references games(id) on delete cascade,
  player_id text not null references players(id) on delete cascade,
  minutes integer not null default 0,
  points integer not null default 0,
  free_throws_made integer not null default 0,
  free_throws_attempted integer not null default 0,
  two_pointers_made integer not null default 0,
  two_pointers_attempted integer not null default 0,
  three_pointers_made integer not null default 0,
  three_pointers_attempted integer not null default 0,
  rebounds integer not null default 0,
  assists integer not null default 0,
  steals integer not null default 0,
  turnovers integer not null default 0,
  fouls integer not null default 0,
  plus_minus integer,
  play_time_violation boolean not null default false,
  notes text,
  created_at timestamptz not null default now(),
  unique (game_id, player_id)
);

create table stat_import_batches (
  id text primary key,
  game_id text not null references games(id) on delete cascade,
  team_id text not null references teams(id) on delete cascade,
  league_id text not null references leagues(id) on delete restrict,
  source_type text not null check (source_type in ('athletevault_scoresheet', 'external_scoresheet', 'manual_entry', 'ocr')),
  source_file_name text,
  status text not null default 'draft' check (status in ('draft', 'submitted', 'approved', 'rejected', 'applied')),
  created_by_user_id text not null references users(id) on delete restrict,
  submitted_by_user_id text references users(id) on delete set null,
  reviewed_by_user_id text references users(id) on delete set null,
  review_note text,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  submitted_at timestamptz,
  reviewed_at timestamptz
);

create unique index stat_import_batches_active_draft_idx
  on stat_import_batches (game_id, team_id)
  where status = 'draft';

create table stat_import_rows (
  id bigserial primary key,
  batch_id text not null references stat_import_batches(id) on delete cascade,
  player_id text references players(id) on delete set null,
  roster_team_id text references teams(id) on delete restrict,
  team_side text not null check (team_side in ('home', 'away')),
  source_player_name text not null,
  minutes integer check (minutes >= 0),
  points integer check (points >= 0),
  free_throws_made integer check (free_throws_made >= 0),
  free_throws_attempted integer check (free_throws_attempted >= 0),
  two_pointers_made integer check (two_pointers_made >= 0),
  two_pointers_attempted integer check (two_pointers_attempted >= 0),
  three_pointers_made integer check (three_pointers_made >= 0),
  three_pointers_attempted integer check (three_pointers_attempted >= 0),
  rebounds integer check (rebounds >= 0),
  assists integer check (assists >= 0),
  steals integer check (steals >= 0),
  turnovers integer check (turnovers >= 0),
  fouls integer check (fouls >= 0),
  confidence text not null default 'medium' check (confidence in ('high', 'medium', 'low')),
  row_order integer not null default 0
);

create table stat_correction_requests (
  id text primary key,
  game_id text not null references games(id) on delete cascade,
  team_id text not null references teams(id) on delete cascade,
  player_id text references players(id) on delete set null,
  requested_by_user_id text not null references users(id) on delete restrict,
  reviewed_by_user_id text references users(id) on delete set null,
  status text not null default 'pending' check (status in ('pending', 'approved', 'rejected', 'withdrawn')),
  correction_type text not null check (
    correction_type in ('minutes', 'rebounds', 'assists', 'steals', 'turnovers', 'fouls', 'plus_minus', 'notes')
  ),
  requested_change text not null,
  rationale text,
  resolution_note text,
  created_at timestamptz not null default now(),
  reviewed_at timestamptz
);

create table non_official_score_audit_events (
  id bigserial primary key,
  game_id text not null references games(id) on delete cascade,
  team_id text not null references teams(id) on delete cascade,
  changed_by_user_id text references users(id) on delete set null,
  previous_our_score integer,
  previous_opponent_score integer,
  new_our_score integer not null,
  new_opponent_score integer not null,
  team_delta integer not null,
  opponent_delta integer not null,
  created_at timestamptz not null default now()
);

create table simple_scoreboard_events (
  id bigserial primary key,
  game_id text not null references games(id) on delete cascade,
  team_id text not null references teams(id) on delete cascade,
  changed_by_user_id text references users(id) on delete set null,
  period_number integer not null check (period_number > 0),
  side text not null check (side in ('home', 'away')),
  delta integer not null check (delta in (-3, -2, -1, 1, 2, 3)),
  previous_home_score integer not null check (previous_home_score >= 0),
  previous_away_score integer not null check (previous_away_score >= 0),
  new_home_score integer not null check (new_home_score >= 0),
  new_away_score integer not null check (new_away_score >= 0),
  undoes_event_id bigint references simple_scoreboard_events(id) on delete set null,
  created_at timestamptz not null default now()
);

create table official_result_audit_events (
  id bigserial primary key,
  game_id text not null references games(id) on delete cascade,
  team_id text not null references teams(id) on delete cascade,
  action_type text not null check (action_type in ('recorded', 'verified', 'locked')),
  changed_by_user_id text references users(id) on delete set null,
  source_type text check (
    source_type in (
      'manual_entry',
      'paper_scoresheet',
      'uploaded_scoresheet_reference',
      'simple_scoreboard'
    )
  ),
  source_note text,
  our_score integer not null check (our_score >= 0),
  opponent_score integer not null check (opponent_score >= 0),
  created_at timestamptz not null default now(),
  check (
    (action_type = 'recorded' and source_type is not null)
    or (action_type in ('verified', 'locked') and source_type is null)
  )
);

create table official_result_attachments (
  id text primary key,
  league_id text not null references leagues(id) on delete restrict,
  team_id text not null references teams(id) on delete restrict,
  game_id text not null unique references games(id) on delete cascade,
  uploaded_by_user_id text references users(id) on delete set null,
  file_name text not null,
  content_type text not null check (
    content_type in ('application/pdf', 'image/jpeg', 'image/png', 'image/webp')
  ),
  file_size integer not null check (file_size > 0 and file_size <= 5242880),
  file_data bytea not null,
  created_at timestamptz not null default now()
);

create table announcements (
  id text primary key,
  author_user_id text not null references users(id) on delete restrict,
  scope_type text not null check (scope_type in ('organization', 'league', 'team')),
  scope_id text not null,
  title text not null,
  body text not null,
  created_at timestamptz not null default now()
);

create table notification_preferences (
  id bigserial primary key,
  user_id text not null references users(id) on delete cascade,
  scope_type text not null check (scope_type in ('organization', 'league', 'team')),
  scope_id text not null,
  email_enabled boolean not null default true,
  sms_enabled boolean not null default false,
  push_enabled boolean not null default false,
  created_at timestamptz not null default now(),
  unique (user_id, scope_type, scope_id)
);

create table outbound_messages (
  id text primary key,
  announcement_id text references announcements(id) on delete cascade,
  recipient_user_id text not null references users(id) on delete cascade,
  channel text not null check (channel in ('email', 'sms', 'push')),
  subject text,
  body text not null,
  status text not null default 'queued',
  created_at timestamptz not null default now()
);

create table message_delivery_logs (
  id bigserial primary key,
  outbound_message_id text not null references outbound_messages(id) on delete cascade,
  provider text,
  provider_message_id text,
  status text not null,
  failure_reason text,
  created_at timestamptz not null default now()
);

create index memberships_scope_idx on memberships(scope_type, scope_id);
create index auth_sessions_user_expires_idx on auth_sessions(user_id, expires_at desc);
create index external_identities_user_idx on external_identities(user_id);
create index platform_roles_role_idx on platform_roles(role, user_id);
create index break_glass_sessions_user_expires_idx
  on break_glass_sessions(user_id, expires_at desc);
create index break_glass_auth_events_fingerprint_idx
  on break_glass_auth_events(request_fingerprint, created_at desc);
create index platform_admin_audit_events_created_idx
  on platform_admin_audit_events(created_at desc);
create unique index feature_entitlements_plan_feature_uidx
  on feature_entitlements(plan_id, feature_key)
  where plan_id is not null;
create unique index feature_entitlements_org_feature_uidx
  on feature_entitlements(organization_id, feature_key)
  where organization_id is not null;
create index usage_events_org_created_idx
  on usage_events(organization_id, created_at desc);
create index usage_events_team_feature_idx
  on usage_events(team_id, feature_key, created_at desc);
create index commercial_audit_events_org_created_idx
  on commercial_audit_events(organization_id, created_at desc);
create index app_error_events_last_seen_idx
  on app_error_events(last_seen_at desc);
create index teams_org_idx on teams(organization_id);
create index teams_league_season_idx on teams(league_id, season_id);
create unique index seasons_league_name_uidx on seasons(league_id, lower(name));
create unique index divisions_season_name_uidx on divisions(season_id, lower(name));
create index athletes_scope_name_birthdate_idx
  on athletes (
    organization_id,
    coalesce(league_id, ''),
    lower(legal_name),
    birthdate
  );
create index players_team_idx on players(team_id);
create index players_athlete_idx on players(athlete_id, created_at);
create unique index players_active_team_athlete_uidx
  on players(team_id, athlete_id)
  where roster_status = 'active' and athlete_id is not null;
create index player_registrations_league_status_idx
  on player_registrations(league_id, registration_status, created_at desc);
create index player_registrations_assignment_pool_idx
  on player_registrations(season_id, division_id, registration_status, player_name);
create index player_registrations_guardian_user_idx
  on player_registrations(guardian_user_id);
create index parent_invites_team_status_idx on parent_invites(team_id, status, created_at desc);
create index parent_invite_reveals_lookup_idx on parent_invite_reveals(team_id, player_id, expires_at desc);
create index parent_data_requests_parent_idx
  on parent_data_requests(requested_by_user_id, created_at desc);
create index parent_data_requests_league_status_idx
  on parent_data_requests(league_id, status, created_at desc);
create unique index parent_data_requests_active_uidx
  on parent_data_requests(requested_by_user_id, player_id, request_type)
  where status in ('submitted', 'in_review');
create index practices_team_starts_idx on practices(team_id, starts_at);
create index league_team_audit_events_team_idx on league_team_audit_events(team_id, created_at desc);
create index league_structure_audit_events_league_idx
  on league_structure_audit_events(league_id, created_at desc);
create index league_staff_audit_events_team_idx
  on league_staff_audit_events(team_id, created_at desc);
create index league_staff_invites_team_status_idx
  on league_staff_invites(team_id, status, created_at desc);
create unique index league_staff_invites_active_email_uidx
  on league_staff_invites(team_id, lower(invitee_email), role)
  where status in ('queued', 'sent');
create unique index league_staff_invites_token_hash_uidx
  on league_staff_invites(token_hash)
  where token_hash is not null;
create index league_rule_audit_events_league_idx
  on league_rule_audit_events(league_id, created_at desc);
create index practice_attendance_practice_idx on practice_attendance(practice_id, recorded_at desc);
create index games_team_starts_idx on games(team_id, starts_at);
create index league_game_schedule_audit_events_game_idx
  on league_game_schedule_audit_events(game_id, created_at desc);
create index game_player_availability_game_status_idx
  on game_player_availability(game_id, status, recorded_at desc);
create index game_coaching_plans_team_updated_idx
  on game_coaching_plans(team_id, updated_at desc);
create index game_coaching_selections_team_updated_idx
  on game_coaching_selections(team_id, updated_at desc);
create index game_coaching_selection_history_game_saved_idx
  on game_coaching_selection_history(game_id, saved_at desc);
create index game_coaching_recommendation_runs_game_created_idx
  on game_coaching_recommendation_runs(game_id, created_at desc);
create index stats_player_idx on player_game_stats(player_id);
create index stat_import_batches_game_idx on stat_import_batches(game_id, created_at desc);
create index stat_import_batches_review_idx on stat_import_batches(league_id, status, submitted_at desc);
create index stat_import_rows_batch_idx on stat_import_rows(batch_id, row_order);
create index stat_correction_requests_game_idx on stat_correction_requests(game_id, created_at desc);
create index stat_correction_requests_status_idx on stat_correction_requests(status);
create index non_official_score_audit_events_game_idx on non_official_score_audit_events(game_id, created_at desc);
create index official_result_audit_events_game_idx on official_result_audit_events(game_id, created_at desc);
create index official_result_attachments_league_idx on official_result_attachments(league_id, created_at desc);
create index stat_events_game_idx on stat_events(game_id, occurred_at);
create index stat_events_player_idx on stat_events(player_id);
create index simple_scoreboard_events_game_idx
  on simple_scoreboard_events(game_id, created_at desc, id desc);

-- Public coach applications from the league microsite (migration 020).
create table coach_applications (
  id bigserial primary key,
  league_id text not null references leagues(id) on delete cascade,
  full_name text not null,
  email text not null,
  phone text,
  experience text,
  status text not null default 'background_check_pending'
    check (status in ('background_check_pending', 'approved', 'rejected')),
  background_check_provider text,
  background_check_reference text,
  background_check_result text not null default 'pending'
    check (background_check_result in ('pending', 'clear', 'consider')),
  consent_background_check boolean not null default false,
  submitted_at timestamptz not null default now(),
  reviewed_by_user_id text references users(id) on delete set null,
  reviewed_at timestamptz,
  review_note text
);
create index coach_applications_league_status_idx
  on coach_applications (league_id, status);

-- Stripe checkout for new-league onboarding (migration 025).
create table billing_orders (
  id bigserial primary key,
  purchaser_user_id text not null references users(id) on delete cascade,
  league_name text not null,
  status text not null default 'pending'
    check (status in ('pending', 'paid', 'provisioned', 'canceled')),
  order_type text not null default 'new_league'
    check (order_type in ('new_league', 'renewal', 'add_blocks')),
  stripe_checkout_session_id text,
  stripe_payment_intent_id text,
  stripe_customer_id text,
  setup_price_id text not null,
  block_price_id text not null,
  block_quantity integer not null default 1 check (block_quantity >= 1),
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

create table entitlement_notices (
  id bigserial primary key,
  organization_id text not null references organizations(id) on delete cascade,
  kind text not null check (kind in ('renewal_30d', 'expired', 'locked')),
  period_paid_through timestamptz not null,
  sent_at timestamptz not null default now(),
  unique (organization_id, kind, period_paid_through)
);

create table stripe_events (
  id text primary key,
  type text not null,
  payload jsonb not null,
  received_at timestamptz not null default now(),
  processed_at timestamptz,
  processing_error text
);
create index stripe_events_type_idx on stripe_events (type, received_at desc);
