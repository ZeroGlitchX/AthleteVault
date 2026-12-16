alter table seasons
  add column if not exists competition_stage text not null default 'preseason';

alter table seasons
  drop constraint if exists seasons_competition_stage_check;
alter table seasons
  add constraint seasons_competition_stage_check check (
    competition_stage in ('preseason', 'regular_season', 'postseason')
  );

alter table games
  add column if not exists competition_stage text not null default 'regular_season';
alter table games
  add column if not exists postseason_label text;

alter table games
  drop constraint if exists games_competition_stage_check;
alter table games
  add constraint games_competition_stage_check check (
    competition_stage in ('preseason', 'regular_season', 'postseason')
  );

alter table games
  drop constraint if exists games_postseason_label_check;
alter table games
  add constraint games_postseason_label_check check (
    competition_stage = 'postseason' or postseason_label is null
  );
