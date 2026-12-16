"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import type { PoolClient } from "pg";
import { getCurrentUser } from "@/lib/current-user";
import { getPool, query } from "@/lib/db";
import { APP_TIME_ZONE } from "@/lib/datetime";
import { userCanManageLeague, userCanManageTeamSchedule } from "@/lib/dashboard";

type OpponentRow = {
  id: string;
  name: string;
};

const localDateTimePattern = /^\d{4}-\d{2}-\d{2}T\d{2}:\d{2}$/;

export type OfficialGameScheduleState = {
  status: "idle" | "success" | "error";
  message: string;
};

export async function createScheduledGame(formData: FormData) {
  const currentUser = await getCurrentUser("admin");
  const teamId = String(formData.get("teamId") ?? "");
  const leagueId = String(formData.get("leagueId") ?? "");
  const gameType = String(formData.get("gameType") ?? "official");
  const competitionStage = String(
    formData.get("competitionStage") ?? "regular_season"
  );
  const postseasonLabel =
    String(formData.get("postseasonLabel") ?? "").trim() || null;
  const homeSeed = optionalSeed(formData.get("homeSeed"));
  const awaySeed = optionalSeed(formData.get("awaySeed"));
  const opponentTeamId = String(formData.get("opponentTeamId") ?? "");
  const customOpponent = String(formData.get("customOpponent") ?? "").trim();
  const startsAt = String(formData.get("startsAt") ?? "");
  const location = String(formData.get("location") ?? "").trim() || null;
  const scorekeeperUserId = String(formData.get("scorekeeperUserId") ?? "");
  const notes = String(formData.get("notes") ?? "").trim() || null;

  if (!teamId || !localDateTimePattern.test(startsAt)) {
    throw new Error("Choose a team and valid game date/time.");
  }

  if (!["official", "scrimmage", "exhibition"].includes(gameType)) {
    throw new Error("Choose a valid game type.");
  }

  if (!["preseason", "regular_season", "postseason"].includes(competitionStage)) {
    throw new Error("Choose a valid season stage.");
  }

  if (
    competitionStage !== "postseason" &&
    (postseasonLabel || homeSeed !== null || awaySeed !== null)
  ) {
    throw new Error("Postseason round and seeds require a postseason game.");
  }

  if ((postseasonLabel?.length ?? 0) > 50) {
    throw new Error("Postseason round must be 50 characters or fewer.");
  }

  if (gameType === "official") {
    if (!leagueId || !(await userCanManageLeague(currentUser.id, leagueId))) {
      throw new Error("Only league admins can schedule official league games.");
    }

    const teamLeagueResult = await query<{ id: string }>(
      `
      select team.id
      from teams team
      join seasons season on season.id = team.season_id
      join divisions division on division.id = team.division_id
      where team.id = $1
        and team.league_id = $2
        and team.status <> 'archived'
        and season.status = 'open'
        and division.status = 'active'
      `,
      [teamId, leagueId]
    );

    if (!teamLeagueResult.rows[0]) {
      throw new Error("The home team is not an active registration in this league.");
    }
  } else {
    if (!(await userCanManageTeamSchedule(currentUser.id, teamId))) {
      throw new Error("You do not have permission to schedule games for this team.");
    }

    const activeTeamResult = await query<{ id: string }>(
      `
      select team.id
      from teams team
      left join seasons season on season.id = team.season_id
      left join divisions division on division.id = team.division_id
      where team.id = $1
        and team.status <> 'archived'
        and (season.id is null or season.status = 'open')
        and (division.id is null or division.status = 'active')
      `,
      [teamId]
    );

    if (!activeTeamResult.rows[0]) {
      throw new Error("Archived teams cannot receive new games.");
    }
  }

  const opponent = await resolveOpponent(teamId, opponentTeamId, customOpponent, gameType);

  if (!opponent.name) {
    throw new Error("Choose an opponent team or enter a custom opponent name for a non-official game.");
  }

  if (scorekeeperUserId) {
    const scorekeeperResult = await query<{ id: string }>(
      "select id from users where id = $1 and not is_minor",
      [scorekeeperUserId]
    );

    if (!scorekeeperResult.rows[0]) {
      throw new Error("Selected scorekeeper is not available.");
    }
  }

  const gameId = `g_${randomUUID()}`;

  await query(
    `
    insert into games (
      id,
      team_id,
      game_type,
      competition_stage,
      postseason_label,
      home_seed,
      away_seed,
      opponent,
      opponent_team_id,
      starts_at,
      location,
      stats_status,
      notes
    )
    values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10::timestamp at time zone '${APP_TIME_ZONE}', $11, 'draft', $12)
    `,
    [
      gameId,
      teamId,
      gameType,
      competitionStage,
      postseasonLabel,
      homeSeed,
      awaySeed,
      opponent.name,
      opponent.id,
      startsAt,
      location,
      notes
    ]
  );

  if (scorekeeperUserId) {
    await query(
      `
      insert into memberships (user_id, scope_type, scope_id, role)
      values ($1, 'game', $2, 'game_scorekeeper')
      on conflict do nothing
      `,
      [scorekeeperUserId, gameId]
    );
  }

  revalidatePath(`/teams/${teamId}`);
  revalidatePath(`/teams/${teamId}/schedule`);
  if (leagueId) {
    revalidatePath(`/leagues/${leagueId}/admin`);
  }
  redirect(`/teams/${teamId}/games/${gameId}`);
}

