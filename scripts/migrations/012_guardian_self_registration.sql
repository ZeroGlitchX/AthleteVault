-- Guardian-first self-registration: an authenticated guardian registers their
-- own child into a league they are connected to. The registration carries the
-- guardian's verified account and an admin-confirmed verification stamp.

alter table player_registrations
  add column if not exists guardian_user_id text references users(id) on delete set null;

alter table player_registrations
  add column if not exists verified_at timestamptz;

alter table player_registrations
  add column if not exists verified_by_user_id text references users(id) on delete set null;

-- Allow 'guardian' as a registration source (authenticated guardian self-service).
alter table player_registrations
  drop constraint if exists player_registrations_source_check;

alter table player_registrations
  add constraint player_registrations_source_check check (
    source in ('manual', 'csv', 'hosted_form', 'embedded_form', 'provider', 'seed', 'guardian')
  );

create index if not exists player_registrations_guardian_user_idx
  on player_registrations(guardian_user_id);
