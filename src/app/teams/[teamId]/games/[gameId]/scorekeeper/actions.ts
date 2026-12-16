"use server";

import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getPool, query } from "@/lib/db";
import { getCurrentUser } from "@/lib/current-user";

type AccessRow = {
  id: string;
};

type GameStatusRow = {
  stats_status: string;
  official_stat_source: string | null;
};

type PendingCorrectionRow = {
  pending_count: string;
};

type LatestCourtEventRow = {
  event_type: string;
};

type SessionPeriodRow = {
  current_period: number;
};

type RulePeriodRow = {
  period_count: number | null;
};

const playerEventTypes = new Set([
  "point_1",
  "point_2",
  "point_2_missed",
  "point_3",
  "point_3_missed",
  "free_throw_made",
  "free_throw_missed",
  "rebound",
  "assist",
  "steal",
  "turnover",
  "foul"
]);

async function assertScorekeeperAccess(teamId: string, gameId: string, userId: string) {
  const result = await query<AccessRow>(
    `
    select g.id
    from games g
    where g.team_id = $1
      and g.id = $2
      and exists (
        select 1
        from memberships m
        where m.user_id = $3
          and m.scope_type = 'game'
          and m.scope_id = g.id
          and m.role = 'game_scorekeeper'
        union all
        select 1
        from game_stat_sessions gss
        where gss.game_id = g.id
          and gss.team_id = g.team_id
          and gss.scorekeeper_user_id = $3
      )
    `,
    [teamId, gameId, userId]
  );

  if (!result.rows[0]) {
    throw new Error("Game is not available to this scorekeeper.");
  }
}

async function assertGameStatus(
  teamId: string,
  gameId: string,
  allowedStatuses: string[],
  message: string
) {
  const result = await query<GameStatusRow>(
    "select stats_status, official_stat_source from games where id = $1 and team_id = $2",
    [gameId, teamId]
  );
  const status = result.rows[0]?.stats_status;

  if (!status || !allowedStatuses.includes(status)) {
    throw new Error(message);
  }
}

async function claimLiveCapturePath(teamId: string, gameId: string) {
  const result = await query<{ id: string }>(
    `
    update games
    set official_stat_source = 'live_scorekeeper'
    where id = $1
      and team_id = $2
      and (official_stat_source is null or official_stat_source = 'live_scorekeeper')
    returning id
    `,
    [gameId, teamId]
  );

  if (!result.rows[0]) {
    throw new Error("This game uses the paper scoresheet import workflow, not live scorekeeper capture.");
  }
}

async function assertLiveCaptureStarted(teamId: string, gameId: string) {
  const result = await query<{ id: string }>(
    `
    select id
    from games
    where id = $1
      and team_id = $2
      and official_stat_source = 'live_scorekeeper'
      and stats_status in ('draft', 'capturing')
    `,
    [gameId, teamId]
  );

  if (!result.rows[0]) {
    throw new Error("Record a stat-pad event before using detailed capture controls.");
  }
}

async function assertNoPendingCorrections(teamId: string, gameId: string) {
  const pendingResult = await query<PendingCorrectionRow>(
    `
    select count(*)::text as pending_count
    from stat_correction_requests
    where game_id = $1
      and team_id = $2
      and status = 'pending'
    `,
    [gameId, teamId]
  );

  if (Number(pendingResult.rows[0]?.pending_count ?? 0) > 0) {
    throw new Error("Resolve pending correction requests before continuing.");
  }
}

async function assertValidStatEvent(teamId: string, playerId: string | null, eventType: string) {
  if (!playerEventTypes.has(eventType) || !playerId) {
    throw new Error("Stat event is not valid for this game.");
  }

  const result = await query<AccessRow>(
    "select id from players where id = $1 and team_id = $2 and roster_status = 'active'",
    [playerId, teamId]
  );

  if (!result.rows[0]) {
    throw new Error("Player is not available for this team.");
  }
}

