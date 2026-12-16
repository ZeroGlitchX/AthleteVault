"use server";

import { revalidatePath } from "next/cache";
import { z } from "zod";
import { getCurrentUser } from "@/lib/current-user";
import { query } from "@/lib/db";
import { userCanManageGameAvailability } from "@/lib/dashboard";
import { recordTeamUsageEvent } from "@/lib/usage";

export type CoachingSelectionState = {
  status: "idle" | "success" | "error";
  message: string;
};

const lineupIds = new Set(["balanced", "equal-play", "pressure"]);
const practicePlanSchema = z
  .array(
    z.object({
      minutes: z.number().int().min(5).max(60),
      title: z.string().trim().min(1).max(100),
      body: z.string().trim().min(1).max(400)
    })
  )
  .min(3)
  .max(10)
  .superRefine((drills, context) => {
    const totalMinutes = drills.reduce((total, drill) => total + drill.minutes, 0);

    if (totalMinutes < 60 || totalMinutes > 90) {
      context.addIssue({
        code: z.ZodIssueCode.custom,
        message: "Practice plans must total between 60 and 90 minutes."
      });
    }
  });

export async function saveSelectedLineup(
  _previousState: CoachingSelectionState,
  formData: FormData
): Promise<CoachingSelectionState> {
  const currentUser = await getCurrentUser("coach");

  try {
    const teamId = String(formData.get("teamId") ?? "");
    const gameId = String(formData.get("gameId") ?? "");
    const lineupId = String(formData.get("lineupId") ?? "");
    const playerIds = formData.getAll("playerId").map(String);

    if (!teamId || !gameId || !lineupIds.has(lineupId)) {
      throw new Error("Choose a valid game and lineup approach.");
    }

    if (playerIds.length !== 5 || new Set(playerIds).size !== 5) {
      throw new Error("A saved lineup must contain five distinct players.");
    }

    await requireCoachingAccess(currentUser.id, teamId);

    const savedResult = await query<{ game_id: string }>(
      `
      with valid_players as (
        select player.id
        from players player
        left join game_player_availability availability
          on availability.game_id = $1
         and availability.player_id = player.id
        where player.team_id = $2
          and player.roster_status = 'active'
          and player.id = any($4::text[])
          and coalesce(availability.status, 'available') <> 'out'
      ),
      valid_game as (
        select game.id, game.team_id
        from games game
        where game.id = $1
          and game.team_id = $2
          and game.our_score is null
          and game.opponent_score is null
          and (select count(*) from valid_players) = 5
      ),
      saved_selection as (
        insert into game_coaching_selections (
          game_id,
          team_id,
          selected_lineup_id,
          selected_player_ids,
          lineup_saved_by_user_id,
          lineup_saved_at,
          updated_at
        )
        select id, team_id, $3, $4::text[], $5, now(), now()
        from valid_game
        on conflict (game_id) do update set
          selected_lineup_id = excluded.selected_lineup_id,
          selected_player_ids = excluded.selected_player_ids,
          lineup_saved_by_user_id = excluded.lineup_saved_by_user_id,
          lineup_saved_at = excluded.lineup_saved_at,
          updated_at = excluded.updated_at
        returning game_id, team_id, lineup_saved_at
      )
      insert into game_coaching_selection_history (
        game_id,
        team_id,
        decision_type,
        selected_lineup_id,
        selected_player_ids,
        saved_by_user_id,
        saved_at
      )
      select game_id, team_id, 'lineup', $3, $4::text[], $5, lineup_saved_at
      from saved_selection
      returning game_id
      `,
      [gameId, teamId, lineupId, playerIds, currentUser.id]
    );

    if (!savedResult.rows[0]) {
      throw new Error(
        "The lineup could not be saved because the game, roster, or availability changed."
      );
    }

    await recordTeamUsageEvent({
      teamId,
      userId: currentUser.id,
      featureKey: "coaching.lineup_selection",
      eventType: "saved",
      provider: "deterministic",
      model: "coaching-rules-v1",
      metadata: {
        gameId,
        lineupId,
        playerCount: playerIds.length
      }
    });
    revalidatePath(`/teams/${teamId}`);
    return { status: "success", message: "Selected lineup saved." };
  } catch (error) {
    return errorState(error, "Selected lineup could not be saved.");
  }
}

export async function savePracticePlan(
  _previousState: CoachingSelectionState,
  formData: FormData
): Promise<CoachingSelectionState> {
  const currentUser = await getCurrentUser("coach");

  try {
    const teamId = String(formData.get("teamId") ?? "");
    const gameId = String(formData.get("gameId") ?? "");
    const rawPlan = String(formData.get("practicePlan") ?? "");

    if (!teamId || !gameId || !rawPlan) {
      throw new Error("Team, game, and practice plan are required.");
    }

    await requireCoachingAccess(currentUser.id, teamId);

    let parsedPlan: unknown;
    try {
      parsedPlan = JSON.parse(rawPlan);
    } catch {
      throw new Error("Practice plan data is invalid.");
    }

    const validatedPlan = practicePlanSchema.parse(parsedPlan);
    const savedResult = await query<{ game_id: string }>(
      `
      with saved_selection as (
        insert into game_coaching_selections (
          game_id,
          team_id,
          practice_plan,
          practice_saved_by_user_id,
          practice_saved_at,
          updated_at
        )
        select game.id, game.team_id, $3::jsonb, $4, now(), now()
        from games game
        where game.id = $1
          and game.team_id = $2
          and game.our_score is null
          and game.opponent_score is null
        on conflict (game_id) do update set
          practice_plan = excluded.practice_plan,
          practice_saved_by_user_id = excluded.practice_saved_by_user_id,
          practice_saved_at = excluded.practice_saved_at,
          updated_at = excluded.updated_at
        returning game_id, team_id, practice_saved_at
      )
      insert into game_coaching_selection_history (
        game_id,
        team_id,
        decision_type,
        practice_plan,
        saved_by_user_id,
        saved_at
      )
      select game_id, team_id, 'practice_plan', $3::jsonb, $4, practice_saved_at
      from saved_selection
      returning game_id
      `,
      [gameId, teamId, JSON.stringify(validatedPlan), currentUser.id]
    );

    if (!savedResult.rows[0]) {
      throw new Error("This practice plan can no longer be saved.");
    }

    await recordTeamUsageEvent({
      teamId,
      userId: currentUser.id,
      featureKey: "coaching.practice_plan",
      eventType: "saved",
      provider: "deterministic",
      model: "coaching-rules-v1",
      metadata: {
        gameId,
        drillCount: validatedPlan.length,
        totalMinutes: validatedPlan.reduce(
          (total, drill) => total + drill.minutes,
          0
        )
      }
    });
    revalidatePath(`/teams/${teamId}`);
    return { status: "success", message: "Practice plan snapshot saved." };
  } catch (error) {
    if (error instanceof z.ZodError) {
      return {
        status: "error",
        message: error.issues[0]?.message ?? "Practice plan is invalid."
      };
    }

    return errorState(error, "Practice plan could not be saved.");
  }
}

async function requireCoachingAccess(userId: string, teamId: string) {
  if (!(await userCanManageGameAvailability(userId, teamId))) {
    throw new Error("You do not have permission to save coaching decisions.");
  }
}

function errorState(error: unknown, fallback: string): CoachingSelectionState {
  return {
    status: "error",
    message: error instanceof Error ? error.message : fallback
  };
}