export async function updateOfficialGameSchedule(
  _previousState: OfficialGameScheduleState,
  formData: FormData
): Promise<OfficialGameScheduleState> {
  const currentUser = await getCurrentUser("spectator");

  try {
    const leagueId = String(formData.get("leagueId") ?? "");
    const gameId = String(formData.get("gameId") ?? "");
    const opponentTeamId = String(formData.get("opponentTeamId") ?? "");
    const competitionStage = String(
      formData.get("competitionStage") ?? "regular_season"
    );
    const postseasonLabel =
      String(formData.get("postseasonLabel") ?? "").trim() || null;
    const homeSeed = optionalSeed(formData.get("homeSeed"));
    const awaySeed = optionalSeed(formData.get("awaySeed"));
    const startsAt = String(formData.get("startsAt") ?? "");
    const location = String(formData.get("location") ?? "").trim() || null;
    const notes = String(formData.get("notes") ?? "").trim() || null;

    if (!leagueId || !gameId || !opponentTeamId) {
      throw new Error("League, game, and opponent are required.");
    }

    if (!localDateTimePattern.test(startsAt)) {
      throw new Error("Choose a valid game date and time.");
    }

    if (!(await userCanManageLeague(currentUser.id, leagueId))) {
      throw new Error("You do not have permission to edit this league schedule.");
    }

    validateCompetitionContext({
      awaySeed,
      competitionStage,
      homeSeed,
      postseasonLabel
    });

    if ((notes?.length ?? 0) > 1000) {
      throw new Error("Game notes must be 1,000 characters or fewer.");
    }

    const client = await getPool().connect();
    let teamId = "";

    try {
      await client.query("begin");
      const gameResult = await client.query<{
        id: string;
        team_id: string;
        opponent: string;
        opponent_team_id: string | null;
        competition_stage: string;
        postseason_label: string | null;
        home_seed: number | null;
        away_seed: number | null;
        starts_at: string;
        location: string | null;
        notes: string | null;
        can_edit: boolean;
      }>(
        `
        select
          game.id,
          game.team_id,
          game.opponent,
          game.opponent_team_id,
          game.competition_stage,
          game.postseason_label,
          game.home_seed,
          game.away_seed,
          game.starts_at::text,
          game.location,
          game.notes,
          (
            game.stats_status = 'draft'
            and game.our_score is null
            and game.opponent_score is null
            and game.outcome is null
            and not exists (
              select 1 from stat_events event where event.game_id = game.id
            )
            and not exists (
              select 1 from player_game_stats stat where stat.game_id = game.id
            )
            and not exists (
              select 1 from stat_correction_requests correction
              where correction.game_id = game.id
            )
            and not exists (
              select 1 from official_result_audit_events result_audit
              where result_audit.game_id = game.id
            )
          ) as can_edit
        from games game
        join teams team on team.id = game.team_id
        where game.id = $1
          and game.game_type = 'official'
          and team.league_id = $2
        for update
        `,
        [gameId, leagueId]
      );
      const game = gameResult.rows[0];

      if (!game) {
        throw new Error("Official game is not available in this league.");
      }

      if (!game.can_edit) {
        throw new Error(
          "Only untouched draft official games can be rescheduled or edited."
        );
      }

      teamId = game.team_id;
      const opponent = await resolveOfficialOpponent(
        client,
        game.team_id,
        opponentTeamId
      );
      const previousValues = {
        opponentTeamId: game.opponent_team_id,
        opponent: game.opponent,
        competitionStage: game.competition_stage,
        postseasonLabel: game.postseason_label,
        homeSeed: game.home_seed,
        awaySeed: game.away_seed,
        startsAt: game.starts_at,
        location: game.location,
        notes: game.notes
      };
      const newValues = {
        opponentTeamId: opponent.id,
        opponent: opponent.name,
        competitionStage,
        postseasonLabel,
        homeSeed,
        awaySeed,
        startsAt,
        location,
        notes
      };

      await client.query(
        `
        update games
        set opponent = $3,
            opponent_team_id = $4,
            competition_stage = $5,
            postseason_label = $6,
            home_seed = $7,
            away_seed = $8,
            starts_at = $9::timestamp at time zone '${APP_TIME_ZONE}',
            location = $10,
            notes = $11
        where id = $1
          and team_id = $2
        `,
        [
          gameId,
          game.team_id,
          opponent.name,
          opponent.id,
          competitionStage,
          postseasonLabel,
          homeSeed,
          awaySeed,
          startsAt,
          location,
          notes
        ]
      );
      await client.query(
        `
        insert into league_game_schedule_audit_events (
          league_id,
          game_id,
          changed_by_user_id,
          previous_values,
          new_values
        )
        values ($1, $2, $3, $4::jsonb, $5::jsonb)
        `,
        [
          leagueId,
          gameId,
          currentUser.id,
          JSON.stringify(previousValues),
          JSON.stringify(newValues)
        ]
      );
      await client.query("commit");
    } catch (error) {
      await client.query("rollback");
      throw error;
    } finally {
      client.release();
    }

    revalidatePath(`/leagues/${leagueId}/admin`);
    revalidatePath(`/leagues/${leagueId}/admin/schedule`);
    revalidatePath(`/leagues/${leagueId}/admin/standings`);
    revalidatePath(`/leagues/${leagueId}/standings`);
    revalidatePath(`/leagues/${leagueId}/schedule`);
    revalidatePath(`/teams/${teamId}`);
    revalidatePath(`/teams/${teamId}/schedule`);
    revalidatePath(`/teams/${teamId}/games/${gameId}`);

    return { status: "success", message: "Official game schedule updated." };
  } catch (error) {
    return {
      status: "error",
      message:
        error instanceof Error
          ? error.message
          : "Official game schedule could not be updated."
    };
  }
}