async function assertPlayerBelongsToTeam(teamId: string, playerId: string | null) {
  if (!playerId) {
    throw new Error("Player is not available for this team.");
  }

  const result = await query<AccessRow>(
    "select id from players where id = $1 and team_id = $2 and roster_status = 'active'",
    [playerId, teamId]
  );

  if (!result.rows[0]) {
    throw new Error("Player is not available for this team.");
  }
}

async function assertStatTeamBelongsToGame(
  homeTeamId: string,
  gameId: string,
  statTeamId: string
) {
  const result = await query<{ id: string }>(
    `
    select game.id
    from games game
    where game.id = $1
      and game.team_id = $2
      and $3 in (game.team_id, game.opponent_team_id)
    `,
    [gameId, homeTeamId, statTeamId]
  );

  if (!result.rows[0]) {
    throw new Error("That roster is not part of this game.");
  }
}

function capturePath(
  teamId: string,
  gameId: string,
  side: "away" | "home" = "home",
  selectedPlayerId?: string | null
) {
  const params = new URLSearchParams({ mode: "full", side });

  if (selectedPlayerId) {
    params.set("player", selectedPlayerId);
  }

  return `/teams/${teamId}/games/${gameId}/scorekeeper?${params}`;
}

function simpleScoreboardPath(teamId: string, gameId: string) {
  return `/teams/${teamId}/games/${gameId}/scorekeeper?mode=simple`;
}

async function getPeriodCount(teamId: string) {
  const result = await query<RulePeriodRow>(
    `
    select coalesce(
      nullif(l.rules->>'quarters', '')::integer,
      nullif(l.rules->>'halves', '')::integer,
      4
    ) as period_count
    from teams t
    left join leagues l on l.id = t.league_id
    where t.id = $1
    `,
    [teamId]
  );

  return Math.max(1, result.rows[0]?.period_count ?? 4);
}

async function ensureStatSession(teamId: string, gameId: string, userId: string) {
  const result = await query<SessionPeriodRow>(
    `
    insert into game_stat_sessions (game_id, team_id, scorekeeper_user_id)
    values ($1, $2, $3)
    on conflict (game_id, team_id) do update set
      status = case
        when game_stat_sessions.status in ('submitted', 'verified', 'locked') then game_stat_sessions.status
        else 'open'
      end,
      scorekeeper_user_id = coalesce(game_stat_sessions.scorekeeper_user_id, excluded.scorekeeper_user_id)
    returning current_period
    `,
    [gameId, teamId, userId]
  );

  return result.rows[0]?.current_period ?? 1;
}

export async function addStatEvent(formData: FormData) {
  const currentUser = await getCurrentUser("scorekeeper");
  const teamId = String(formData.get("teamId") ?? "");
  const statTeamId = String(formData.get("statTeamId") ?? teamId);
  const gameId = String(formData.get("gameId") ?? "");
  const playerId = String(formData.get("playerId") ?? "") || null;
  const eventType = String(formData.get("eventType") ?? "");
  const side = String(formData.get("side") ?? "") === "away" ? "away" : "home";

  await assertScorekeeperAccess(teamId, gameId, currentUser.id);
  await assertGameStatus(teamId, gameId, ["draft", "capturing"], "Verified or submitted games cannot be edited from scorekeeper mode.");
  await assertStatTeamBelongsToGame(teamId, gameId, statTeamId);
  await assertValidStatEvent(statTeamId, playerId, eventType);
  await claimLiveCapturePath(teamId, gameId);

  const currentPeriod = await ensureStatSession(teamId, gameId, currentUser.id);

  await query(
    `
    insert into stat_events (
      game_id, team_id, player_id, created_by_user_id, event_type, value, period_number
    )
    values ($1, $2, $3, $4, $5, 1, $6)
    `,
    [gameId, statTeamId, playerId, currentUser.id, eventType, currentPeriod]
  );

  await query(
    "update games set stats_status = 'capturing', official_stat_source = 'live_scorekeeper' where id = $1 and team_id = $2",
    [gameId, teamId]
  );

  revalidatePath(capturePath(teamId, gameId));
  revalidatePath(`/teams/${teamId}/games/${gameId}/live`);
  redirect(capturePath(teamId, gameId, side, playerId));
}

