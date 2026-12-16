"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/current-user";
import { query } from "@/lib/db";
import { userCanManageGameAvailability } from "@/lib/dashboard";

export type GamePlanState = {
  status: "idle" | "success" | "error";
  message: string;
};

const lineupIds = new Set(["balanced", "equal-play", "pressure"]);
const emphasisValues = new Set([
  "balanced",
  "ball_security",
  "rebounding",
  "defend_without_fouling",
  "equal_play",
  "transition"
]);
const paceValues = new Set(["controlled", "balanced", "fast"]);

export async function saveGamePlan(
  _previousState: GamePlanState,
  formData: FormData
): Promise<GamePlanState> {
  const currentUser = await getCurrentUser("coach");

  try {
    const teamId = String(formData.get("teamId") ?? "");
    const gameId = String(formData.get("gameId") ?? "");
    const preferredLineupId = String(formData.get("preferredLineupId") ?? "");
    const primaryEmphasis = String(formData.get("primaryEmphasis") ?? "");
    const pace = String(formData.get("pace") ?? "");
    const opponentNotes =
      String(formData.get("opponentNotes") ?? "").trim() || null;

    if (!teamId || !gameId) {
      throw new Error("Team and game are required.");
    }

    if (!lineupIds.has(preferredLineupId)) {
      throw new Error("Choose a valid lineup approach.");
    }

    if (!emphasisValues.has(primaryEmphasis)) {
      throw new Error("Choose a valid game emphasis.");
    }

    if (!paceValues.has(pace)) {
      throw new Error("Choose a valid pace.");
    }

    if ((opponentNotes?.length ?? 0) > 500) {
      throw new Error("Opponent notes must be 500 characters or fewer.");
    }

    if (!(await userCanManageGameAvailability(currentUser.id, teamId))) {
      throw new Error("You do not have permission to update this game plan.");
    }

    const savedResult = await query<{ game_id: string }>(
      `
      insert into game_coaching_plans (
        game_id,
        team_id,
        preferred_lineup_id,
        primary_emphasis,
        pace,
        opponent_notes,
        recorded_by_user_id,
        updated_at
      )
      select
        game.id,
        game.team_id,
        $3,
        $4,
        $5,
        $6,
        $7,
        now()
      from games game
      where game.id = $1
        and game.team_id = $2
        and game.our_score is null
        and game.opponent_score is null
      on conflict (game_id) do update set
        preferred_lineup_id = excluded.preferred_lineup_id,
        primary_emphasis = excluded.primary_emphasis,
        pace = excluded.pace,
        opponent_notes = excluded.opponent_notes,
        recorded_by_user_id = excluded.recorded_by_user_id,
        updated_at = excluded.updated_at
      returning game_id
      `,
      [
        gameId,
        teamId,
        preferredLineupId,
        primaryEmphasis,
        pace,
        opponentNotes,
        currentUser.id
      ]
    );

    if (!savedResult.rows[0]) {
      throw new Error("This game plan can no longer be edited.");
    }

    revalidatePath(`/teams/${teamId}`);
    return { status: "success", message: "Game plan context saved." };
  } catch (error) {
    return {
      status: "error",
      message:
        error instanceof Error ? error.message : "Game plan could not be saved."
    };
  }
}
