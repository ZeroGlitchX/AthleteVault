alter table league_staff_invites
  add column if not exists token_hash text;

create unique index if not exists league_staff_invites_token_hash_uidx
  on league_staff_invites(token_hash)
  where token_hash is not null;
