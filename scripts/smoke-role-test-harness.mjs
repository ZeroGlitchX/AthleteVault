import { createHash, randomBytes, randomUUID } from "node:crypto";
import { createClient } from "./db.mjs";

const client = createClient();
const sessionIds = [];
const temporaryGameId = `role_harness_schedule_${randomUUID()}`;
const temporaryStaffInviteId = `role_harness_staff_invite_${randomUUID()}`;
const temporaryStaffInviteToken = randomBytes(32).toString("base64url");
const baseUrl = process.env.ROLE_HARNESS_BASE_URL || "http://127.0.0.1:3000";

function hashToken(token) {
  return createHash("sha256").update(token).digest("hex");
}

async function createRoleSession(userId) {
  const token = randomBytes(32).toString("base64url");
  const sessionId = `role_harness_smoke_${randomUUID()}`;

  await client.query(
    `
    insert into auth_sessions (id, user_id, token_hash, expires_at)
    values ($1, $2, $3, now() + interval '5 minutes')
    `,
    [sessionId, userId, hashToken(token)]
  );
  sessionIds.push(sessionId);

  return { cookie: `athletevault_role_test=${token}` };
}

async function fetchPage(path, headers) {
  const response = await fetch(`${baseUrl}${path}`, {
    headers,
    redirect: "manual"
  });

  return {
    body: await response.text(),
    status: response.status
  };
}

function hasLink(body, href) {
  return body.includes(`href="${href}"`);
}

