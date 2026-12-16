import { createHash, randomBytes } from "node:crypto";
import { createClient } from "./db.mjs";

const token = randomBytes(32).toString("base64url");
const tokenHash = createHash("sha256").update(token).digest("hex");
const sessionId = `bgs_smoke_${Date.now()}`;
const client = createClient();

try {
  await client.connect();
  const adminResult = await client.query(
    `
    select user_id
    from platform_roles
    where role = 'platform_super_admin'
    order by created_at
    limit 1
    `
  );
  const admin = adminResult.rows[0];

  if (!admin) {
    throw new Error("A platform super-admin is required for the smoke test.");
  }

  await client.query(
    `
    insert into break_glass_sessions (id, user_id, token_hash, expires_at)
    values ($1, $2, $3, now() + interval '5 minutes')
    `,
    [sessionId, admin.user_id, tokenHash]
  );

  const headers = {
    cookie: `athletevault_break_glass=${token}`
  };
  const response = await fetch("http://127.0.0.1:3000/platform-admin", {
    headers,
    redirect: "manual"
  });
  const body = await response.text();

  if (
    response.status !== 200 ||
    !body.includes("Platform Operations") ||
    !body.includes("Create a Distinct League") ||
    !body.includes("emergency local authentication")
  ) {
    throw new Error(`Emergency console smoke test failed with HTTP ${response.status}.`);
  }

  const unassignedLeagueResult = await client.query(
    `
    select league.id
    from leagues league
    where not exists (
      select 1
      from memberships membership
      where membership.user_id = $1
        and membership.scope_type = 'league'
        and membership.scope_id = league.id
        and membership.role = 'league_admin'
    )
    order by league.name
    limit 1
    `,
    [admin.user_id]
  );
  const unassignedLeague = unassignedLeagueResult.rows[0];

  if (unassignedLeague) {
    const leagueResponse = await fetch(
      `http://127.0.0.1:3000/leagues/${unassignedLeague.id}/admin`,
      { headers, redirect: "manual" }
    );
    const leagueBody = await leagueResponse.text();

    if (leagueResponse.status !== 200 || !leagueBody.includes("League Ops")) {
      throw new Error(
        `Platform super-admin league recovery access failed with HTTP ${leagueResponse.status}.`
      );
    }
  }

  const unassignedTeamResult = await client.query(
    `
    select team.id
    from teams team
    where not exists (
      select 1
      from memberships membership
      where membership.user_id = $1
        and (
          (
            membership.scope_type = 'organization'
            and membership.scope_id = team.organization_id
            and membership.role in ('org_owner', 'org_admin')
          )
          or (
            membership.scope_type = 'league'
            and membership.scope_id = team.league_id
            and membership.role = 'league_admin'
          )
        )
    )
    order by (team.id = 't_eagles_jv') desc, team.name
    limit 1
    `,
    [admin.user_id]
  );
  const unassignedTeam = unassignedTeamResult.rows[0];

  if (unassignedTeam) {
    const teamResponse = await fetch(
      `http://127.0.0.1:3000/teams/${unassignedTeam.id}/admin`,
      { headers, redirect: "manual" }
    );
    const teamBody = await teamResponse.text();

    if (teamResponse.status !== 200 || !teamBody.includes("Team Management")) {
      throw new Error(
        `Platform super-admin team recovery access failed with HTTP ${teamResponse.status}.`
      );
    }
  }

  console.log(
    "Emergency platform console, league recovery, and team recovery access smoke test passed."
  );
} finally {
  await client.query("delete from break_glass_sessions where id = $1", [sessionId]);
  await client.end();
}
