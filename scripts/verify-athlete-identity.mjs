import { createClient } from "./db.mjs";

const client = createClient();

try {
  await client.connect();

  const [
    playerCounts,
    scopeViolations,
    guardianCounts,
    missingGuardians,
    duplicateActiveEnrollments,
    recordCounts
  ] = await Promise.all([
    client.query(`
      select
        count(*)::integer as players,
        count(athlete_id)::integer as linked_players,
        count(distinct athlete_id)::integer as athletes_referenced
      from players
    `),
    client.query(`
      select count(*)::integer as violations
      from players player
      left join athletes athlete on athlete.id = player.athlete_id
      join teams team on team.id = player.team_id
      left join leagues league on league.id = team.league_id
      where player.athlete_id is null
        or athlete.id is null
        or athlete.organization_id <> coalesce(league.organization_id, team.organization_id)
        or athlete.league_id is distinct from team.league_id
    `),
    client.query(`
      select
        count(*) filter (where guardian_user_id is not null)::integer
          as linked_player_guardians,
        (select count(*)::integer from athlete_guardians)
          as athlete_guardians
      from players
    `),
    client.query(`
      select count(*)::integer as missing
      from players player
      where player.guardian_user_id is not null
        and not exists (
          select 1
          from athlete_guardians guardian
          where guardian.athlete_id = player.athlete_id
            and guardian.guardian_user_id = player.guardian_user_id
        )
    `),
    client.query(`
      select count(*)::integer as duplicates
      from (
        select team_id, athlete_id
        from players
        where roster_status = 'active'
          and athlete_id is not null
        group by team_id, athlete_id
        having count(*) > 1
      ) duplicate
    `),
    client.query(`
      select
        (select count(*)::integer from practice_attendance) as attendance,
        (select count(*)::integer from game_player_availability) as availability,
        (select count(*)::integer from stat_events) as stat_events,
        (select count(*)::integer from player_game_stats) as player_game_stats
    `)
  ]);

  const players = playerCounts.rows[0];
  const scopeViolationCount = scopeViolations.rows[0]?.violations ?? 0;
  const guardians = guardianCounts.rows[0];
  const missingGuardianCount = missingGuardians.rows[0]?.missing ?? 0;
  const duplicateCount = duplicateActiveEnrollments.rows[0]?.duplicates ?? 0;

  if (players.players !== players.linked_players) {
    throw new Error(
      `Athlete linkage incomplete: ${players.linked_players}/${players.players} enrollments linked.`
    );
  }

  if (scopeViolationCount > 0) {
    throw new Error(`Athlete scope validation failed for ${scopeViolationCount} enrollments.`);
  }

  if (missingGuardianCount > 0) {
    throw new Error(
      `Guardian backfill incomplete for ${missingGuardianCount} enrollments.`
    );
  }

  if (duplicateCount > 0) {
    throw new Error(`Found ${duplicateCount} duplicate active team enrollments.`);
  }

  console.table({
    enrollments: players.players,
    linkedEnrollments: players.linked_players,
    athleteIdentities: players.athletes_referenced,
    enrollmentGuardianLinks: guardians.linked_player_guardians,
    athleteGuardianLinks: guardians.athlete_guardians,
    attendanceRecords: recordCounts.rows[0]?.attendance ?? 0,
    availabilityRecords: recordCounts.rows[0]?.availability ?? 0,
    statEvents: recordCounts.rows[0]?.stat_events ?? 0,
    playerGameStats: recordCounts.rows[0]?.player_game_stats ?? 0
  });
  console.log("Athlete identity backfill verification passed.");
} finally {
  await client.end();
}
