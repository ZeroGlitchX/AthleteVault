alter table games
  drop constraint if exists games_official_stat_source_check;
alter table games
  add constraint games_official_stat_source_check check (
    official_stat_source in (
      'live_scorekeeper',
      'simple_scoreboard',
      'scoresheet_import'
    )
  );

create table if not exists simple_scoreboard_events (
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

create index if not exists simple_scoreboard_events_game_idx
  on simple_scoreboard_events(game_id, created_at desc, id desc);

alter table official_result_audit_events
  drop constraint if exists official_result_audit_events_source_type_check;
alter table official_result_audit_events
  add constraint official_result_audit_events_source_type_check check (
    source_type in (
      'manual_entry',
      'paper_scoresheet',
      'uploaded_scoresheet_reference',
      'simple_scoreboard'
    )
  );