export async function togglePlayerCourtTime(formData: FormData) {
  const currentUser = await getCurrentUser("scorekeeper");
  const teamId = String(formData.get("teamId") ?? "");
  const statTeamId = String(formData.get("statTeamId") ?? teamId);
  const gameId = String(formData.get("gameId") ?? "");
  const playerId = String(formData.get("playerId") ?? "") || null;
  const side = String(formData.get("side") ?? "") === "away" ? "away" : "home";

  await assertScorekeeperAccess(teamId, gameId, currentUser.id);
  await assertGameStatus(teamId, gameId, ["draft", "capturing"], "Verified or submitted games cannot be edited from scorekeeper mode.");
  await assertStatTeamBelongsToGame(teamId, gameId, statTeamId);
  await assertPlayerBelongsToTeam(statTeamId, playerId);
  await assertLiveCaptureStarted(teamId, gameId);
  const currentPeriod = await ensureStatSession(teamId, gameId, currentUser.id);

  const latestCourtEvent = await query<LatestCourtEventRow>(
    `
    select event_type
    from stat_events
    where game_id = $1
      and team_id = $2
      and player_id = $3
      and event_type in ('player_in', 'player_out')
      and undone_at is null
    order by occurred_at desc, id desc
    limit 1
    `,
    [gameId, statTeamId, playerId]
  );

  const eventType = latestCourtEvent.rows[0]?.event_type === "player_in"
    ? "player_out"
    : "player_in";

  await query(
    `
    insert into stat_events (
      game_id, team_id, player_id, created_by_user_id, event_type, value, period_number
    )
    values ($1, $2, $3, $4, $5, 1, $6)
    `,
    [gameId, statTeamId, playerId, currentUser.id, eventType, currentPeriod]
  );

  revalidatePath(capturePath(teamId, gameId));
  revalidatePath(`/teams/${teamId}/games/${gameId}/live`);
  redirect(capturePath(teamId, gameId, side, playerId));
}

export async function setScorekeeperPeriod(formData: FormData) {
  const currentUser = await getCurrentUser("scorekeeper");
  const teamId = String(formData.get("teamId") ?? "");
  const gameId = String(formData.get("gameId") ?? "");
  const period = Number(formData.get("period") ?? 1);
  const selectedPlayerId = String(formData.get("selectedPlayerId") ?? "") || null;
  const side = String(formData.get("side") ?? "") === "away" ? "away" : "home";

  await assertScorekeeperAccess(teamId, gameId, currentUser.id);
  await assertGameStatus(teamId, gameId, ["draft", "capturing"], "Verified or submitted games cannot be edited from scorekeeper mode.");

  const periodCount = await getPeriodCount(teamId);

  if (!Number.isInteger(period) || period < 1 || period > periodCount) {
    throw new Error("Selected period is not valid for this game.");
  }

  await query(
    `
    insert into game_stat_sessions (game_id, team_id, scorekeeper_user_id, current_period)
    values ($1, $2, $3, $4)
    on conflict (game_id, team_id) do update set
      current_period = excluded.current_period,
      status = case
        when game_stat_sessions.status in ('submitted', 'verified', 'locked') then game_stat_sessions.status
        else 'open'
      end
    `,
    [gameId, teamId, currentUser.id, period]
  );

  revalidatePath(capturePath(teamId, gameId));
  revalidatePath(`/teams/${teamId}/games/${gameId}/live`);
  redirect(capturePath(teamId, gameId, side, selectedPlayerId));
}

