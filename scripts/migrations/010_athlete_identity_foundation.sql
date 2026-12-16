create table if not exists athletes (
  id text primary key,
  organization_id text not null references organizations(id) on delete restrict,
  league_id text references leagues(id) on delete restrict,
  legal_name text not null,
  preferred_name text,
  birthdate date not null,
  status text not null default 'active' check (
    status in ('active', 'inactive', 'merged')
  ),
  merged_into_athlete_id text references athletes(id) on delete restrict,
  created_at timestamptz not null default now(),
  updated_at timestamptz not null default now(),
  check (
    (status = 'merged' and merged_into_athlete_id is not null)
    or (status <> 'merged' and merged_into_athlete_id is null)
  ),
  check (merged_into_athlete_id is null or merged_into_athlete_id <> id)
);

create index if not exists athletes_scope_name_birthdate_idx
  on athletes (
    organization_id,
    coalesce(league_id, ''),
    lower(legal_name),
    birthdate
  );

create table if not exists athlete_guardians (
  athlete_id text not null references athletes(id) on delete cascade,
  guardian_user_id text not null references users(id) on delete restrict,
  relationship_label text,
  is_primary boolean not null default false,
  created_at timestamptz not null default now(),
  primary key (athlete_id, guardian_user_id)
);

alter table players
  add column if not exists athlete_id text references athletes(id) on delete restrict;

insert into athletes (
  id,
  organization_id,
  league_id,
  legal_name,
  birthdate
)
select
  'ath_' || player.id,
  coalesce(league.organization_id, team.organization_id),
  team.league_id,
  player.name,
  player.birthdate
from players player
join teams team on team.id = player.team_id
left join leagues league on league.id = team.league_id
where player.athlete_id is null
on conflict (id) do nothing;

update players player
set athlete_id = 'ath_' || player.id
where player.athlete_id is null;

insert into athlete_guardians (
  athlete_id,
  guardian_user_id,
  is_primary
)
select distinct
  player.athlete_id,
  player.guardian_user_id,
  true
from players player
where player.athlete_id is not null
  and player.guardian_user_id is not null
on conflict (athlete_id, guardian_user_id) do nothing;

create index if not exists players_athlete_idx
  on players(athlete_id, created_at);

create unique index if not exists players_active_team_athlete_uidx
  on players(team_id, athlete_id)
  where roster_status = 'active' and athlete_id is not null;

do $$
begin
  if exists (
    select 1
    from players player
    left join athletes athlete on athlete.id = player.athlete_id
    join teams team on team.id = player.team_id
    left join leagues league on league.id = team.league_id
    where player.athlete_id is null
      or athlete.id is null
      or athlete.organization_id <> coalesce(league.organization_id, team.organization_id)
      or athlete.league_id is distinct from team.league_id
  ) then
    raise exception 'Athlete identity backfill failed scope or linkage validation.';
  end if;
end
$$;

alter table players
  alter column athlete_id set not null;
