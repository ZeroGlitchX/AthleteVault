-- Dedicated, local-only break-glass emergency super-admin.
--
-- Previously break-glass bound to whatever users row matched BREAK_GLASS_USER_EMAIL
-- (a personal Clerk account). This creates a standalone, protected emergency
-- identity instead. is_protected blocks deletion and platform-role revocation so
-- emergency access can never be removed (renaming the display name is still fine).
-- Point BREAK_GLASS_USER_EMAIL at this account's email.

alter table users
  add column if not exists is_protected boolean not null default false;

insert into users (id, name, email, is_protected)
values (
  'u_break_glass_emergency',
  'AthleteVault Emergency',
  'athletevault-emergency@athletevault.local',
  true
)
on conflict (id) do update set is_protected = true;

insert into platform_roles (user_id, role)
values ('u_break_glass_emergency', 'platform_super_admin')
on conflict (user_id, role) do nothing;