export async function undoLastStatEvent(formData: FormData) {
  const currentUser = await getCurrentUser("scorekeeper");
  const teamId = String(formData.get("teamId") ?? "");
  const statTeamId = String(formData.get("statTeamId") ?? teamId);
  const gameId = String(formData.get("gameId") ?? "");
  const selectedPlayerId = String(formData.get("selectedPlayerId") ?? "") || null;
  const side = String(formData.get("side") ?? "") === "away" ? "away" : "home";

  await assertScorekeeperAccess(teamId, gameId, currentUser.id);
  await assertGameStatus(teamId, gameId, ["draft", "capturing"], "Verified or submitted games cannot be edited from scorekeeper mode.");
  await assertStatTeamBelongsToGame(teamId, gameId, statTeamId);
  await assertLiveCaptureStarted(teamId, gameId);

  await query(
    `
    update stat_events
    set undone_at = now()
    where id = (
      select id
      from stat_events
      where game_id = $1
        and team_id = $2
        and undone_at is null
      order by occurred_at desc, id desc
      limit 1
    )
    `,
    [gameId, statTeamId]
  );

  revalidatePath(capturePath(teamId, gameId));
  revalidatePath(`/teams/${teamId}/games/${gameId}/live`);
  redirect(capturePath(teamId, gameId, side, selectedPlayerId));
}

export async function adjustSimpleScore(formData: FormData) {
  const currentUser = await getCurrentUser("scorekeeper");
  const teamId = String(formData.get("teamId") ?? "");
  const gameId = String(formData.get("gameId") ?? "");
  const side = String(formData.get("side") ?? "");
  const delta = Number(formData.get("delta") ?? 0);

  if (!["home", "away"].includes(side) || ![-3, -2, -1, 1, 2, 3].includes(delta)) {
    throw new Error("Score adjustment is not valid.");
  }

  await assertScorekeeperAccess(teamId, gameId, currentUser.id);
  const currentPeriod = await ensureStatSession(teamId, gameId, currentUser.id);
  const client = await getPool().connect();

  try {
    await client.query("begin");
    const gameResult = await client.query<{
      our_score: number | null;
      opponent_score: number | null;
      official_stat_source: string | null;
      stats_status: string;
    }>(
      `
      select our_score, opponent_score, official_stat_source, stats_status
      from games
      where id = $1
        and team_id = $2
      for update
      `,
      [gameId, teamId]
    );
    const game = gameResult.rows[0];

    if (!game || !["draft", "capturing"].includes(game.stats_status)) {
      throw new Error("Submitted or verified games cannot be edited.");
    }

    if (
      game.official_stat_source &&
      game.official_stat_source !== "simple_scoreboard"
    ) {
      throw new Error("This game already uses another scorekeeping workflow.");
    }

    const previousHome = game.our_score ?? 0;
    const previousAway = game.opponent_score ?? 0;
    const newHome =
      side === "home" ? Math.max(previousHome + delta, 0) : previousHome;
    const newAway =
      side === "away" ? Math.max(previousAway + delta, 0) : previousAway;

    if (newHome === previousHome && newAway === previousAway) {
      throw new Error("The score is already zero.");
    }

    await client.query(
      `
      update games
      set
        our_score = $3,
        opponent_score = $4,
        outcome = case
          when $3 > $4 then 'W'
          when $3 < $4 then 'L'
          else 'T'
        end,
        stats_status = 'capturing',
        official_stat_source = 'simple_scoreboard'
      where id = $1
        and team_id = $2
      `,
      [gameId, teamId, newHome, newAway]
    );
    await client.query(
      `
      insert into simple_scoreboard_events (
        game_id,
        team_id,
        changed_by_user_id,
        period_number,
        side,
        delta,
        previous_home_score,
        previous_away_score,
        new_home_score,
        new_away_score
      )
      values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10)
      `,
      [
        gameId,
        teamId,
        currentUser.id,
        currentPeriod,
        side,
        side === "home" ? newHome - previousHome : newAway - previousAway,
        previousHome,
        previousAway,
        newHome,
        newAway
      ]
    );
    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }

  revalidateScorekeeperPaths(teamId, gameId);
  redirect(simpleScoreboardPath(teamId, gameId));
}

