-- Support guarded super-admin user deletion with audit preservation.
--
-- Audit tables are historical records and should survive deletion of the users
-- they reference. league_staff_audit_events.staff_user_id is purely an audit
-- column (the live coaching relationship lives in memberships, on delete cascade),
-- so we drop its FK and keep the original user id on the row. A deleted_users
-- tombstone maps that id back to a name/email after the account is gone.

create table if not exists deleted_users (
  id text primary key,
  name text not null,
  email text,
  deleted_by_user_id text references users(id) on delete set null,
  deleted_at timestamptz not null default now(),
  summary jsonb not null default '{}'::jsonb
);

alter table league_staff_audit_events
  drop constraint if exists league_staff_audit_events_staff_user_id_fkey;
