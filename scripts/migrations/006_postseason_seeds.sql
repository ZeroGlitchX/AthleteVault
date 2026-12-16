alter table games
  add column if not exists home_seed integer;
alter table games
  add column if not exists away_seed integer;

alter table games
  drop constraint if exists games_home_seed_check;
alter table games
  add constraint games_home_seed_check check (
    home_seed is null or home_seed > 0
  );

alter table games
  drop constraint if exists games_away_seed_check;
alter table games
  add constraint games_away_seed_check check (
    away_seed is null or away_seed > 0
  );

alter table games
  drop constraint if exists games_postseason_context_check;
alter table games
  drop constraint if exists games_postseason_label_check;
alter table games
  add constraint games_postseason_context_check check (
    competition_stage = 'postseason'
    or (
      postseason_label is null
      and home_seed is null
      and away_seed is null
    )
  );
