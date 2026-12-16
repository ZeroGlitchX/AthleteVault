create table if not exists platform_roles (
  user_id text not null references users(id) on delete cascade,
  role text not null check (role in ('platform_super_admin')),
  granted_by_user_id text references users(id) on delete set null,
  created_at timestamptz not null default now(),
  primary key (user_id, role)
);

create table if not exists break_glass_sessions (
  id text primary key,
  user_id text not null references users(id) on delete cascade,
  token_hash text not null unique,
  expires_at timestamptz not null,
  last_seen_at timestamptz not null default now(),
  created_at timestamptz not null default now()
);

create table if not exists break_glass_auth_events (
  id bigserial primary key,
  user_id text references users(id) on delete set null,
  event_type text not null check (
    event_type in ('login_succeeded', 'login_failed', 'logout', 'session_expired')
  ),
  request_fingerprint text not null,
  detail text,
  created_at timestamptz not null default now()
);

create table if not exists platform_admin_audit_events (
  id bigserial primary key,
  changed_by_user_id text references users(id) on delete set null,
  target_user_id text references users(id) on delete set null,
  action_type text not null check (
    action_type in (
      'platform_role_granted',
      'platform_role_revoked',
      'membership_granted',
      'membership_revoked'
    )
  ),
  scope_type text,
  scope_id text,
  role text not null,
  created_at timestamptz not null default now()
);

create index if not exists platform_roles_role_idx
  on platform_roles(role, user_id);
create index if not exists break_glass_sessions_user_expires_idx
  on break_glass_sessions(user_id, expires_at desc);
create index if not exists break_glass_auth_events_fingerprint_idx
  on break_glass_auth_events(request_fingerprint, created_at desc);
create index if not exists platform_admin_audit_events_created_idx
  on platform_admin_audit_events(created_at desc);
