"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import { query } from "@/lib/db";
import { userCanManageLeague } from "@/lib/dashboard";

type ParentPlayerRow = {
  player_id: string;
  team_id: string;
  league_id: string | null;
};

type ReviewRequestRow = {
  id: string;
  team_id: string;
  status: "submitted" | "in_review" | "completed" | "denied";
};

const requestTypes = new Set(["access", "deletion"]);
const reviewStatuses = new Set(["in_review", "completed", "denied"]);

export async function submitParentDataRequest(formData: FormData) {
  const currentUser = await getCurrentUser("parent");
  const playerId = String(formData.get("playerId") ?? "");
  const requestType = String(formData.get("requestType") ?? "");
  const requestNote = String(formData.get("requestNote") ?? "").trim() || null;

  if (
    !playerId ||
    !requestTypes.has(requestType) ||
    (requestNote?.length ?? 0) > 500
  ) {
    throw new Error("Choose a child and valid privacy request type.");
  }

  const playerResult = await query<ParentPlayerRow>(
    `
    select
      player.id as player_id,
      player.team_id,
      team.league_id
    from players player
    join teams team on team.id = player.team_id
    where player.id = $1
      and player.guardian_user_id = $2
      and exists (
        select 1
        from memberships membership
        where membership.user_id = $2
          and membership.scope_type = 'team'
          and membership.scope_id = player.team_id
          and membership.role = 'parent'
      )
    limit 1
    `,
    [playerId, currentUser.id]
  );
  const player = playerResult.rows[0];

  if (!player) {
    throw new Error("This child is not linked to your parent account.");
  }

  if (!player.league_id) {
    throw new Error("This request needs a league administrator, but the team has no league.");
  }

  try {
    await query(
      `
      insert into parent_data_requests (
        id,
        requested_by_user_id,
        player_id,
        team_id,
        league_id,
        request_type,
        request_note
      )
      values ($1, $2, $3, $4, $5, $6, $7)
      `,
      [
        `pdr_${randomUUID()}`,
        currentUser.id,
        player.player_id,
        player.team_id,
        player.league_id,
        requestType,
        requestNote
      ]
    );
  } catch (error) {
    if (isUniqueViolation(error)) {
      throw new Error("An active request of this type already exists for this child.");
    }

    throw error;
  }

  revalidatePath("/parent");
  revalidatePath(`/leagues/${player.league_id}/admin`);
  redirect("/parent?requestSubmitted=1");
}

export async function reviewParentDataRequest(formData: FormData) {
  const currentUser = await getCurrentUser("admin");
  const leagueId = String(formData.get("leagueId") ?? "");
  const requestId = String(formData.get("requestId") ?? "");
  const status = String(formData.get("status") ?? "");
  const resolutionNote = String(formData.get("resolutionNote") ?? "").trim() || null;

  if (
    !leagueId ||
    !requestId ||
    !reviewStatuses.has(status) ||
    (resolutionNote?.length ?? 0) > 500 ||
    (status === "denied" && !resolutionNote)
  ) {
    throw new Error("Enter a valid privacy-request review decision.");
  }

  if (!(await userCanManageLeague(currentUser.id, leagueId))) {
    throw new Error("Only league admins can review parent privacy requests.");
  }

  const requestResult = await query<ReviewRequestRow>(
    `
    update parent_data_requests request
    set
      status = $3,
      reviewed_by_user_id = $4,
      reviewed_at = now(),
      resolution_note = $5,
      completed_at = case when $3 = 'completed' then now() else null end
    where request.id = $1
      and request.league_id = $2
      and (
        (request.status = 'submitted' and $3 in ('in_review', 'completed', 'denied'))
        or (request.status = 'in_review' and $3 in ('completed', 'denied'))
      )
    returning request.id, request.team_id, request.status
    `,
    [requestId, leagueId, status, currentUser.id, resolutionNote]
  );
  const request = requestResult.rows[0];

  if (!request) {
    throw new Error("This privacy request is not ready for that review action.");
  }

  revalidatePath("/parent");
  revalidatePath(`/leagues/${leagueId}/admin`);
  revalidatePath(`/leagues/${leagueId}/admin/privacy`);
  revalidatePath(`/teams/${request.team_id}/admin`);
  redirect(`/leagues/${leagueId}/admin/privacy?openPrivacyRequest=${request.id}`);
}

function isUniqueViolation(error: unknown) {
  return (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    error.code === "23505"
  );
}