function optionalSeed(value: FormDataEntryValue | null) {
  const raw = String(value ?? "").trim();

  if (!raw) {
    return null;
  }

  const seed = Number(raw);

  if (!Number.isInteger(seed) || seed < 1 || seed > 99) {
    throw new Error("Postseason seeds must be whole numbers between 1 and 99.");
  }

  return seed;
}

function validateCompetitionContext({
  awaySeed,
  competitionStage,
  homeSeed,
  postseasonLabel
}: {
  awaySeed: number | null;
  competitionStage: string;
  homeSeed: number | null;
  postseasonLabel: string | null;
}) {
  if (!["preseason", "regular_season", "postseason"].includes(competitionStage)) {
    throw new Error("Choose a valid season stage.");
  }

  if (
    competitionStage !== "postseason" &&
    (postseasonLabel || homeSeed !== null || awaySeed !== null)
  ) {
    throw new Error("Postseason round and seeds require a postseason game.");
  }

  if ((postseasonLabel?.length ?? 0) > 50) {
    throw new Error("Postseason round must be 50 characters or fewer.");
  }
}

async function resolveOfficialOpponent(
  client: PoolClient,
  teamId: string,
  opponentTeamId: string
) {
  if (opponentTeamId === teamId) {
    throw new Error("A team cannot be scheduled against itself.");
  }

  const opponentResult = await client.query<OpponentRow>(
    `
    select opponent.id, opponent.name
    from teams active
    join seasons active_season on active_season.id = active.season_id
    join divisions active_division on active_division.id = active.division_id
    join teams opponent
      on opponent.id = $2
     and opponent.id <> active.id
     and opponent.status <> 'archived'
     and opponent.league_id = active.league_id
     and opponent.season_id = active.season_id
    join seasons opponent_season on opponent_season.id = opponent.season_id
    join divisions opponent_division on opponent_division.id = opponent.division_id
    where active.id = $1
      and active.status <> 'archived'
      and active_season.status = 'open'
      and active_division.status = 'active'
      and opponent_season.status = 'open'
      and opponent_division.status = 'active'
    `,
    [teamId, opponentTeamId]
  );
  const opponent = opponentResult.rows[0];

  if (!opponent) {
    throw new Error("Choose an active opponent from the same managed season.");
  }

  return opponent;
}

