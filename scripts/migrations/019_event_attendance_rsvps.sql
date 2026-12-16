-- Parent/guardian RSVP ("Is <child> going?") for upcoming games and practices.
-- Parent-sourced intent, intentionally separate from coach-set
-- game_player_availability and coach-recorded practice_attendance. event_id is
-- polymorphic over games/practices (no FK, like memberships.scope_id); rows are
-- guardian-scoped and cascade when the player is deleted.
create table if not exists event_attendance_rsvps (
  player_id text not null references players(id) on delete cascade,
  event_type text not null check (event_type in ('game', 'practice')),
  event_id text not null,
  status text not null check (status in ('going', 'maybe', 'not_going')),
  set_by_user_id text references users(id) on delete set null,
  updated_at timestamptz not null default now(),
  primary key (player_id, event_type, event_id)
);
