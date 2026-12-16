import { readFile } from "node:fs/promises";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { createClient } from "./db.mjs";

const __dirname = dirname(fileURLToPath(import.meta.url));

// Mirrors slugifyLeagueName in src/lib/public-league.ts.
function slugifyLeagueName(name) {
  const slug = name
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "-")
    .replace(/^-+|-+$/g, "");
  return slug || "league";
}
const rootDir = join(__dirname, "..");

// Default fixture is generated with dates relative to now (see
// demo-fixture.mjs), so a fresh seed never has stale schedules. Pass a JSON
// path to seed a hand-written fixture instead:
//   node scripts/seed.mjs [fixture.json]
const fixturePath = process.argv[2] ? join(process.cwd(), process.argv[2]) : null;
const fixture = fixturePath
  ? JSON.parse(await readFile(fixturePath, "utf8"))
  : (await import("./demo-fixture.mjs")).buildFixture(new Date());
const client = createClient();

const roleMap = {
  head_coach: "team_head_coach",
  assistant: "team_assistant_coach",
  parent: "parent",
  player_self: "player_self"
};

function slug(input) {
  return String(input)
    .toLowerCase()
    .replace(/[^a-z0-9]+/g, "_")
    .replace(/^_+|_+$/g, "");
}

function dataRows(rows) {
  return rows.filter((row) => !row._section_note);
}

function seasonIdFor(leagueId, seasonName) {
  return `s_${slug(leagueId)}_${slug(seasonName)}`;
}

function divisionIdFor(seasonId, ageGroup) {
  return `d_${slug(seasonId)}_${slug(ageGroup || "open")}`;
}

function athleteIdForPlayer(playerId) {
  return `ath_${playerId}`;
}

function personalOrgIdFor(userId) {
  return `org_${slug(userId.replace(/^u_/, ""))}`;
}

function leagueOrgIdFor(leagueId) {
  return `org_${slug(leagueId.replace(/^l_/, ""))}`;
}

function primaryCoachForTeam(teamId) {
  return dataRows(fixture.memberships).find(
    (membership) => membership.team_id === teamId && membership.role === "head_coach"
  )?.user_id;
}

async function query(text, params = []) {
  await client.query(text, params);
}