export async function createScheduledPractice(formData: FormData) {
  const currentUser = await getCurrentUser("admin");
  const teamId = String(formData.get("teamId") ?? "");
  const leagueId = String(formData.get("leagueId") ?? "");
  const startsAt = String(formData.get("startsAt") ?? "");
  const durationValue = String(formData.get("durationMin") ?? "").trim();
  const location = String(formData.get("location") ?? "").trim() || null;
  const notes = String(formData.get("notes") ?? "").trim() || null;

  if (!teamId || !localDateTimePattern.test(startsAt)) {
    throw new Error("Choose a team and valid practice date/time.");
  }

  if (!(await userCanManageTeamSchedule(currentUser.id, teamId))) {
    throw new Error("You do not have permission to schedule practices for this team.");
  }

  const activeTeamResult = await query<{ id: string }>(
    `
    select team.id
    from teams team
    left join seasons season on season.id = team.season_id
    left join divisions division on division.id = team.division_id
    where team.id = $1
      and team.status <> 'archived'
      and (season.id is null or season.status = 'open')
      and (division.id is null or division.status = 'active')
    `,
    [teamId]
  );

  if (!activeTeamResult.rows[0]) {
    throw new Error("Archived teams cannot receive new practices.");
  }

  const durationMin = Number(durationValue);

  if (!Number.isInteger(durationMin) || durationMin < 15 || durationMin > 240) {
    throw new Error("Practice duration must be a whole number between 15 and 240 minutes.");
  }

  await query(
    `
    insert into practices (id, team_id, starts_at, duration_min, location, notes)
    values ($1, $2, $3::timestamp at time zone '${APP_TIME_ZONE}', $4, $5, $6)
    `,
    [`pr_${randomUUID()}`, teamId, startsAt, durationMin, location, notes]
  );

  revalidatePath(`/teams/${teamId}`);
  revalidatePath(`/teams/${teamId}/schedule`);
  if (leagueId) {
    revalidatePath(`/leagues/${leagueId}/admin`);
  }
  redirect(`/teams/${teamId}/schedule`);
}

export async function deleteScheduledGame(formData: FormData) {
  const currentUser = await getCurrentUser("admin");
  const teamId = String(formData.get("teamId") ?? "");
  const gameId = String(formData.get("gameId") ?? "");

  if (!teamId || !gameId) {
    throw new Error("Choose a scheduled game to remove.");
  }

  if (!(await userCanManageTeamSchedule(currentUser.id, teamId))) {
    throw new Error("You do not have permission to remove games for this team.");
  }

  const deleteResult = await query<{ id: string }>(
    `
    delete from games g
    where g.id = $1
      and g.team_id = $2
      and g.stats_status = 'draft'
      and g.our_score is null
      and g.opponent_score is null
      and g.outcome is null
      and not exists (
        select 1 from stat_events se
        where se.game_id = g.id
          and se.team_id = g.team_id
      )
      and not exists (
        select 1 from player_game_stats pgs
        where pgs.game_id = g.id
      )
      and not exists (
        select 1 from stat_correction_requests scr
        where scr.game_id = g.id
          and scr.team_id = g.team_id
      )
    returning g.id
    `,
    [gameId, teamId]
  );

  if (!deleteResult.rows[0]) {
    throw new Error(
      "Only draft games with no official stat activity or correction history can be removed."
    );
  }

  await query(
    `
    delete from memberships
    where scope_type = 'game'
      and scope_id = $1
      and role = 'game_scorekeeper'
    `,
    [gameId]
  );

  revalidatePath(`/teams/${teamId}`);
  revalidatePath(`/teams/${teamId}/admin`);
  revalidatePath(`/teams/${teamId}/schedule`);
  redirect(`/teams/${teamId}/admin`);
}

