"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import { getPool, query } from "@/lib/db";
import { userCanManageLeague } from "@/lib/dashboard";
import { assertLeagueWritable } from "@/lib/entitlement";

type LeagueGameRow = {
  id: string;
  team_id: string;
  league_id: string;
  stats_status: string;
};

const officialResultSourceTypes = new Set([
  "manual_entry",
  "paper_scoresheet",
  "uploaded_scoresheet_reference",
  "simple_scoreboard"
]);
const officialResultAttachmentTypes = new Set([
  "application/pdf",
  "image/jpeg",
  "image/png",
  "image/webp"
]);
const officialResultAttachmentMaxBytes = 5 * 1024 * 1024;

async function getReviewableLeagueGame(
  leagueId: string,
  teamId: string,
  gameId: string,
  expectedStatus: string
) {
  const currentUser = await getCurrentUser("admin");

  if (!leagueId || !teamId || !gameId) {
    throw new Error("Choose an official result before reviewing.");
  }

  if (!(await userCanManageLeague(currentUser.id, leagueId))) {
    throw new Error("Only league admins can review official results.");
  }
  await assertLeagueWritable(leagueId);

  const result = await query<LeagueGameRow>(
    `
    select
      g.id,
      g.team_id,
      t.league_id,
      g.stats_status
    from games g
    join teams t on t.id = g.team_id
    where g.id = $1
      and g.team_id = $2
      and t.league_id = $3
      and g.game_type = 'official'
      and g.stats_status = $4
      and g.our_score is not null
      and g.opponent_score is not null
    `,
    [gameId, teamId, leagueId, expectedStatus]
  );
  const game = result.rows[0];

  if (!game) {
    throw new Error("This game is not ready for that review action.");
  }

  return {
    currentUser,
    game
  };
}

