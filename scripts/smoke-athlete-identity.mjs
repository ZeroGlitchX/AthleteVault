import { randomUUID } from "node:crypto";
import { createClient } from "./db.mjs";

const client = createClient();
const temporaryEnrollmentId = `p_identity_smoke_${randomUUID()}`;
const duplicateEnrollmentId = `p_identity_duplicate_${randomUUID()}`;
let connected = false;
let transactionStarted = false;

try {
  await client.connect();
  connected = true;
  await client.query("begin");
  transactionStarted = true;

  const sourceResult = await client.query(
    `
    select
      player.athlete_id,
      athlete.legal_name,
      athlete.birthdate::text,
      athlete.league_id
    from players player
    join athletes athlete on athlete.id = player.athlete_id
    where player.id = 'p_maya'
    `
  );
  const source = sourceResult.rows[0];

  if (!source) {
    throw new Error("Maya Chen athlete identity was not backfilled.");
  }

  const destinationResult = await client.query(
    `
    select id, league_id
    from teams
    where id = 't_arrows_6g'
    `
  );
  const destination = destinationResult.rows[0];

  if (!destination || destination.league_id !== source.league_id) {
    throw new Error("Athlete identity smoke-test destination is outside Maya's league.");
  }

  await client.query(
    `
    insert into players (
      id,
      team_id,
      athlete_id,
      name,
      birthdate,
      roster_status
    )
    values ($1, $2, $3, $4, $5::date, 'active')
    `,
    [
      temporaryEnrollmentId,
      destination.id,
      source.athlete_id,
      source.legal_name,
      source.birthdate
    ]
  );

  const enrollmentCount = await client.query(
    `
    select count(*)::integer as count
    from players
    where athlete_id = $1
    `,
    [source.athlete_id]
  );
  const copiedStats = await client.query(
    `
    select count(*)::integer as count
    from player_game_stats
    where player_id = $1
    `,
    [temporaryEnrollmentId]
  );

  if ((enrollmentCount.rows[0]?.count ?? 0) < 2) {
    throw new Error("A second seasonal enrollment did not retain the athlete identity.");
  }

  if ((copiedStats.rows[0]?.count ?? 0) !== 0) {
    throw new Error("Historical stats were incorrectly copied to the new enrollment.");
  }

  await client.query("savepoint duplicate_enrollment");
  let duplicateRejected = false;

  try {
    await client.query(
      `
      insert into players (
        id,
        team_id,
        athlete_id,
        name,
        birthdate,
        roster_status
      )
      values ($1, $2, $3, $4, $5::date, 'active')
      `,
      [
        duplicateEnrollmentId,
        destination.id,
        source.athlete_id,
        source.legal_name,
        source.birthdate
      ]
    );
  } catch (error) {
    if (error && typeof error === "object" && "code" in error && error.code === "23505") {
      duplicateRejected = true;
      await client.query("rollback to savepoint duplicate_enrollment");
    } else {
      throw error;
    }
  }

  if (!duplicateRejected) {
    throw new Error("Duplicate active enrollment on one team was not rejected.");
  }

  console.log(
    "Athlete identity smoke test passed: second enrollment retained identity, stats stayed isolated, and duplicate active enrollment was rejected."
  );
} finally {
  try {
    if (transactionStarted) {
      await client.query("rollback");
    }
  } finally {
    if (connected) {
      await client.end();
    }
  }
}
