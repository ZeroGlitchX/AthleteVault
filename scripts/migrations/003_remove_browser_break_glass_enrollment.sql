drop table if exists break_glass_enrollment_sessions;
drop table if exists break_glass_enrollments;

alter table break_glass_auth_events
  drop constraint if exists break_glass_auth_events_event_type_check;
alter table break_glass_auth_events
  add constraint break_glass_auth_events_event_type_check check (
    event_type in ('login_succeeded', 'login_failed', 'logout', 'session_expired')
  );