export async function deleteScheduledPractice(formData: FormData) {
  const currentUser = await getCurrentUser("admin");
  const teamId = String(formData.get("teamId") ?? "");
  const practiceId = String(formData.get("practiceId") ?? "");

  if (!teamId || !practiceId) {
    throw new Error("Choose a scheduled practice to remove.");
  }

  if (!(await userCanManageTeamSchedule(currentUser.id, teamId))) {
    throw new Error("You do not have permission to remove practices for this team.");
  }

  const deleteResult = await query<{ id: string }>(
    `
    delete from practices p
    where p.id = $1
      and p.team_id = $2
      and p.starts_at >= now()
      and not exists (
        select 1 from practice_attendance pa
        where pa.practice_id = p.id
      )
    returning p.id
    `,
    [practiceId, teamId]
  );

  if (!deleteResult.rows[0]) {
    throw new Error("Only upcoming practices without attendance history can be removed.");
  }

  revalidatePath(`/teams/${teamId}`);
  revalidatePath(`/teams/${teamId}/admin`);
  revalidatePath(`/teams/${teamId}/schedule`);
  redirect(`/teams/${teamId}/admin`);
}

export async function updateGameScorekeeper(formData: FormData) {
  const currentUser = await getCurrentUser("admin");
  const teamId = String(formData.get("teamId") ?? "");
  const gameId = String(formData.get("gameId") ?? "");
  const scorekeeperUserId = String(formData.get("scorekeeperUserId") ?? "");

  if (!teamId || !gameId) {
    throw new Error("Choose a game before updating the scorekeeper.");
  }

  if (!(await userCanManageTeamSchedule(currentUser.id, teamId))) {
    throw new Error("You do not have permission to update scorekeeper coverage for this team.");
  }

  const gameResult = await query<{ id: string; stats_status: string }>(
    "select id, stats_status from games where id = $1 and team_id = $2",
    [gameId, teamId]
  );
  const game = gameResult.rows[0];

  if (!game) {
    throw new Error("Game is not available for this team.");
  }

  if (game.stats_status === "locked") {
    throw new Error("Locked games no longer allow scorekeeper coverage changes.");
  }

  if (scorekeeperUserId) {
    const scorekeeperResult = await query<{ id: string }>(
      "select id from users where id = $1 and not is_minor",
      [scorekeeperUserId]
    );

    if (!scorekeeperResult.rows[0]) {
      throw new Error("Selected scorekeeper is not available.");
    }
  }

  await query(
    `
    delete from memberships
    where scope_type = 'game'
      and scope_id = $1
      and role = 'game_scorekeeper'
    `,
    [gameId]
  );

  if (scorekeeperUserId) {
    await query(
      `
      insert into memberships (user_id, scope_type, scope_id, role)
      values ($1, 'game', $2, 'game_scorekeeper')
      on conflict do nothing
      `,
      [scorekeeperUserId, gameId]
    );
  }

  revalidatePath(`/teams/${teamId}/admin`);
  revalidatePath(`/teams/${teamId}/games/${gameId}/scorekeeper`);
  redirect(`/teams/${teamId}/admin`);
}

