-- Season wind-down support: a terminal "not placed" outcome for registrations
-- that were never assigned/promoted. Closing a season already blocks new intake;
-- this status lets League Ops resolve the leftover pool in one action instead of
-- leaving pending rows pointing at a closed season forever. Archiving now also
-- requires the pool to be resolved (enforced in the app) and purges
-- never-promoted rows as data-minimization.
alter table player_registrations
  drop constraint if exists player_registrations_registration_status_check;
alter table player_registrations add constraint
  player_registrations_registration_status_check check (
    registration_status in ('pending', 'reviewed', 'assigned', 'waitlisted', 'withdrawn', 'not_placed')
  );
