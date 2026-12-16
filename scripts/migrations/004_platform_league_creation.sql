alter table platform_admin_audit_events
  drop constraint if exists platform_admin_audit_events_action_type_check;
alter table platform_admin_audit_events
  add constraint platform_admin_audit_events_action_type_check check (
    action_type in (
      'platform_role_granted',
      'platform_role_revoked',
      'league_created',
      'membership_granted',
      'membership_revoked'
    )
  );
