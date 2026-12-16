-- 016 Registration embed intake
-- Per-season registration-open gate plus an opaque embed key. The public ingest
-- endpoint resolves a submission's key to a season and accepts it only while the
-- season's registration window is open. Pulling the embed is cosmetic; this gate
-- is the authoritative close. Rotating the key invalidates outstanding embeds.

alter table seasons
  add column if not exists registration_open boolean not null default false;

alter table seasons
  add column if not exists registration_embed_key text unique;