async function seed() {
  await client.connect();
  await client.query("begin");

  try {
    const users = dataRows(fixture.users);
    const leagues = dataRows(fixture.leagues);
    const teams = dataRows(fixture.teams);
    const memberships = dataRows(fixture.memberships);
    const leagueMemberships = dataRows(fixture.league_memberships ?? []);
    const playerRegistrations = dataRows(fixture.player_registrations ?? []);
    const players = dataRows(fixture.players);
    const practices = dataRows(fixture.practices);
    const games = dataRows(fixture.games);
    const eventAttendanceRsvps = dataRows(fixture.event_attendance_rsvps ?? []);
    const scorekeeperAssignments = dataRows(fixture.scorekeeper_assignments ?? []);
    const seasonOverrides = dataRows(fixture.seasons ?? []);
    const stats = dataRows(fixture.player_game_stats);

    await query(
      `insert into plans (id, name, status)
       values
         ('beta', 'Design Partner Beta', 'active'),
         ('solo_coach', 'Solo Coach', 'active'),
         ('club', 'Club', 'active'),
         ('admin', 'Administrative', 'active')
       on conflict (id) do update set
         name = excluded.name,
         status = excluded.status`
    );

    await query(
      `insert into feature_entitlements (
         plan_id,
         feature_key,
         enabled,
         limit_value
       )
       values
         ('beta', 'teams.active', true, 8),
         ('beta', 'players.active', true, 120),
         ('beta', 'coaching.recommendations', true, 500),
         ('beta', 'exports.roster', true, null),
         ('solo_coach', 'teams.active', true, 2),
         ('solo_coach', 'players.active', true, 30),
         ('solo_coach', 'coaching.recommendations', true, 100),
         ('solo_coach', 'exports.roster', true, null),
         ('club', 'teams.active', true, 8),
         ('club', 'players.active', true, 120),
         ('club', 'coaching.recommendations', true, 500),
         ('club', 'exports.roster', true, null),
         ('admin', 'teams.active', true, null),
         ('admin', 'players.active', true, null),
         ('admin', 'coaching.recommendations', true, null),
         ('admin', 'exports.roster', true, null)
       on conflict (plan_id, feature_key) where plan_id is not null
       do update set
         enabled = excluded.enabled,
         limit_value = excluded.limit_value`
    );

    for (const user of users) {
      await query(
        `insert into users (id, name, email, phone, created_at)
         values ($1, $2, $3, $4, $5)
         on conflict (id) do update set
           name = excluded.name,
           email = excluded.email,
           phone = excluded.phone,
           created_at = excluded.created_at`,
        [user.id, user.name, user.email, user.phone ?? null, user.created_at]
      );
    }

    // Permanent break-glass emergency super-admin: local-only (no external
    // identity) and protected from deletion. Break-glass binds to this account
    // via BREAK_GLASS_USER_EMAIL.
    await query(
      `insert into users (id, name, email, is_protected)
       values ('u_break_glass_emergency', 'AthleteVault Emergency', 'athletevault-emergency@athletevault.local', true)
       on conflict (id) do update set is_protected = true`
    );
    await query(
      `insert into platform_roles (user_id, role)
       values ('u_break_glass_emergency', 'platform_super_admin')
       on conflict (user_id, role) do nothing`
    );

    for (const membership of memberships.filter((item) => item.role === "head_coach")) {
      const user = users.find((candidate) => candidate.id === membership.user_id);
      if (!user) continue;

      await query(
        `insert into organizations (id, name, type)
         values ($1, $2, 'personal')
         on conflict (id) do update set name = excluded.name, type = excluded.type`,
        [personalOrgIdFor(user.id), user.personal_org_name ?? `${user.name} Coaching`]
      );

      await query(
        `insert into memberships (user_id, scope_type, scope_id, role)
         values ($1, 'organization', $2, 'org_owner')
         on conflict do nothing`,
        [user.id, personalOrgIdFor(user.id)]
      );
    }

    for (const league of leagues) {
      await query(
        `insert into organizations (id, name, type)
         values ($1, $2, 'league_operator')
         on conflict (id) do update set name = excluded.name, type = excluded.type`,
        [leagueOrgIdFor(league.id), `${league.name} Operator`]
      );

      await query(
        `insert into leagues (id, organization_id, name, slug, rules)
         values ($1, $2, $3, $4, $5::jsonb)
         on conflict (id) do update set
           organization_id = excluded.organization_id,
           name = excluded.name,
           slug = excluded.slug,
           rules = excluded.rules`,
        [
          league.id,
          leagueOrgIdFor(league.id),
          league.name,
          slugifyLeagueName(league.name),
          JSON.stringify(league.rules ?? {})
        ]
      );

      const seasonId = seasonIdFor(league.id, league.season);
      await query(
        `insert into seasons (id, organization_id, league_id, name)
         values ($1, $2, $3, $4)
         on conflict (id) do update set
           organization_id = excluded.organization_id,
           league_id = excluded.league_id,
           name = excluded.name`,
        [seasonId, leagueOrgIdFor(league.id), league.id, league.season]
      );
    }

    // Optional season attributes (status / registration window / embed key) so a
    // fixture can seed an enrolling season alongside an in-flight one.
    for (const season of seasonOverrides) {
      const seasonId = seasonIdFor(season.league_id, season.name);
      await query(
        `insert into seasons (id, organization_id, league_id, name, status, registration_open, registration_embed_key, starts_on, ends_on)
         values ($1, $2, $3, $4, $5, $6, $7, $8::date, $9::date)
         on conflict (id) do update set
           status = excluded.status,
           registration_open = excluded.registration_open,
           registration_embed_key = excluded.registration_embed_key,
           starts_on = excluded.starts_on,
           ends_on = excluded.ends_on`,
        [
          seasonId,
          leagueOrgIdFor(season.league_id),
          season.league_id,
          season.name,
          season.status ?? "open",
          season.registration_open ?? false,
          season.registration_embed_key ?? null,
          season.starts_on ?? null,
          season.ends_on ?? null
        ]
      );
    }

    await query(
      `insert into organizations (id, name, type)
       values ('org_system', 'AthleteVault System', 'system')
       on conflict (id) do update set name = excluded.name, type = excluded.type`
    );

    for (const team of teams) {
      const league = leagues.find((candidate) => candidate.id === team.league_id);
      if (!league) {
        throw new Error(`Team ${team.id} references missing league ${team.league_id}`);
      }

      const coachId = primaryCoachForTeam(team.id);
      const organizationId = coachId ? personalOrgIdFor(coachId) : "org_system";
      const seasonId = seasonIdFor(team.league_id, team.season);
      const divisionId = divisionIdFor(seasonId, team.age_group);

      await query(
        `insert into seasons (id, organization_id, league_id, name)
         values ($1, $2, $3, $4)
         on conflict (id) do update set
           organization_id = excluded.organization_id,
           league_id = excluded.league_id,
           name = excluded.name`,
        [seasonId, leagueOrgIdFor(team.league_id), team.league_id, team.season]
      );

      await query(
        `insert into divisions (id, organization_id, league_id, season_id, name)
         values ($1, $2, $3, $4, $5)
         on conflict (id) do update set
           organization_id = excluded.organization_id,
           league_id = excluded.league_id,
           season_id = excluded.season_id,
           name = excluded.name`,
        [divisionId, leagueOrgIdFor(team.league_id), team.league_id, seasonId, team.age_group]
      );

      await query(
        `insert into teams (
           id, organization_id, league_id, season_id, division_id, name,
           age_group, status, games_played, ai_enabled, notes
         )
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
         on conflict (id) do update set
           organization_id = excluded.organization_id,
           league_id = excluded.league_id,
           season_id = excluded.season_id,
           division_id = excluded.division_id,
           name = excluded.name,
           age_group = excluded.age_group,
           status = excluded.status,
           games_played = excluded.games_played,
           ai_enabled = excluded.ai_enabled,
           notes = excluded.notes`,
        [
          team.id,
          organizationId,
          team.league_id,
          seasonId,
          divisionId,
          team.name,
          team.age_group,
          team.status,
          team.games_played ?? 0,
          team.id !== "t_grizzlies_hsv",
          team.notes ?? null
        ]
      );
    }

    const seededOrgIds = [
      ...users.map((user) => personalOrgIdFor(user.id)),
      ...leagues.map((league) => leagueOrgIdFor(league.id)),
      "org_system"
    ];
      // Fixture-owned orgs only: the nightly demo reset must never touch a
      // real customer's subscription (this once flattened every org to beta).
    await query(
      `insert into account_subscriptions (
         organization_id,
         plan_id,
         subscription_status,
         updated_at
       )
       select organization.id, 'beta', 'beta', now()
       from organizations organization
       where organization.id = any($1::text[])
       on conflict (organization_id) do update set
         plan_id = excluded.plan_id,
         subscription_status = excluded.subscription_status,
         updated_at = excluded.updated_at`,
      [seededOrgIds]
    );

    for (const membership of memberships) {
      const scopeType = membership.scope_type ?? "team";
      const scopeId =
        membership.scope_id ??
        membership.team_id ??
        membership.player_id ??
        membership.game_id ??
        membership.league_id;

      if (!scopeId) {
        throw new Error(`Membership for ${membership.user_id} is missing a scope id`);
      }

      await query(
        `insert into memberships (user_id, scope_type, scope_id, role)
         values ($1, $2, $3, $4)
         on conflict do nothing`,
        [
          membership.user_id,
          scopeType,
          scopeId,
          roleMap[membership.role] ?? membership.role
        ]
      );
    }

    for (const membership of leagueMemberships) {
      await query(
        `insert into memberships (user_id, scope_type, scope_id, role)
         values ($1, 'league', $2, $3)
         on conflict do nothing`,
        [membership.user_id, membership.league_id, membership.role]
      );
    }

    for (const registration of playerRegistrations) {
      const league = leagues.find((candidate) => candidate.id === registration.league_id);

      if (!league) {
        throw new Error(
          `Registration ${registration.id} references missing league ${registration.league_id}`
        );
      }

      const seasonName = registration.season ?? league.season;
      const seasonId = seasonIdFor(registration.league_id, seasonName);
      const divisionId = registration.age_group
        ? divisionIdFor(seasonId, registration.age_group)
        : null;

      await query(
        `insert into seasons (id, organization_id, league_id, name)
         values ($1, $2, $3, $4)
         on conflict (id) do update set
           organization_id = excluded.organization_id,
           league_id = excluded.league_id,
           name = excluded.name`,
        [seasonId, leagueOrgIdFor(registration.league_id), registration.league_id, seasonName]
      );

      if (divisionId) {
        await query(
          `insert into divisions (id, organization_id, league_id, season_id, name)
           values ($1, $2, $3, $4, $5)
           on conflict (id) do update set
             organization_id = excluded.organization_id,
             league_id = excluded.league_id,
             season_id = excluded.season_id,
             name = excluded.name`,
          [
            divisionId,
            leagueOrgIdFor(registration.league_id),
            registration.league_id,
            seasonId,
            registration.age_group
          ]
        );
      }

      await query(
        `insert into player_registrations (
           id, league_id, season_id, division_id, player_name, birthdate, grade,
           guardian_name, guardian_email, guardian_phone, relationship_label,
           requested_teammate, preferred_coach, preferred_team, skill_level,
           balancing_notes, registration_status, payment_status, waiver_status,
           source, admin_notes, created_at
         )
         values (
           $1, $2, $3, $4, $5, $6, $7,
           $8, $9, $10, $11,
           $12, $13, $14, $15,
           $16, $17, $18, $19,
           $20, $21, $22
         )
         on conflict (id) do update set
           league_id = excluded.league_id,
           season_id = excluded.season_id,
           division_id = excluded.division_id,
           player_name = excluded.player_name,
           birthdate = excluded.birthdate,
           grade = excluded.grade,
           guardian_name = excluded.guardian_name,
           guardian_email = excluded.guardian_email,
           guardian_phone = excluded.guardian_phone,
           relationship_label = excluded.relationship_label,
           requested_teammate = excluded.requested_teammate,
           preferred_coach = excluded.preferred_coach,
           preferred_team = excluded.preferred_team,
           skill_level = excluded.skill_level,
           balancing_notes = excluded.balancing_notes,
           registration_status = excluded.registration_status,
           payment_status = excluded.payment_status,
           waiver_status = excluded.waiver_status,
           source = excluded.source,
           admin_notes = excluded.admin_notes,
           created_at = excluded.created_at,
           updated_at = now()`,
        [
          registration.id,
          registration.league_id,
          seasonId,
          divisionId,
          registration.player_name,
          registration.birthdate,
          registration.grade ?? null,
          registration.guardian_name,
          registration.guardian_email,
          registration.guardian_phone ?? null,
          registration.relationship_label ?? null,
          registration.requested_teammate ?? null,
          registration.preferred_coach ?? null,
          registration.preferred_team ?? null,
          registration.skill_level ?? "unknown",
          registration.balancing_notes ?? null,
          registration.registration_status ?? "pending",
          registration.payment_status ?? "not_applicable",
          registration.waiver_status ?? "not_applicable",
          registration.source ?? "seed",
          registration.admin_notes ?? null,
          registration.created_at ?? new Date().toISOString()
        ]
      );
    }

    for (const player of players) {
      const team = teams.find((candidate) => candidate.id === player.team_id);

      if (!team) {
        throw new Error(`Player ${player.id} references missing team ${player.team_id}`);
      }

      const athleteId = athleteIdForPlayer(player.id);
      const athleteOrganizationId = leagueOrgIdFor(team.league_id);

      await query(
        `insert into athletes (
           id, organization_id, league_id, legal_name, birthdate
         )
         values ($1, $2, $3, $4, $5)
         on conflict (id) do update set
           organization_id = excluded.organization_id,
           league_id = excluded.league_id,
           legal_name = excluded.legal_name,
           birthdate = excluded.birthdate,
           updated_at = now()`,
        [
          athleteId,
          athleteOrganizationId,
          team.league_id,
          player.name,
          player.birthdate
        ]
      );

      await query(
        `insert into players (
           id, team_id, athlete_id, guardian_user_id, name, jersey, position, height_in,
           birthdate, guardian_consent_at, age_exception, skill_tags, notes,
           roster_status, retired_at, retired_by_user_id, retirement_note
         )
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, 'active', null, null, null)
         on conflict (id) do update set
           team_id = excluded.team_id,
           athlete_id = excluded.athlete_id,
           guardian_user_id = excluded.guardian_user_id,
           name = excluded.name,
           jersey = excluded.jersey,
           position = excluded.position,
           height_in = excluded.height_in,
           birthdate = excluded.birthdate,
           guardian_consent_at = excluded.guardian_consent_at,
           age_exception = excluded.age_exception,
           skill_tags = excluded.skill_tags,
           notes = excluded.notes,
           roster_status = excluded.roster_status,
           retired_at = excluded.retired_at,
           retired_by_user_id = excluded.retired_by_user_id,
           retirement_note = excluded.retirement_note`,
        [
          player.id,
          player.team_id,
          athleteId,
          player.guardian_user_id ?? null,
          player.name,
          player.jersey ?? null,
          player.position ?? null,
          player.height_in ?? null,
          player.birthdate,
          player.guardian_user_id ? "2026-05-01T12:00:00Z" : null,
          player.age_exception ?? false,
          player.skill_tags ?? [],
          player.notes ?? null
        ]
      );

      if (player.guardian_user_id) {
        await query(
          `insert into athlete_guardians (
             athlete_id, guardian_user_id, is_primary
           )
           values ($1, $2, true)
           on conflict (athlete_id, guardian_user_id) do update set
             is_primary = excluded.is_primary`,
          [athleteId, player.guardian_user_id]
        );
      }
    }

    for (const practice of practices) {
      await query(
        `insert into practices (id, team_id, starts_at, duration_min, location, notes)
         values ($1, $2, $3, $4, $5, $6)
         on conflict (id) do update set
           team_id = excluded.team_id,
           starts_at = excluded.starts_at,
           duration_min = excluded.duration_min,
           location = excluded.location,
           notes = excluded.notes`,
        [
          practice.id,
          practice.team_id,
          practice.starts_at,
          practice.duration_min,
          practice.location ?? null,
          practice.notes ?? practice._conflict_marker ?? null
        ]
      );
    }

    for (const game of games) {
      await query(
        `insert into games (
           id, team_id, game_type, competition_stage, postseason_label,
           home_seed, away_seed,
           opponent, opponent_team_id, starts_at, location,
           our_score, opponent_score, outcome, stats_status, notes
         )
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11, $12, $13, $14, $15, $16)
         on conflict (id) do update set
           team_id = excluded.team_id,
           game_type = excluded.game_type,
           competition_stage = excluded.competition_stage,
           postseason_label = excluded.postseason_label,
           home_seed = excluded.home_seed,
           away_seed = excluded.away_seed,
           opponent = excluded.opponent,
           opponent_team_id = excluded.opponent_team_id,
           starts_at = excluded.starts_at,
           location = excluded.location,
           our_score = excluded.our_score,
           opponent_score = excluded.opponent_score,
           outcome = excluded.outcome,
           stats_status = excluded.stats_status,
           notes = excluded.notes`,
        [
          game.id,
          game.team_id,
          game.game_type ?? "official",
          game.competition_stage ?? "regular_season",
          game.postseason_label ?? null,
          game.home_seed ?? null,
          game.away_seed ?? null,
          game.opponent,
          game.opponent_team_id ?? null,
          game.starts_at,
          game.location ?? null,
          game.result?.us ?? null,
          game.result?.them ?? null,
          game.result?.outcome ?? null,
          game.result ? "submitted" : "draft",
          game.notes ?? null
        ]
      );
    }

    const seededRsvpEvents = new Map();
    for (const rsvp of eventAttendanceRsvps) {
      seededRsvpEvents.set(`${rsvp.event_type}:${rsvp.event_id}`, {
        eventType: rsvp.event_type,
        eventId: rsvp.event_id
      });
    }

    for (const event of seededRsvpEvents.values()) {
      await query(
        `delete from event_attendance_rsvps
         where event_type = $1
           and event_id = $2`,
        [event.eventType, event.eventId]
      );
    }

    for (const rsvp of eventAttendanceRsvps) {
      await query(
        `insert into event_attendance_rsvps (
           player_id, event_type, event_id, status, set_by_user_id, updated_at
         )
         values ($1, $2, $3, $4, $5, $6)
         on conflict (player_id, event_type, event_id) do update set
           status = excluded.status,
           set_by_user_id = excluded.set_by_user_id,
           updated_at = excluded.updated_at`,
        [
          rsvp.player_id,
          rsvp.event_type,
          rsvp.event_id,
          rsvp.status,
          rsvp.set_by_user_id ?? null,
          rsvp.updated_at ?? new Date().toISOString()
        ]
      );
    }

    for (const assignment of scorekeeperAssignments) {
      await query(
        `insert into memberships (user_id, scope_type, scope_id, role)
         values ($1, 'game', $2, 'game_scorekeeper')
         on conflict do nothing`,
        [assignment.user_id, assignment.game_id]
      );
    }

    for (const stat of stats) {
      await query(
        `insert into player_game_stats (
           game_id, player_id, minutes, points, rebounds, assists, steals,
           fouls, plus_minus, play_time_violation, notes
         )
         values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
         on conflict (game_id, player_id) do update set
           minutes = excluded.minutes,
           points = excluded.points,
           rebounds = excluded.rebounds,
           assists = excluded.assists,
           steals = excluded.steals,
           fouls = excluded.fouls,
           plus_minus = excluded.plus_minus,
           play_time_violation = excluded.play_time_violation,
           notes = excluded.notes`,
        [
          stat.game_id,
          stat.player_id,
          stat.min ?? 0,
          stat.pts ?? 0,
          stat.reb ?? 0,
          stat.ast ?? 0,
          stat.stl ?? 0,
          stat.fouls ?? 0,
          stat.plus_minus ?? null,
          stat._play_time_violation ?? false,
          stat.notes ?? null
        ]
      );
    }

    await query(
      `insert into announcements (id, author_user_id, scope_type, scope_id, title, body)
       values (
         'ann_storm10_schedule',
         'u_kyle',
         'team',
         't_su_storm_10u',
         'Schedule reminder',
         'Practice is Monday at 6:00 PM on Court A. Please update availability before noon.'
       )
       on conflict (id) do update set
         title = excluded.title,
         body = excluded.body`
    );

    await query(
      `insert into notification_preferences (user_id, scope_type, scope_id, email_enabled, sms_enabled, push_enabled)
       select m.user_id, m.scope_type, m.scope_id, true, false, false
       from memberships m
       where m.scope_type = 'team'
       on conflict do nothing`
    );

    await client.query("commit");

    console.log(
      `Seeded ${users.length} users, ${leagues.length} leagues, ${teams.length} teams, ${playerRegistrations.length} registrations, ${players.length} players, ${games.length} games, ${eventAttendanceRsvps.length} event RSVPs.`
    );
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    await client.end();
  }
}

await seed();
