"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/current-user";
import { query } from "@/lib/db";
import { userCanManageGameAvailability } from "@/lib/dashboard";
import { DEMO_LEAGUE_ID } from "@/lib/demo-league";
import {
  CoachingProviderError,
  generateClaudeCoachingRecommendations,
  generateDeterministicCoachingRecommendations,
  isAskBenchOutOfScope,
  type CoachingRecommendationInput,
  type CoachingProviderResult
} from "@/lib/coaching-provider";
import { recordTeamUsageEvent } from "@/lib/usage";

export type CoachingGenerationState = {
  status: "idle" | "success" | "error";
  message: string;
};

type GameRow = {
  id: string;
  opponent: string;
  competition_stage: CoachingRecommendationInput["competitionStage"];
  postseason_label: string | null;
  preferred_lineup_id: CoachingRecommendationInput["gamePlan"]["preferredLineupId"] | null;
  primary_emphasis: CoachingRecommendationInput["gamePlan"]["primaryEmphasis"] | null;
  pace: CoachingRecommendationInput["gamePlan"]["pace"] | null;
  opponent_notes: string | null;
  rules: unknown;
  ai_enabled: boolean;
  saved_practice_plan: unknown;
};

type PlayerRow = {
  player_id: string;
  name: string;
  jersey: number | null;
  position: string | null;
  skill_tags: string[];
  games_logged: string;
  avg_minutes: string;
  avg_points: string;
  avg_rebounds: string;
  avg_assists: string;
  avg_steals: string;
  avg_fouls: string;
  play_time_violations: string;
  availability_status: "available" | "limited" | "uncertain" | "out" | null;
  availability_notes: string | null;
};

type TrendRow = {
  games_logged: string;
  avg_points: string;
  avg_rebounds: string;
  avg_assists: string;
  avg_steals: string;
  avg_fouls: string;
  play_time_violations: string;
};

export async function generateCoachingRecommendations(
  _previousState: CoachingGenerationState,
  formData: FormData
): Promise<CoachingGenerationState> {
  const currentUser = await getCurrentUser("coach");

  try {
    const teamId = String(formData.get("teamId") ?? "");
    const gameId = String(formData.get("gameId") ?? "");
    const coachQuery = String(formData.get("coachQuery") ?? "").trim() || null;

    if (!teamId || !gameId) {
      throw new Error("Choose an upcoming game first.");
    }

    if ((coachQuery?.length ?? 0) > 300) {
      throw new Error("Ask the Bench questions must be 300 characters or fewer.");
    }

    if (!(await userCanManageGameAvailability(currentUser.id, teamId))) {
      throw new Error("You do not have permission to generate Bench Notes.");
    }

    // The public demo league can run on its own model (ANTHROPIC_MODEL_DEMO)
    // and has a daily ceiling — enough for every real visitor, a wall for
    // scripted abuse. Real customer leagues are never capped or downgraded.
    const teamLeague = await query<{ league_id: string | null }>(
      "select league_id from teams where id = $1",
      [teamId]
    );
    const isDemoLeague = teamLeague.rows[0]?.league_id === DEMO_LEAGUE_ID;
    let modelOverride: string | undefined;
    if (isDemoLeague) {
      await assertDemoBudgetAvailable();
      modelOverride = process.env.ANTHROPIC_MODEL_DEMO ?? "claude-haiku-5-5";
    }

    const input = await loadCoachingInput(teamId, gameId, coachQuery);
    const deterministic = generateDeterministicCoachingRecommendations(input);
    let result: CoachingProviderResult;
    let status: "succeeded" | "fallback" = "succeeded";
    let fallbackReason: string | null = null;
    let recordedProvider = "anthropic";
    let recordedModel =
      modelOverride ?? process.env.ANTHROPIC_MODEL ?? "claude-haiku-5-5";
    let recordedInputTokens = 0;
    let recordedOutputTokens = 0;
    let recordedLatencyMs = 0;
    let recordedCostMicros = 0;

    try {
      result = await generateClaudeCoachingRecommendations(input, {
        model: modelOverride
      });
      recordedProvider = result.provider;
      recordedModel = result.model;
      recordedInputTokens = result.inputTokens;
      recordedOutputTokens = result.outputTokens;
      recordedLatencyMs = result.latencyMs;
      recordedCostMicros = result.estimatedCostMicros;
    } catch (error) {
      result = deterministic;
      status = "fallback";
      fallbackReason =
        error instanceof Error ? error.message : "Claude generation failed.";

      if (error instanceof CoachingProviderError) {
        recordedProvider = error.metrics.provider;
        recordedModel = error.metrics.model;
        recordedInputTokens = error.metrics.inputTokens;
        recordedOutputTokens = error.metrics.outputTokens;
        recordedLatencyMs = error.metrics.latencyMs;
        recordedCostMicros = error.metrics.estimatedCostMicros;
      }
    }

    await query(
      `
      insert into game_coaching_recommendation_runs (
        game_id,
        team_id,
        requested_by_user_id,
        provider,
        model,
        prompt_version,
        status,
        fallback_reason,
        output,
        input_tokens,
        output_tokens,
        latency_ms,
        estimated_cost_micros
      )
      select
        game.id,
        game.team_id,
        $3,
        $4,
        $5,
        $6,
        $7,
        $8,
        $9::jsonb,
        $10,
        $11,
        $12,
        $13
      from games game
      where game.id = $1
        and game.team_id = $2
        and game.our_score is null
        and game.opponent_score is null
      `,
      [
        gameId,
        teamId,
        currentUser.id,
        recordedProvider,
        recordedModel,
        result.promptVersion,
        status,
        fallbackReason,
        JSON.stringify(result.output),
        recordedInputTokens,
        recordedOutputTokens,
        recordedLatencyMs,
        recordedCostMicros
      ]
    );

    const scopeRedirected =
      coachQuery !== null && isAskBenchOutOfScope(result.output.askBench.answer);

    await recordTeamUsageEvent({
      teamId,
      userId: currentUser.id,
      featureKey: "coaching.recommendations",
      eventType: "generated",
      provider: recordedProvider,
      model: recordedModel,
      inputTokens: recordedInputTokens,
      outputTokens: recordedOutputTokens,
      latencyMs: recordedLatencyMs,
      estimatedCostMicros: recordedCostMicros,
      status,
      fallbackReason: fallbackReason ?? undefined,
      metadata: {
        gameId,
        promptVersion: result.promptVersion,
        scopeRedirected
      }
    });

    revalidatePath(`/teams/${teamId}`);
    revalidatePath(`/teams/${teamId}/pregame`);

    return {
      status: "success",
      message:
        status === "fallback"
          ? "The external provider was unavailable, so AthleteVault used its rules-based fallback."
          : "Bench Notes generated and validated."
    };
  } catch (error) {
    return {
      status: "error",
      message:
        error instanceof Error
          ? error.message
          : "Bench Notes could not be generated."
    };
  }
}