export async function submitLeagueOfficialResult(formData: FormData) {
  const currentUser = await getCurrentUser("admin");
  const leagueId = String(formData.get("leagueId") ?? "");
  const teamId = String(formData.get("teamId") ?? "");
  const gameId = String(formData.get("gameId") ?? "");
  const homeScore = Number(String(formData.get("homeScore") ?? ""));
  const awayScore = Number(String(formData.get("awayScore") ?? ""));
  const sourceType = String(formData.get("sourceType") ?? "");
  const sourceNote = String(formData.get("sourceNote") ?? "").trim() || null;
  const sourceFileValue = formData.get("sourceFile");
  const sourceFile =
    sourceFileValue instanceof File && sourceFileValue.size > 0 ? sourceFileValue : null;
  const effectiveSourceType = sourceFile ? "uploaded_scoresheet_reference" : sourceType;

  if (
    !leagueId ||
    !teamId ||
    !gameId ||
    !Number.isInteger(homeScore) ||
    !Number.isInteger(awayScore) ||
    homeScore < 0 ||
    awayScore < 0 ||
    homeScore > 300 ||
    awayScore > 300 ||
    !officialResultSourceTypes.has(effectiveSourceType) ||
    (sourceNote?.length ?? 0) > 240
  ) {
    throw new Error("Enter valid final scores and a result source.");
  }

  if (
    sourceFile &&
    (!officialResultAttachmentTypes.has(sourceFile.type) ||
      sourceFile.size > officialResultAttachmentMaxBytes)
  ) {
    throw new Error("Attach a PDF, JPEG, PNG, or WebP scoresheet no larger than 5 MB.");
  }

  if (!(await userCanManageLeague(currentUser.id, leagueId))) {
    throw new Error("Only league admins can record official results.");
  }

  const client = await getPool().connect();

  try {
    await client.query("begin");

    const result = await client.query<{
      id: string;
      team_id: string;
      our_score: number;
      opponent_score: number;
    }>(
      `
      update games g
      set
        our_score = $4::integer,
        opponent_score = $5::integer,
        outcome = case
          when $4::integer > $5::integer then 'W'
          when $4::integer < $5::integer then 'L'
          else 'T'
        end,
        stats_status = 'submitted',
        stats_submitted_by_user_id = $6,
        stats_submitted_at = now()
      from teams t
      where g.id = $1
        and g.team_id = $2
        and t.id = g.team_id
        and t.league_id = $3
        and g.game_type = 'official'
        and g.starts_at < now()
        and g.stats_status = 'draft'
      returning g.id, g.team_id, g.our_score, g.opponent_score
      `,
      [gameId, teamId, leagueId, homeScore, awayScore, currentUser.id]
    );
    const game = result.rows[0];

    if (!game) {
      throw new Error("Only completed draft official games can receive a final result.");
    }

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
      values ($1, $2, 'recorded', $3, $4, $5, $6, $7)
      `,
      [
        game.id,
        game.team_id,
        currentUser.id,
        effectiveSourceType,
        sourceNote,
        game.our_score,
        game.opponent_score
      ]
    );

    if (sourceFile) {
      const fileData = Buffer.from(await sourceFile.arrayBuffer());
      const fileName = sanitizeAttachmentName(sourceFile.name);

      await client.query(
        `
        insert into official_result_attachments (
          id,
          league_id,
          team_id,
          game_id,
          uploaded_by_user_id,
          file_name,
          content_type,
          file_size,
          file_data
        )
        values ($1, $2, $3, $4, $5, $6, $7, $8, $9)
        `,
        [
          `ora_${randomUUID()}`,
          leagueId,
          teamId,
          gameId,
          currentUser.id,
          fileName,
          sourceFile.type,
          sourceFile.size,
          fileData
        ]
      );
    }

    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }

  revalidatePath(`/leagues/${leagueId}/admin`);
  revalidatePath(`/teams/${teamId}/games/${gameId}`);
  revalidatePath(`/teams/${teamId}/admin`);
  revalidatePath(`/teams/${teamId}/schedule`);
  redirect(`/leagues/${leagueId}/admin`);
}

function sanitizeAttachmentName(fileName: string) {
  const sanitized = fileName.replace(/[\r\n"]/g, "_").trim().slice(0, 180);
  return sanitized || "scoresheet";
}

export async function verifyLeagueSubmittedResult(formData: FormData) {
  const leagueId = String(formData.get("leagueId") ?? "");
  const teamId = String(formData.get("teamId") ?? "");
  const gameId = String(formData.get("gameId") ?? "");
  const { currentUser } = await getReviewableLeagueGame(leagueId, teamId, gameId, "submitted");

  await query(
    `
    with updated_game as (
      update games
      set
        stats_status = 'verified',
        stats_verified_by_user_id = $3,
        stats_verified_at = now()
      where id = $1
        and team_id = $2
        and stats_status = 'submitted'
      returning id, team_id, our_score, opponent_score
    )
    insert into official_result_audit_events (
      game_id,
      team_id,
      action_type,
      changed_by_user_id,
      our_score,
      opponent_score
    )
    select id, team_id, 'verified', $3, our_score, opponent_score
    from updated_game
    `,
    [gameId, teamId, currentUser.id]
  );

  revalidatePath(`/leagues/${leagueId}/admin`);
  revalidatePath(`/teams/${teamId}/games/${gameId}`);
  revalidatePath(`/teams/${teamId}/admin`);
  redirect(`/leagues/${leagueId}/admin`);
}

export async function lockLeagueVerifiedResult(formData: FormData) {
  const leagueId = String(formData.get("leagueId") ?? "");
  const teamId = String(formData.get("teamId") ?? "");
  const gameId = String(formData.get("gameId") ?? "");
  const { currentUser } = await getReviewableLeagueGame(leagueId, teamId, gameId, "verified");

  await query(
    `
    with updated_game as (
      update games
      set stats_status = 'locked'
      where id = $1
        and team_id = $2
        and stats_status = 'verified'
      returning id, team_id, our_score, opponent_score
    )
    insert into official_result_audit_events (
      game_id,
      team_id,
      action_type,
      changed_by_user_id,
      our_score,
      opponent_score
    )
    select id, team_id, 'locked', $3, our_score, opponent_score
    from updated_game
    `,
    [gameId, teamId, currentUser.id]
  );

  revalidatePath(`/leagues/${leagueId}/admin`);
  revalidatePath(`/teams/${teamId}/games/${gameId}`);
  revalidatePath(`/teams/${teamId}/admin`);
  redirect(`/leagues/${leagueId}/admin`);
}

export async function reviewLeagueStatCorrectionRequest(formData: FormData) {
  const currentUser = await getCurrentUser("admin");
  const leagueId = String(formData.get("leagueId") ?? "");
  const requestId = String(formData.get("requestId") ?? "");
  const status = String(formData.get("status") ?? "");
  const resolutionNote = String(formData.get("resolutionNote") ?? "").trim() || null;

  if (!leagueId || !requestId || !["approved", "rejected"].includes(status)) {
    throw new Error("Correction review is not valid.");
  }

  if (!(await userCanManageLeague(currentUser.id, leagueId))) {
    throw new Error("Only league admins can review official correction requests.");
  }

  const result = await query<{ game_id: string; team_id: string }>(
    `
    update stat_correction_requests scr
    set
      status = $3,
      reviewed_by_user_id = $4,
      reviewed_at = now(),
      resolution_note = $5
    from games g
    join teams t on t.id = g.team_id
    where scr.id = $1
      and scr.game_id = g.id
      and scr.team_id = g.team_id
      and t.league_id = $2
      and g.game_type = 'official'
      and g.stats_status in ('submitted', 'verified')
      and scr.status = 'pending'
    returning scr.game_id, scr.team_id
    `,
    [requestId, leagueId, status, currentUser.id, resolutionNote]
  );
  const correction = result.rows[0];

  if (!correction) {
    throw new Error("This correction request is not ready for league review.");
  }

  revalidatePath(`/leagues/${leagueId}/admin`);
  revalidatePath(`/teams/${correction.team_id}/games/${correction.game_id}`);
  revalidatePath(`/teams/${correction.team_id}/admin`);
  redirect(`/leagues/${leagueId}/admin`);
}