export async function undoSimpleScore(formData: FormData) {
  const currentUser = await getCurrentUser("scorekeeper");
  const teamId = String(formData.get("teamId") ?? "");
  const gameId = String(formData.get("gameId") ?? "");

  await assertScorekeeperAccess(teamId, gameId, currentUser.id);
  const client = await getPool().connect();

  try {
    await client.query("begin");
    const gameResult = await client.query<{
      our_score: number | null;
      opponent_score: number | null;
      stats_status: string;
      official_stat_source: string | null;
    }>(
      `
      select our_score, opponent_score, stats_status, official_stat_source
      from games
      where id = $1
        and team_id = $2
      for update
      `,
      [gameId, teamId]
    );
    const game = gameResult.rows[0];

    if (
      !game ||
      !["draft", "capturing"].includes(game.stats_status) ||
      game.official_stat_source !== "simple_scoreboard"
    ) {
      throw new Error("No editable simple scoreboard is active for this game.");
    }

    const eventResult = await client.query<{
      id: number;
      period_number: number;
      side: "home" | "away";
      delta: number;
      previous_home_score: number;
      previous_away_score: number;
    }>(
      `
      select
        event.id,
        event.period_number,
        event.side,
        event.delta,
        event.previous_home_score,
        event.previous_away_score
      from simple_scoreboard_events event
      where event.game_id = $1
        and event.team_id = $2
        and event.undoes_event_id is null
        and not exists (
          select 1
          from simple_scoreboard_events undo_event
          where undo_event.undoes_event_id = event.id
        )
      order by event.created_at desc, event.id desc
      limit 1
      for update
      `,
      [gameId, teamId]
    );
    const event = eventResult.rows[0];

    if (!event) {
      throw new Error("There is no score change to undo.");
    }

    const currentHome = game.our_score ?? 0;
    const currentAway = game.opponent_score ?? 0;
    await client.query(
      `
      update games
      set
        our_score = $3,
        opponent_score = $4,
        outcome = case
          when $3 > $4 then 'W'
          when $3 < $4 then 'L'
          else 'T'
        end
      where id = $1
        and team_id = $2
      `,
      [
        gameId,
        teamId,
        event.previous_home_score,
        event.previous_away_score
      ]
    );
    await client.query(
      `
      insert into simple_scoreboard_events (
        game_id,
        team_id,
        changed_by_user_id,
        period_number,
        side,
        delta,
        previous_home_score,
        previous_away_score,
        new_home_score,
        new_away_score,
        undoes_event_id
      )
      values ($1, $2, $3, $4, $5, $6, $7, $8, $9, $10, $11)
      `,
      [
        gameId,
        teamId,
        currentUser.id,
        event.period_number,
        event.side,
        -event.delta,
        currentHome,
        currentAway,
        event.previous_home_score,
        event.previous_away_score,
        event.id
      ]
    );
    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }

  revalidateScorekeeperPaths(teamId, gameId);
  redirect(simpleScoreboardPath(teamId, gameId));
}

export async function setSimpleScoreboardPeriod(formData: FormData) {
  const currentUser = await getCurrentUser("scorekeeper");
  const teamId = String(formData.get("teamId") ?? "");
  const gameId = String(formData.get("gameId") ?? "");
  const period = Number(formData.get("period") ?? 1);

  await assertScorekeeperAccess(teamId, gameId, currentUser.id);
  await assertGameStatus(
    teamId,
    gameId,
    ["draft", "capturing"],
    "Submitted or verified games cannot be edited."
  );
  const periodCount = await getPeriodCount(teamId);

  if (!Number.isInteger(period) || period < 1 || period > periodCount) {
    throw new Error("Selected period is not valid for this game.");
  }

  await query(
    `
    insert into game_stat_sessions (game_id, team_id, scorekeeper_user_id, current_period)
    values ($1, $2, $3, $4)
    on conflict (game_id, team_id) do update set
      current_period = excluded.current_period,
      scorekeeper_user_id = coalesce(
        game_stat_sessions.scorekeeper_user_id,
        excluded.scorekeeper_user_id
      )
    `,
    [gameId, teamId, currentUser.id, period]
  );

  revalidateScorekeeperPaths(teamId, gameId);
  redirect(simpleScoreboardPath(teamId, gameId));
}

