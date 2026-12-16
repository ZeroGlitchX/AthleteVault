-- Collapse team status to active / archived. Preseason/in-season/postseason at
-- the team level duplicated context that already lives on the season and on each
-- game's competition stage — no gate ever distinguished them (every check was
-- simply status <> 'archived'). A team is either operating or filed away.
alter table teams drop constraint if exists teams_status_check;
update teams set status = 'active' where status in ('preseason', 'in_season', 'postseason');
alter table teams add constraint teams_status_check
  check (status in ('active', 'archived'));
alter table teams alter column status set default 'active';
