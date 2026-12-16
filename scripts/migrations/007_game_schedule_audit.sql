create table if not exists league_game_schedule_audit_events (
  id bigserial primary key,
  league_id text not null references leagues(id) on delete cascade,
  game_id text not null references games(id) on delete cascade,
  changed_by_user_id text references users(id) on delete set null,
  previous_values jsonb not null,
  new_values jsonb not null,
  created_at timestamptz not null default now()
);

create index if not exists league_game_schedule_audit_events_game_idx
  on league_game_schedule_audit_events(game_id, created_at desc);