export async function submitSimpleScoreboard(formData: FormData) {
  const currentUser = await getCurrentUser("scorekeeper");
  const teamId = String(formData.get("teamId") ?? "");
  const gameId = String(formData.get("gameId") ?? "");

  await assertScorekeeperAccess(teamId, gameId, currentUser.id);
  const client = await getPool().connect();

  try {
    await client.query("begin");
    const result = await client.query<{
      id: string;
      our_score: number;
      opponent_score: number;
    }>(
      `
      update games
      set
        stats_status = 'submitted',
        stats_submitted_by_user_id = $3,
        stats_submitted_at = now()
      where id = $1
        and team_id = $2
        and stats_status in ('draft', 'capturing')
        and official_stat_source = 'simple_scoreboard'
        and our_score is not null
        and opponent_score is not null
      returning id, our_score, opponent_score
      `,
      [gameId, teamId, currentUser.id]
    );
    const game = result.rows[0];

    if (!game) {
      throw new Error("Record both teams on the simple scoreboard before submitting.");
    }

    await client.query(
      `
      update game_stat_sessions
      set status = 'submitted', submitted_at = now()
      where game_id = $1
        and team_id = $2
      `,
      [gameId, teamId]
    );
    await client.query(
      `
      insert into official_result_audit_events (
        game_id,
        team_id,
        action_type,
        changed_by_user_id,
        source_type,
        source_note,
        our_score,
        opponent_score
      )
      values (
        $1,
        $2,
        'recorded',
        $3,
        'simple_scoreboard',
        'Submitted from the phone-first scorekeeper view.',
        $4,
        $5
      )
      `,
      [
        gameId,
        teamId,
        currentUser.id,
        game.our_score,
        game.opponent_score
      ]
    );
    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }

  revalidateScorekeeperPaths(teamId, gameId);
  redirect(simpleScoreboardPath(teamId, gameId));
}

function revalidateScorekeeperPaths(teamId: string, gameId: string) {
  revalidatePath(`/teams/${teamId}/games/${gameId}`);
  revalidatePath(`/teams/${teamId}/games/${gameId}/scorekeeper`);
  revalidatePath(`/teams/${teamId}/games/${gameId}/live`);
}