async function assertDemoBudgetAvailable() {
  const configured = Number(process.env.DEMO_BENCH_NOTES_DAILY_CAP);
  const dailyCap =
    Number.isFinite(configured) && configured > 0 ? configured : 300;
  const usedResult = await query<{ used: string }>(
    `
    select count(*)::text as used
    from game_coaching_recommendation_runs run
    join teams team on team.id = run.team_id
    where team.league_id = $1
      and run.created_at >= date_trunc('day', now())
    `,
    [DEMO_LEAGUE_ID]
  );
  if (Number(usedResult.rows[0]?.used ?? 0) >= dailyCap) {
    throw new Error(
      "The demo league has used today's Bench Notes budget. Come back tomorrow — or start your own league for the real thing."
    );
  }
}

async function loadCoachingInput(
  teamId: string,
  gameId: string,
  coachQuery: string | null
): Promise<CoachingRecommendationInput> {
  const [gameResult, playersResult, trendsResult] = await Promise.all([
    query<GameRow>(
      `
      select
        game.id,
        game.opponent,
        game.competition_stage,
        game.postseason_label,
        plan.preferred_lineup_id,
        plan.primary_emphasis,
        plan.pace,
        plan.opponent_notes,
        league.rules,
        team.ai_enabled,
        selection.practice_plan as saved_practice_plan
      from games game
      join teams team on team.id = game.team_id
      left join leagues league on league.id = team.league_id
      left join game_coaching_plans plan on plan.game_id = game.id
      left join game_coaching_selections selection on selection.game_id = game.id
      where game.id = $1
        and game.team_id = $2
        and game.our_score is null
        and game.opponent_score is null
      `,
      [gameId, teamId]
    ),
    query<PlayerRow>(
      `
      with recent_games as (
        select game.id
        from games game
        where game.team_id = $1
          and exists (
            select 1 from player_game_stats stat where stat.game_id = game.id
          )
        order by game.starts_at desc
        limit 5
      )
      select
        player.id as player_id,
        player.name,
        player.jersey,
        player.position,
        player.skill_tags,
        count(stat.id)::text as games_logged,
        coalesce(round(avg(stat.minutes), 1), 0)::text as avg_minutes,
        coalesce(round(avg(stat.points), 1), 0)::text as avg_points,
        coalesce(round(avg(stat.rebounds), 1), 0)::text as avg_rebounds,
        coalesce(round(avg(stat.assists), 1), 0)::text as avg_assists,
        coalesce(round(avg(stat.steals), 1), 0)::text as avg_steals,
        coalesce(round(avg(stat.fouls), 1), 0)::text as avg_fouls,
        count(stat.id) filter (where stat.play_time_violation)::text
          as play_time_violations,
        availability.status as availability_status,
        availability.notes as availability_notes
      from players player
      left join player_game_stats stat
        on stat.player_id = player.id
       and stat.game_id in (select id from recent_games)
      left join game_player_availability availability
        on availability.game_id = $2
       and availability.player_id = player.id
      where player.team_id = $1
        and player.roster_status = 'active'
      group by player.id, availability.status, availability.notes
      order by player.jersey nulls last, player.name
      `,
      [teamId, gameId]
    ),
    query<TrendRow>(
      `
      with recent_games as (
        select game.id
        from games game
        where game.team_id = $1
          and exists (
            select 1 from player_game_stats stat where stat.game_id = game.id
          )
        order by game.starts_at desc
        limit 5
      ),
      totals as (
        select
          stat.game_id,
          sum(stat.points) as points,
          sum(stat.rebounds) as rebounds,
          sum(stat.assists) as assists,
          sum(stat.steals) as steals,
          sum(stat.fouls) as fouls,
          count(stat.id) filter (where stat.play_time_violation)
            as play_time_violations
        from player_game_stats stat
        where stat.game_id in (select id from recent_games)
        group by stat.game_id
      )
      select
        count(*)::text as games_logged,
        coalesce(round(avg(points), 1), 0)::text as avg_points,
        coalesce(round(avg(rebounds), 1), 0)::text as avg_rebounds,
        coalesce(round(avg(assists), 1), 0)::text as avg_assists,
        coalesce(round(avg(steals), 1), 0)::text as avg_steals,
        coalesce(round(avg(fouls), 1), 0)::text as avg_fouls,
        coalesce(sum(play_time_violations), 0)::text as play_time_violations
      from totals
      `,
      [teamId]
    )
  ]);
  const game = gameResult.rows[0];
  const trends = trendsResult.rows[0];

  if (!game) {
    throw new Error("This game is no longer available for planning.");
  }

  if (!game.ai_enabled) {
    throw new Error("Bench Notes are disabled for this team.");
  }

  return {
    opponent: game.opponent,
    competitionStage: game.competition_stage,
    postseasonLabel: game.postseason_label,
    coachQuery,
    savedPracticePlan: parseSavedPracticePlan(game.saved_practice_plan),
    equalPlayMinutes: readEqualPlayMinutes(game.rules),
    gamePlan: {
      preferredLineupId: game.preferred_lineup_id ?? "balanced",
      primaryEmphasis: game.primary_emphasis ?? "balanced",
      pace: game.pace ?? "balanced",
      opponentNotes: game.opponent_notes
    },
    players: playersResult.rows.map((player) => ({
      playerId: player.player_id,
      name: player.name,
      jersey: player.jersey,
      position: player.position,
      skillTags: player.skill_tags,
      gamesLogged: Number(player.games_logged),
      avgMinutes: Number(player.avg_minutes),
      avgPoints: Number(player.avg_points),
      avgRebounds: Number(player.avg_rebounds),
      avgAssists: Number(player.avg_assists),
      avgSteals: Number(player.avg_steals),
      avgFouls: Number(player.avg_fouls),
      playTimeViolations: Number(player.play_time_violations),
      availabilityStatus: player.availability_status ?? "available",
      availabilityNotes: player.availability_notes
    })),
    trends: {
      gamesLogged: Number(trends?.games_logged ?? 0),
      avgPoints: Number(trends?.avg_points ?? 0),
      avgRebounds: Number(trends?.avg_rebounds ?? 0),
      avgAssists: Number(trends?.avg_assists ?? 0),
      avgSteals: Number(trends?.avg_steals ?? 0),
      avgFouls: Number(trends?.avg_fouls ?? 0),
      playTimeViolations: Number(trends?.play_time_violations ?? 0)
    }
  };
}

function parseSavedPracticePlan(
  value: unknown
): CoachingRecommendationInput["savedPracticePlan"] {
  if (!Array.isArray(value)) {
    return [];
  }

  return value.flatMap((item) => {
    if (!item || typeof item !== "object") {
      return [];
    }

    const minutes = Reflect.get(item, "minutes");
    const title = Reflect.get(item, "title");
    const body = Reflect.get(item, "body");

    return typeof minutes === "number" &&
      Number.isInteger(minutes) &&
      minutes >= 5 &&
      minutes <= 60 &&
      typeof title === "string" &&
      title.trim() &&
      typeof body === "string" &&
      body.trim()
      ? [{ minutes, title: title.trim(), body: body.trim() }]
      : [];
  });
}

function readEqualPlayMinutes(value: unknown) {
  if (!value || typeof value !== "object") {
    return null;
  }

  const minutes = Reflect.get(value, "equal_play_minutes");
  return typeof minutes === "number" ? minutes : null;
}
