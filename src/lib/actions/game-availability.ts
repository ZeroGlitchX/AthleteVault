"use server";

import { revalidatePath } from "next/cache";
import { getCurrentUser } from "@/lib/current-user";
import { query } from "@/lib/db";
import { userCanManageGameAvailability } from "@/lib/dashboard";

export type GameAvailabilityState = {
  status: "idle" | "success" | "error";
  message: string;
};

const availabilityStatuses = new Set([
  "available",
  "limited",
  "uncertain",
  "out"
]);

export async function saveGameAvailability(
  _previousState: GameAvailabilityState,
  formData: FormData
): Promise<GameAvailabilityState> {
  const currentUser = await getCurrentUser("coach");

  try {
    const teamId = String(formData.get("teamId") ?? "");
    const gameId = String(formData.get("gameId") ?? "");
    const playerIds = formData.getAll("playerId").map(String);

    if (
      !teamId ||
      !gameId ||
      !playerIds.length ||
      new Set(playerIds).size !== playerIds.length
    ) {
      throw new Error("Choose a valid game roster before saving availability.");
    }

    if (!(await userCanManageGameAvailability(currentUser.id, teamId))) {
      throw new Error("You do not have permission to update game availability.");
    }

    const statuses = playerIds.map((playerId) =>
      String(formData.get(`status_${playerId}`) ?? "")
    );
    const notes = playerIds.map(
      (playerId) =>
        String(formData.get(`notes_${playerId}`) ?? "").trim() || null
    );

    if (statuses.some((status) => !availabilityStatuses.has(status))) {
      throw new Error("Choose a valid availability status for every player.");
    }

    if (notes.some((note) => (note?.length ?? 0) > 120)) {
      throw new Error("Availability notes must be 120 characters or fewer.");
    }

    const savedResult = await query<{ saved_count: string }>(
      `
      with input as (
        select *
        from unnest($3::text[], $4::text[], $5::text[])
          as availability(player_id, status, notes)
      ),
      valid_input as (
        select input.player_id, input.status, input.notes
        from input
        join players player
          on player.id = input.player_id
         and player.team_id = $2
         and player.roster_status = 'active'
        join games game
          on game.id = $1
         and game.team_id = $2
         and game.our_score is null
         and game.opponent_score is null
      ),
      upserted as (
        insert into game_player_availability (
          game_id,
          player_id,
          status,
          notes,
          recorded_by_user_id,
          recorded_at
        )
        select
          $1,
          valid_input.player_id,
          valid_input.status,
          valid_input.notes,
          $6,
          now()
        from valid_input
        where (select count(*) from valid_input) = (select count(*) from input)
        on conflict (game_id, player_id) do update set
          status = excluded.status,
          notes = excluded.notes,
          recorded_by_user_id = excluded.recorded_by_user_id,
          recorded_at = excluded.recorded_at
        returning player_id
      )
      select count(*)::text as saved_count from upserted
      `,
      [gameId, teamId, playerIds, statuses, notes, currentUser.id]
    );

    if (Number(savedResult.rows[0]?.saved_count ?? 0) !== playerIds.length) {
      throw new Error(
        "Availability could not be saved because the game or active roster changed."
      );
    }

    revalidatePath(`/teams/${teamId}`);
    return { status: "success", message: "Game availability saved." };
  } catch (error) {
    return {
      status: "error",
      message:
        error instanceof Error
          ? error.message
          : "Game availability could not be saved."
    };
  }
}