export async function submitCapturedStats(formData: FormData) {
  const currentUser = await getCurrentUser("scorekeeper");
  const teamId = String(formData.get("teamId") ?? "");
  const gameId = String(formData.get("gameId") ?? "");

  await assertScorekeeperAccess(teamId, gameId, currentUser.id);
  await assertGameStatus(teamId, gameId, ["draft", "capturing"], "Only draft or capturing games can be submitted.");
  await assertLiveCaptureStarted(teamId, gameId);

  await query(
    `
    with active_events as (
      select event.*
      from stat_events event
      join games game on game.id = event.game_id
      where event.game_id = $1
        and game.team_id = $2
        and event.team_id in (game.team_id, game.opponent_team_id)
        and event.undone_at is null
    ),
    court_stints as (
      select
        e.player_id,
        extract(epoch from coalesce(
          (
            select min(out_event.occurred_at)
            from active_events out_event
            where out_event.player_id = e.player_id
              and out_event.event_type = 'player_out'
              and out_event.occurred_at > e.occurred_at
          ),
          now()
        ) - e.occurred_at) as seconds
      from active_events e
      where e.event_type = 'player_in'
    ),
    court_totals as (
      select player_id, sum(greatest(seconds, 0)) as live_seconds
      from court_stints
      group by player_id
    ),
    aggregates as (
      select
        p.id as player_id,
        coalesce(sum(case
          when e.event_type = 'point_1' then 1
          when e.event_type = 'point_2' then 2
          when e.event_type = 'point_3' then 3
          when e.event_type = 'free_throw_made' then 1
          else 0
        end), 0)::integer as points,
        count(e.id) filter (where e.event_type = 'free_throw_made')::integer as free_throws_made,
        count(e.id) filter (where e.event_type in ('free_throw_made', 'free_throw_missed'))::integer as free_throws_attempted,
        count(e.id) filter (where e.event_type = 'point_2')::integer as two_pointers_made,
        count(e.id) filter (where e.event_type in ('point_2', 'point_2_missed'))::integer as two_pointers_attempted,
        count(e.id) filter (where e.event_type = 'point_3')::integer as three_pointers_made,
        count(e.id) filter (where e.event_type in ('point_3', 'point_3_missed'))::integer as three_pointers_attempted,
        count(e.id) filter (where e.event_type = 'rebound')::integer as rebounds,
        count(e.id) filter (where e.event_type = 'assist')::integer as assists,
        count(e.id) filter (where e.event_type = 'steal')::integer as steals,
        count(e.id) filter (where e.event_type = 'turnover')::integer as turnovers,
        count(e.id) filter (where e.event_type = 'foul')::integer as fouls
      from players p
      left join active_events e on e.player_id = p.id
      where p.team_id in (
          select game.team_id
          from games game
          where game.id = $1
            and game.team_id = $2
          union
          select game.opponent_team_id
          from games game
          where game.id = $1
            and game.team_id = $2
            and game.opponent_team_id is not null
        )
        and (
          p.roster_status = 'active'
          or exists (
            select 1
            from active_events player_events
            where player_events.player_id = p.id
          )
        )
      group by p.id
    )
    insert into player_game_stats (
      game_id,
      player_id,
      minutes,
      points,
      free_throws_made,
      free_throws_attempted,
      two_pointers_made,
      two_pointers_attempted,
      three_pointers_made,
      three_pointers_attempted,
      rebounds,
      assists,
      steals,
      turnovers,
      fouls,
      plus_minus,
      play_time_violation
    )
    select
      $1,
      a.player_id,
      coalesce(round(ct.live_seconds / 60.0)::integer, existing.minutes, 0),
      a.points,
      a.free_throws_made,
      a.free_throws_attempted,
      a.two_pointers_made,
      a.two_pointers_attempted,
      a.three_pointers_made,
      a.three_pointers_attempted,
      a.rebounds,
      a.assists,
      a.steals,
      a.turnovers,
      a.fouls,
      existing.plus_minus,
      coalesce(existing.play_time_violation, false)
    from aggregates a
    left join court_totals ct on ct.player_id = a.player_id
    left join player_game_stats existing
      on existing.game_id = $1
     and existing.player_id = a.player_id
    on conflict (game_id, player_id) do update set
      minutes = excluded.minutes,
      points = excluded.points,
      free_throws_made = excluded.free_throws_made,
      free_throws_attempted = excluded.free_throws_attempted,
      two_pointers_made = excluded.two_pointers_made,
      two_pointers_attempted = excluded.two_pointers_attempted,
      three_pointers_made = excluded.three_pointers_made,
      three_pointers_attempted = excluded.three_pointers_attempted,
      rebounds = excluded.rebounds,
      assists = excluded.assists,
      steals = excluded.steals,
      turnovers = excluded.turnovers,
      fouls = excluded.fouls
    `,
    [gameId, teamId]
  );

  await query(
    `
    update games
    set
      our_score = event_scores.home_score,
      opponent_score = event_scores.away_score,
      outcome = case
        when event_scores.home_score > event_scores.away_score then 'W'
        when event_scores.home_score < event_scores.away_score then 'L'
        else 'T'
      end,
      stats_status = 'submitted',
      official_stat_source = 'live_scorekeeper',
      stats_submitted_by_user_id = $3,
      stats_submitted_at = now()
    from (
      select
        coalesce(sum(
          case when event.team_id = game.team_id then
            case
              when event.event_type = 'point_1' then 1
              when event.event_type = 'point_2' then 2
              when event.event_type = 'point_3' then 3
              when event.event_type = 'free_throw_made' then 1
              else 0
            end
          else 0 end
        ), 0)::integer as home_score,
        coalesce(sum(
          case when event.team_id = game.opponent_team_id then
            case
              when event.event_type = 'point_1' then 1
              when event.event_type = 'point_2' then 2
              when event.event_type = 'point_3' then 3
              when event.event_type = 'free_throw_made' then 1
              else 0
            end
          else 0 end
        ), 0)::integer as away_score
      from games game
      left join stat_events event
        on event.game_id = game.id
       and event.team_id in (game.team_id, game.opponent_team_id)
       and event.undone_at is null
      where game.id = $1
        and game.team_id = $2
      group by game.id
    ) event_scores
    where games.id = $1
      and games.team_id = $2
    `,
    [gameId, teamId, currentUser.id]
  );

  await query(
    `
    update game_stat_sessions
    set status = 'submitted', submitted_at = now()
    where game_id = $1
      and team_id = $2
    `,
    [gameId, teamId]
  );

  revalidatePath(`/teams/${teamId}/games/${gameId}`);
  revalidatePath(capturePath(teamId, gameId));
  revalidatePath(`/teams/${teamId}/games/${gameId}/live`);
  redirect(capturePath(teamId, gameId));
}