export async function updateNonOfficialGameScore(formData: FormData) {
  const currentUser = await getCurrentUser("admin");
  const teamId = String(formData.get("teamId") ?? "");
  const gameId = String(formData.get("gameId") ?? "");
  const teamDelta = Number(formData.get("teamDelta") ?? 0);
  const opponentDelta = Number(formData.get("opponentDelta") ?? 0);
  const returnTo = String(formData.get("returnTo") ?? "");

  if (!teamId || !gameId || ![-1, 0, 1].includes(teamDelta) || ![-1, 0, 1].includes(opponentDelta)) {
    throw new Error("Score update is not valid.");
  }

  if (teamDelta === 0 && opponentDelta === 0) {
    throw new Error("Choose a score adjustment.");
  }

  if (!(await userCanManageTeamSchedule(currentUser.id, teamId))) {
    throw new Error("You do not have permission to update this game score.");
  }

  const result = await query<{ id: string }>(
    `
    with next_scores as (
      select
        id,
        team_id,
        our_score as previous_our_score,
        opponent_score as previous_opponent_score,
        greatest(coalesce(our_score, 0) + $3::integer, 0) as new_our_score,
        greatest(coalesce(opponent_score, 0) + $4::integer, 0) as new_opponent_score
      from games
      where id = $1
        and team_id = $2
        and game_type in ('scrimmage', 'exhibition')
        and stats_status <> 'locked'
        and starts_at >= now() - interval '1 day'
    ),
    updated_game as (
    update games
    set
      our_score = next_scores.new_our_score,
      opponent_score = next_scores.new_opponent_score,
      outcome = case
        when next_scores.new_our_score > next_scores.new_opponent_score then 'W'
        when next_scores.new_our_score < next_scores.new_opponent_score then 'L'
        else 'T'
      end
    from next_scores
    where games.id = next_scores.id
    returning
      games.id,
      games.team_id,
      next_scores.previous_our_score,
      next_scores.previous_opponent_score,
      next_scores.new_our_score,
      next_scores.new_opponent_score
    )
    insert into non_official_score_audit_events (
      game_id,
      team_id,
      changed_by_user_id,
      previous_our_score,
      previous_opponent_score,
      new_our_score,
      new_opponent_score,
      team_delta,
      opponent_delta
    )
    select
      id,
      team_id,
      $5,
      previous_our_score,
      previous_opponent_score,
      new_our_score,
      new_opponent_score,
      $3::integer,
      $4::integer
    from updated_game
    returning id
    `,
    [gameId, teamId, teamDelta, opponentDelta, currentUser.id]
  );

  if (!result.rows[0]) {
    throw new Error("This score counter is only available for unlocked non-official games until one day after game time.");
  }

  revalidatePath(`/teams/${teamId}/admin`);
  revalidatePath(`/teams/${teamId}/games/${gameId}`);
  redirect(returnTo === "game" ? `/teams/${teamId}/games/${gameId}` : `/teams/${teamId}/admin`);
}

async function resolveOpponent(
  teamId: string,
  opponentTeamId: string,
  customOpponent: string,
  gameType: string
) {
  if (gameType === "official" && !opponentTeamId) {
    throw new Error("Official games require a registered opponent team.");
  }

  if (!opponentTeamId) {
    return {
      id: null,
      name: customOpponent
    };
  }

  if (opponentTeamId === teamId) {
    throw new Error("A team cannot be scheduled against itself.");
  }

  const opponentResult = await query<OpponentRow>(
    `
    select opponent.id, opponent.name
    from teams active
    left join seasons active_season on active_season.id = active.season_id
    left join divisions active_division on active_division.id = active.division_id
    join teams opponent
      on opponent.id = $2
     and opponent.id <> active.id
     and opponent.status <> 'archived'
     and (
       opponent.league_id = active.league_id
       or opponent.division_id = active.division_id
     )
    left join seasons opponent_season on opponent_season.id = opponent.season_id
    left join divisions opponent_division on opponent_division.id = opponent.division_id
    where active.id = $1
      and active.status <> 'archived'
      and (active_season.id is null or active_season.status = 'open')
      and (active_division.id is null or active_division.status = 'active')
      and (opponent_season.id is null or opponent_season.status = 'open')
      and (opponent_division.id is null or opponent_division.status = 'active')
      and (
        $3 <> 'official'
        or opponent.season_id = active.season_id
      )
    `,
    [teamId, opponentTeamId, gameType]
  );

  const opponent = opponentResult.rows[0];

  if (!opponent) {
    throw new Error("Selected opponent is not available for this team's league context.");
  }

  return opponent;
}
