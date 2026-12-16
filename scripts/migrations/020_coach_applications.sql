-- Public coach applications with an integration-ready background-check status.
-- A coach applies from the league microsite; the row starts life pending a
-- background check (provider + reference are stubs a real vendor webhook can
-- later fill in), and a league admin reviews/approves or rejects before the
-- coach is placed with a team.
create table if not exists coach_applications (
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

create index if not exists coach_applications_league_status_idx
  on coach_applications (league_id, status);