export async function reviewStatCorrectionRequest(formData: FormData) {
  const currentUser = await getCurrentUser("scorekeeper");
  const teamId = String(formData.get("teamId") ?? "");
  const gameId = String(formData.get("gameId") ?? "");
  const requestId = String(formData.get("requestId") ?? "");
  const status = String(formData.get("status") ?? "");
  const resolutionNote = String(formData.get("resolutionNote") ?? "").trim() || null;

  if (!["approved", "rejected"].includes(status) || !requestId) {
    throw new Error("Correction review is not valid.");
  }

  await assertScorekeeperAccess(teamId, gameId, currentUser.id);
  await assertGameStatus(teamId, gameId, ["submitted"], "Only submitted games can have correction reviews.");

  await query(
    `
    update stat_correction_requests
    set
      status = $4,
      reviewed_by_user_id = $5,
      reviewed_at = now(),
      resolution_note = $6
    where id = $1
      and game_id = $2
      and team_id = $3
      and status = 'pending'
    `,
    [requestId, gameId, teamId, status, currentUser.id, resolutionNote]
  );

  revalidatePath(`/teams/${teamId}/games/${gameId}`);
  revalidatePath(capturePath(teamId, gameId));
  redirect(capturePath(teamId, gameId));
}

export async function verifySubmittedStats(formData: FormData) {
  const currentUser = await getCurrentUser("scorekeeper");
  const teamId = String(formData.get("teamId") ?? "");
  const gameId = String(formData.get("gameId") ?? "");

  await assertScorekeeperAccess(teamId, gameId, currentUser.id);
  await assertGameStatus(teamId, gameId, ["submitted"], "Only submitted games can be verified.");
  await assertNoPendingCorrections(teamId, gameId);

  await query(
    `
    update games
    set
      stats_status = 'verified',
      stats_verified_by_user_id = $3,
      stats_verified_at = now()
    where id = $1
      and team_id = $2
      and stats_status = 'submitted'
    `,
    [gameId, teamId, currentUser.id]
  );

  await query(
    `
    update game_stat_sessions
    set status = 'verified'
    where game_id = $1
      and team_id = $2
      and status = 'submitted'
    `,
    [gameId, teamId]
  );

  revalidatePath(`/teams/${teamId}/games/${gameId}`);
  revalidatePath(capturePath(teamId, gameId));
  redirect(`/teams/${teamId}/games/${gameId}`);
}

export async function lockVerifiedStats(formData: FormData) {
  const currentUser = await getCurrentUser("scorekeeper");
  const teamId = String(formData.get("teamId") ?? "");
  const gameId = String(formData.get("gameId") ?? "");

  await assertScorekeeperAccess(teamId, gameId, currentUser.id);
  await assertGameStatus(teamId, gameId, ["verified"], "Only verified games can be locked.");
  await assertNoPendingCorrections(teamId, gameId);

  await query(
    `
    update games
    set stats_status = 'locked'
    where id = $1
      and team_id = $2
      and stats_status = 'verified'
    `,
    [gameId, teamId]
  );

  await query(
    `
    update game_stat_sessions
    set status = 'locked'
    where game_id = $1
      and team_id = $2
      and status = 'verified'
    `,
    [gameId, teamId]
  );

  revalidatePath(`/teams/${teamId}/games/${gameId}`);
  revalidatePath(capturePath(teamId, gameId));
  redirect(`/teams/${teamId}/games/${gameId}`);
}
