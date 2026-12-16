-- Collapse the season lifecycle to open / closed / archived. Nothing in the app
-- ever distinguished 'planning' from 'active' — every gate (registration intake,
-- game/practice scheduling, team registration, division creation) treated them
-- identically — so the two states were pure operator overhead. 'open' is the
-- working state; 'closed' ends intake and new events while keeping records
-- visible; 'archived' files the season away (guarded by team/event clearing).
alter table seasons drop constraint if exists seasons_status_check;
update seasons set status = 'open' where status in ('planning', 'active');
alter table seasons add constraint seasons_status_check
  check (status in ('open', 'closed', 'archived'));
alter table seasons alter column status set default 'open';

-- Reopening (closed -> open) replaces the old planning->active "activated"
-- transition in the structure audit trail; 'activated' stays valid so
-- historical rows keep their label.
alter table league_structure_audit_events
  drop constraint if exists league_structure_audit_events_action_type_check;
alter table league_structure_audit_events add constraint
  league_structure_audit_events_action_type_check check (
    action_type in ('created', 'updated', 'activated', 'reopened', 'closed', 'archived', 'restored')
  );
