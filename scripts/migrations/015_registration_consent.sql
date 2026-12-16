-- Consent captured in the registration form: a typed-name e-signature on the
-- permission/liability waiver. Records who signed and when; the document itself
-- is generated on demand, not stored (see league_ops_player_onboarding_workflow.md).

alter table player_registrations
  add column if not exists consent_signer_name text;

alter table player_registrations
  add column if not exists consent_signed_at timestamptz;