try {
  await client.connect();
  await client.query(
    `
    insert into games (
      id,
      team_id,
      game_type,
      competition_stage,
      opponent,
      opponent_team_id,
      starts_at,
      location,
      stats_status
    )
    values (
      $1,
      't_storm_5g',
      'official',
      'regular_season',
      'Suburban Phoenix 10U Boys',
      't_phoenix_10u',
      now() + interval '2 hours',
      'Role harness court',
      'draft'
    )
    `,
    [temporaryGameId]
  );
  await client.query(
    `
    insert into memberships (user_id, scope_type, scope_id, role)
    values ('u_scorekeeper', 'game', $1, 'game_scorekeeper')
    on conflict do nothing
    `,
    [temporaryGameId]
  );
  await client.query(
    `
    insert into league_staff_invites (
      id,
      league_id,
      team_id,
      invitee_name,
      invitee_email,
      role,
      status,
      token_hash,
      expires_at
    )
    select
      $1,
      'l_northstar_hoops_aau',
      't_phoenix_10u',
      name,
      email,
      'team_assistant_coach',
      'queued',
      $2,
      now() + interval '5 minutes'
    from users
    where id = 'u_priya'
    `,
    [temporaryStaffInviteId, hashToken(temporaryStaffInviteToken)]
  );

  const login = await fetchPage("/login", {});
  const signUp = await fetchPage("/sign-up", {});
  if (
    login.status !== 200 ||
    !login.body.includes("Secure Account Access") ||
    !login.body.includes("Development role harness") ||
    signUp.status !== 200
  ) {
    throw new Error("Clerk sign-in, sign-up, and the role harness did not render together.");
  }

  const assistantHeaders = await createRoleSession("u_priya");
  const staffInvite = await fetchPage(
    `/staff-invite/${temporaryStaffInviteToken}`,
    assistantHeaders
  );
  if (
    staffInvite.status !== 200 ||
    staffInvite.body.includes("Identity matched") ||
    staffInvite.body.includes("Accept Coaching Role") ||
    !staffInvite.body.includes("A verified Clerk sign-in is required") ||
    !hasLink(
      staffInvite.body,
      `/sign-up?redirect_url=%2Fstaff-invite%2F${temporaryStaffInviteToken}`
    )
  ) {
    throw new Error("Development role fixture bypassed staff invitation verification.");
  }

  const assistant = await fetchPage("/teams/t_phoenix_10u", assistantHeaders);
  if (
    assistant.status !== 200 ||
    !hasLink(assistant.body, "/teams/t_phoenix_10u") ||
    !hasLink(assistant.body, "/leagues/l_northstar_hoops_aau/standings") ||
    hasLink(assistant.body, "/teams/t_phoenix_10u/admin")
  ) {
    throw new Error("Assistant role-test override failed.");
  }

  const headCoachHeaders = await createRoleSession("u_marcus");
  const headCoach = await fetchPage(
    "/teams/t_phoenix_10u/admin",
    headCoachHeaders
  );
  if (
    headCoach.status !== 200 ||
    !hasLink(headCoach.body, "/teams/t_phoenix_10u/admin") ||
    !hasLink(headCoach.body, "/teams/t_phoenix_10u") ||
    !hasLink(headCoach.body, "/leagues/l_northstar_hoops_aau/standings") ||
    hasLink(headCoach.body, "/leagues/l_northstar_hoops_aau/admin")
  ) {
    throw new Error("Head-coach-only role-test override failed.");
  }

  const scorekeeperHeaders = await createRoleSession("u_scorekeeper");
  const simpleScoreboard = await fetchPage(
    `/teams/t_storm_5g/games/${temporaryGameId}/scorekeeper`,
    scorekeeperHeaders
  );
  const fullScorekeeper = await fetchPage(
    `/teams/t_storm_5g/games/${temporaryGameId}/scorekeeper?mode=full`,
    scorekeeperHeaders
  );
  const awayFullScorekeeper = await fetchPage(
    `/teams/t_storm_5g/games/${temporaryGameId}/scorekeeper?mode=full&side=away`,
    scorekeeperHeaders
  );
  if (
    simpleScoreboard.status !== 200 ||
    !simpleScoreboard.body.includes("Phone Scoreboard") ||
    !simpleScoreboard.body.includes("Submit Final Score") ||
    hasLink(
      simpleScoreboard.body,
      `/teams/t_storm_5g/games/${temporaryGameId}`
    ) ||
    hasLink(
      simpleScoreboard.body,
      "/leagues/l_northstar_hoops_aau/standings"
    ) ||
    fullScorekeeper.status !== 200 ||
    !fullScorekeeper.body.includes("Stat Pad") ||
    !fullScorekeeper.body.includes("side=away") ||
    awayFullScorekeeper.status !== 200 ||
    !awayFullScorekeeper.body.includes("Aaron Pitts") ||
    hasLink(
      fullScorekeeper.body,
      `/teams/t_storm_5g/games/${temporaryGameId}`
    ) ||
    hasLink(
      fullScorekeeper.body,
      "/leagues/l_northstar_hoops_aau/standings"
    )
  ) {
    throw new Error(
      `Scorekeeper mode check failed: ${JSON.stringify({
        simpleStatus: simpleScoreboard.status,
        simpleTitle: simpleScoreboard.body.includes("Phone Scoreboard"),
        simpleSubmit: simpleScoreboard.body.includes("Submit Final Score"),
        simpleGameLink: hasLink(
          simpleScoreboard.body,
          `/teams/t_storm_5g/games/${temporaryGameId}`
        ),
        simpleStandings: hasLink(
          simpleScoreboard.body,
          "/leagues/l_northstar_hoops_aau/standings"
        ),
        fullStatus: fullScorekeeper.status,
        fullStatPad: fullScorekeeper.body.includes("Stat Pad"),
        fullAwayLink: fullScorekeeper.body.includes("side=away"),
        awayStatus: awayFullScorekeeper.status,
        awayPlayer: awayFullScorekeeper.body.includes("Aaron Pitts"),
        fullGameLink: hasLink(
          fullScorekeeper.body,
          `/teams/t_storm_5g/games/${temporaryGameId}`
        ),
        fullStandings: hasLink(
          fullScorekeeper.body,
          "/leagues/l_northstar_hoops_aau/standings"
        )
      })}`
    );
  }
  const untouchedCaptureState = await client.query(
    `
    select stats_status, official_stat_source
    from games
    where id = $1
    `,
    [temporaryGameId]
  );
  if (
    untouchedCaptureState.rows[0]?.stats_status !== "draft" ||
    untouchedCaptureState.rows[0]?.official_stat_source !== null
  ) {
    throw new Error("Viewing scorekeeper modes started capture before an event.");
  }

  const leagueHeaders = await createRoleSession("u_kyle");
  const league = await fetchPage("/teams/t_heat_5g/admin", leagueHeaders);
  if (
    league.status !== 200 ||
    !hasLink(league.body, "/teams/t_heat_5g/admin") ||
    hasLink(league.body, "/teams/t_heat_5g")
  ) {
    throw new Error("League-admin role-test override failed.");
  }

  const leagueStructure = await fetchPage(
    "/leagues/l_northstar_hoops_aau/admin/structure",
    leagueHeaders
  );
  if (
    leagueStructure.status !== 200 ||
    !leagueStructure.body.includes("Basketball stage") ||
    !leagueStructure.body.includes("Regular Season") ||
    !leagueStructure.body.includes("Postseason")
  ) {
    throw new Error("Season-stage management did not render for League Ops.");
  }

  const leagueSchedule = await fetchPage(
    "/leagues/l_northstar_hoops_aau/admin/schedule",
    leagueHeaders
  );
  if (
    leagueSchedule.status !== 200 ||
    !leagueSchedule.body.includes("Edit / Reschedule") ||
    !leagueSchedule.body.includes("Save Schedule Changes")
  ) {
    throw new Error("Audited official-game schedule editor did not render.");
  }

  const leagueGameDetail = await fetchPage(
    `/teams/t_storm_5g/games/${temporaryGameId}`,
    leagueHeaders
  );
  const leagueScoresheet = await fetchPage(
    `/teams/t_storm_5g/games/${temporaryGameId}/scoresheet`,
    leagueHeaders
  );
  if (
    leagueGameDetail.status !== 200 ||
    !leagueGameDetail.body.includes("Role harness court") ||
    leagueScoresheet.status !== 200 ||
    !leagueScoresheet.body.includes("Official Scoresheet")
  ) {
    throw new Error("League Ops game detail or scoresheet access failed.");
  }

  const competition = await fetchPage(
    "/leagues/l_northstar_hoops_aau/admin/standings",
    leagueHeaders
  );
  if (
    competition.status !== 200 ||
    !competition.body.includes("Standings") ||
    !competition.body.includes("Postseason") ||
    !competition.body.includes("locked regular-season official results")
  ) {
    throw new Error("League competition center did not render.");
  }

  const leagueNews = await fetchPage(
    "/leagues/l_northstar_hoops_aau/admin/announcements",
    leagueHeaders
  );
  const leagueRules = await fetchPage(
    "/leagues/l_northstar_hoops_aau/admin/rules",
    leagueHeaders
  );
  if (
    leagueNews.status !== 200 ||
    !leagueNews.body.includes("Queue League Announcement") ||
    leagueRules.status !== 200 ||
    !leagueRules.body.includes("Standings tie-break policy")
  ) {
    throw new Error("League announcements or tie-break policy did not render.");
  }

  const coachCompetition = await fetchPage(
    "/leagues/l_northstar_hoops_aau/standings",
    assistantHeaders
  );
  if (
    coachCompetition.status !== 200 ||
    !coachCompetition.body.includes("Read-only league results") ||
    hasLink(
      coachCompetition.body,
      "/leagues/l_northstar_hoops_aau/admin/schedule"
    )
  ) {
    throw new Error("Coach read-only standings access failed.");
  }

  const parentHeaders = await createRoleSession("u_chen");
  const parent = await fetchPage("/parent", parentHeaders);
  const parentSchedule = await fetchPage("/parent?section=schedule", parentHeaders);
  const parentAnnouncements = await fetchPage(
    "/parent?section=announcements",
    parentHeaders
  );
  const parentStandings = await fetchPage(
    "/parent?section=standings",
    parentHeaders
  );
  const parentCompetition = await fetchPage(
    "/leagues/l_northstar_hoops_aau/standings",
    parentHeaders
  );
  if (
    parent.status !== 200 ||
    !parent.body.includes("Parent Home") ||
    !parent.body.includes("Chat Soon") ||
    !parent.body.includes("Current family view") ||
    parentSchedule.status !== 200 ||
    !parentSchedule.body.includes("Recent Schedule") ||
    parentAnnouncements.status !== 200 ||
    !parentAnnouncements.body.includes("Team &amp; League Announcements") ||
    parentStandings.status !== 200 ||
    !parentStandings.body.includes("Tie-break policy") ||
    !parentStandings.body.includes("MN Storm 5th Grade Girls") ||
    !parentStandings.body.includes(">5G<") ||
    parentStandings.body.includes("<option") ||
    hasLink(parent.body, "/teams/t_storm_5g/roster") ||
    !parent.body.includes("section=standings") ||
    parentCompetition.status !== 200 ||
    !parentCompetition.body.includes("Read-only league results")
  ) {
    throw new Error(
      `Parent family workspace access failed: ${JSON.stringify({
        parentStatus: parent.status,
        parentHome: parent.body.includes("Parent Home"),
        chatSoon: parent.body.includes("Chat Soon"),
        currentFamilyView: parent.body.includes("Current family view"),
        scheduleStatus: parentSchedule.status,
        recentSchedule: parentSchedule.body.includes("Recent Schedule"),
        announcementsStatus: parentAnnouncements.status,
        announcementsTitle: parentAnnouncements.body.includes(
          "Team &amp; League Announcements"
        ),
        standingsStatus: parentStandings.status,
        standingsContent: parentStandings.body.includes("Tie-break policy"),
        standingsTeam: parentStandings.body.includes(
          "MN Storm 5th Grade Girls"
        ),
        standingsDivision: parentStandings.body.includes(">5G<"),
        standingsHasDropdown: parentStandings.body.includes("<option"),
        rosterLink: hasLink(parent.body, "/teams/t_storm_5g/roster"),
        parentStandingsLink: parent.body.includes("section=standings"),
        competitionStatus: parentCompetition.status,
        competitionContent: parentCompetition.body.includes(
          "Read-only league results"
        )
      })}`
    );
  }

  console.log("Clerk-backed development role harness smoke test passed.");
} finally {
  await client.query(
    `
    delete from memberships
    where user_id = 'u_scorekeeper'
      and scope_type = 'game'
      and scope_id = $1
      and role = 'game_scorekeeper'
    `,
    [temporaryGameId]
  );
  await client.query("delete from league_staff_invites where id = $1", [
    temporaryStaffInviteId
  ]);
  await client.query("delete from games where id = $1", [temporaryGameId]);
  if (sessionIds.length) {
    await client.query("delete from auth_sessions where id = any($1::text[])", [
      sessionIds
    ]);
  }
  await client.end();
}
