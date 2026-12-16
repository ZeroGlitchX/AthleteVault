// Demo-league reset: wipes everything belonging to the NorthStar demo world
// (league, orgs, fixture users, and all dependent rows) inside one
// transaction, then reseeds it via seed.mjs with dates relative to now. Run
// it whenever the demo should be fresh — upcoming events move back into the
// future and any state testers broke is recreated.
//
//   npm run demo:reset
//
// Suggested VPS cron (nightly, 09:11 UTC):
//   11 9 * * * cd /srv/athletevault && docker compose exec -T web node scripts/demo-reset.mjs >> /var/log/athletevault-demo-reset.log 2>&1
//
// The wipe is scoped strictly to the demo league + fixture users, so real
// leagues sharing the database are untouched. If any step fails, the
// transaction rolls back and the previous demo data stays intact.

import { execFileSync } from "node:child_process";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "./db.mjs";
import { DEMO_FIXTURE_ORG_IDS, DEMO_FIXTURE_USER_IDS } from "./demo-fixture.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));
const LEAGUE_ID = "l_northstar_hoops_aau";

const client = createClient();
await client.connect();

try {
  await client.query("begin");
  const del = async (label, sql, params = []) => {
    const result = await client.query(sql, params);
    if (result.rowCount) {
      console.log(`  - ${label}: ${result.rowCount}`);
    }
  };

  console.log(`Wiping demo league ${LEAGUE_ID} ...`);

  // Restrict-edged leaves first; everything else cascades from teams /
  // seasons / leagues / users / organizations.
  await del(
    "parent data requests",
    "delete from parent_data_requests where league_id = $1",
    [LEAGUE_ID]
  );
  await del(
    "stat import rows",
    `delete from stat_import_rows where batch_id in
       (select id from stat_import_batches where league_id = $1)`,
    [LEAGUE_ID]
  );
  await del(
    "stat import batches",
    "delete from stat_import_batches where league_id = $1",
    [LEAGUE_ID]
  );
  await del(
    "stat correction requests",
    `delete from stat_correction_requests where team_id in
       (select id from teams where league_id = $1)
       or requested_by_user_id = any($2)`,
    [LEAGUE_ID, DEMO_FIXTURE_USER_IDS]
  );
  await del(
    "official result attachments",
    "delete from official_result_attachments where league_id = $1",
    [LEAGUE_ID]
  );
  await del(
    "announcements",
    "delete from announcements where author_user_id = any($1)",
    [DEMO_FIXTURE_USER_IDS]
  );
  await del(
    "team audit events",
    "delete from league_team_audit_events where league_id = $1",
    [LEAGUE_ID]
  );
  await del(
    "structure audit events",
    "delete from league_structure_audit_events where league_id = $1",
    [LEAGUE_ID]
  );
  await del(
    "staff audit events",
    "delete from league_staff_audit_events where league_id = $1",
    [LEAGUE_ID]
  );
  await del(
    "rule audit events",
    "delete from league_rule_audit_events where league_id = $1",
    [LEAGUE_ID]
  );
  await del(
    "athlete guardians",
    `delete from athlete_guardians where athlete_id in
       (select id from athletes where league_id = $1)`,
    [LEAGUE_ID]
  );
  await del(
    "players",
    `delete from players where team_id in
       (select id from teams where league_id = $1)`,
    [LEAGUE_ID]
  );
  await del("athletes", "delete from athletes where league_id = $1", [LEAGUE_ID]);
  await del(
    "registrations",
    "delete from player_registrations where league_id = $1",
    [LEAGUE_ID]
  );
  // Games must go before teams: deleting a team null's opponent_team_id on
  // the opposing team's rows, which violates the official-game check.
  await del(
    "games",
    `delete from games where team_id in (select id from teams where league_id = $1)
       or opponent_team_id in (select id from teams where league_id = $1)`,
    [LEAGUE_ID]
  );
  // Cascades practices, attendance, RSVPs, coaching plans/runs, scorekeeper
  // access, parent invites, staff invites, and score audits.
  await del("teams", "delete from teams where league_id = $1", [LEAGUE_ID]);
  await del(
    "divisions",
    "delete from divisions where league_id = $1",
    [LEAGUE_ID]
  );
  await del("seasons", "delete from seasons where league_id = $1", [LEAGUE_ID]);
  // Cascades coach applications and schedule audit events.
  await del("league", "delete from leagues where id = $1", [LEAGUE_ID]);
  // Cascades memberships, sessions, identities, notification preferences,
  // outbound messages.
  await del(
    "fixture users",
    "delete from users where id = any($1)",
    [DEMO_FIXTURE_USER_IDS]
  );
  // Cascades account subscriptions and org-scoped entitlements/usage events.
  await del(
    "fixture organizations",
    "delete from organizations where id = any($1)",
    [DEMO_FIXTURE_ORG_IDS]
  );
  await del(
    "registration rate limits",
    "delete from registration_rate_limits where true"
  );

  await client.query("commit");
  console.log("Wipe committed.");
} catch (error) {
  await client.query("rollback");
  console.error("Demo wipe failed — previous demo data left intact.");
  console.error(error);
  process.exit(1);
} finally {
  await client.end();
}

console.log("Reseeding demo world ...");
execFileSync(process.execPath, [join(__dirname, "seed.mjs")], {
  stdio: "inherit"
});
console.log("Demo reset complete.");
