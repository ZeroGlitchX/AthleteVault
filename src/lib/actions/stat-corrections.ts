"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import { query } from "@/lib/db";

type AccessRow = {
  id: string;
};

const correctionTypes = new Set([
  "minutes",
  "rebounds",
  "assists",
  "steals",
  "turnovers",
  "fouls",
  "plus_minus",
  "notes"
]);

const scoreDisputePattern =
  /\b(score|scoring|winner|win|loss|lost|standings?|result|points?|pts|basket|bucket|free throw|layup|three|3pt|two|2pt)\b/i;

async function assertCoachCanRequestCorrection(teamId: string, gameId: string, userId: string) {
  const result = await query<AccessRow>(
    `
    select g.id
    from games g
    where g.id = $2
      and g.team_id = $1
      and g.game_type = 'official'
      and g.starts_at < now()
      and exists (
        select 1
        from memberships m
        where m.user_id = $3
          and m.scope_type = 'team'
          and m.scope_id = g.team_id
          and m.role in ('team_head_coach', 'team_assistant_coach')
      )
    `,
    [teamId, gameId, userId]
  );

  if (!result.rows[0]) {
    throw new Error("Correction requests are only available to coaches after a game.");
  }
}

async function assertPlayerBelongsToTeam(teamId: string, playerId: string | null) {
  if (!playerId) {
    return;
  }

  const result = await query<AccessRow>(
    "select id from players where id = $1 and team_id = $2",
    [playerId, teamId]
  );

  if (!result.rows[0]) {
    throw new Error("Player is not available for this team.");
  }
}

export async function submitStatCorrectionRequest(formData: FormData) {
  const currentUser = await getCurrentUser("coach");
  const teamId = String(formData.get("teamId") ?? "");
  const gameId = String(formData.get("gameId") ?? "");
  const playerId = String(formData.get("playerId") ?? "") || null;
  const correctionType = String(formData.get("correctionType") ?? "");
  const requestedChange = String(formData.get("requestedChange") ?? "").trim();
  const rationale = String(formData.get("rationale") ?? "").trim() || null;

  if (!teamId || !gameId || !correctionTypes.has(correctionType)) {
    throw new Error("Correction request is not valid.");
  }

  if (requestedChange.length < 8) {
    throw new Error("Describe the requested stat correction before submitting.");
  }

  if (scoreDisputePattern.test(`${requestedChange} ${rationale ?? ""}`)) {
    throw new Error(
      "Player stat corrections cannot change score, points, winner, result, or standings."
    );
  }

  await assertCoachCanRequestCorrection(teamId, gameId, currentUser.id);
  await assertPlayerBelongsToTeam(teamId, playerId);

  await query(
    `
    insert into stat_correction_requests (
      id,
      game_id,
      team_id,
      player_id,
      requested_by_user_id,
      correction_type,
      requested_change,
      rationale
    )
    values ($1, $2, $3, $4, $5, $6, $7, $8)
    `,
    [
      `scr_${randomUUID()}`,
      gameId,
      teamId,
      playerId,
      currentUser.id,
      correctionType,
      requestedChange,
      rationale
    ]
  );

  revalidatePath(`/teams/${teamId}/games/${gameId}`);
  redirect(`/teams/${teamId}/games/${gameId}`);
}
