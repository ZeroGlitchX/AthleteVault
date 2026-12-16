"use server";

import { randomUUID } from "node:crypto";
import { revalidatePath } from "next/cache";
import { redirect } from "next/navigation";
import { z } from "zod";
import { getCurrentUser } from "@/lib/current-user";
import { getPool, query } from "@/lib/db";
import { userCanManageLeague } from "@/lib/dashboard";

type ImportGameRow = {
  id: string;
  team_id: string;
  opponent_team_id: string | null;
  league_id: string | null;
  game_type: string;
  stats_status: string;
  official_stat_source: string | null;
};

type ImportPlayerRow = {
  id: string;
  team_id: string;
};

const importRowSchema = z.object({
  playerId: z.string().trim().max(120).optional().nullable(),
  playerName: z.string().trim().min(1).max(120),
  teamSide: z.enum(["home", "away"]),
  minutes: z.string().optional().default(""),
  points: z.string().optional().default(""),
  freeThrows: z.string().optional().default(""),
  twoPointers: z.string().optional().default(""),
  threePointers: z.string().optional().default(""),
  rebounds: z.string().optional().default(""),
  assists: z.string().optional().default(""),
  steals: z.string().optional().default(""),
  turnovers: z.string().optional().default(""),
  fouls: z.string().optional().default(""),
  confidence: z.enum(["high", "medium", "low"]).optional().default("medium")
});

const importRowsSchema = z.array(importRowSchema).min(1).max(40);
const sourceTypes = new Set([
  "athletevault_scoresheet",
  "external_scoresheet",
  "manual_entry",
  "ocr"
]);

function photoImportPath(teamId: string, gameId: string) {
  return `/teams/${teamId}/games/${gameId}/photo-import`;
}

async function getManageableOfficialGame(teamId: string, gameId: string, userId: string) {
  const result = await query<ImportGameRow>(
    `
    select
      g.id,
      g.team_id,
      g.opponent_team_id,
      t.league_id,
      g.game_type,
      g.stats_status,
      g.official_stat_source
    from games g
    join teams t on t.id = g.team_id
    where g.id = $1
      and g.team_id = $2
    `,
    [gameId, teamId]
  );
  const game = result.rows[0];

  if (
    !game ||
    game.game_type !== "official" ||
    !game.league_id ||
    !(await userCanManageLeague(userId, game.league_id))
  ) {
    throw new Error("Only league admins can manage official scoresheet imports.");
  }

  if (game.stats_status === "locked") {
    throw new Error("Locked official records cannot accept an import batch.");
  }

  return game;
}

export async function saveStatImportBatch(formData: FormData) {
  const currentUser = await getCurrentUser("admin");
  const teamId = String(formData.get("teamId") ?? "");
  const gameId = String(formData.get("gameId") ?? "");
  const batchIdFromForm = String(formData.get("batchId") ?? "");
  const sourceType = String(formData.get("sourceType") ?? "manual_entry");
  const sourceFileName = String(formData.get("sourceFileName") ?? "").trim() || null;
  const rowsJson = String(formData.get("rowsJson") ?? "[]");

  if (!sourceTypes.has(sourceType)) {
    throw new Error("Choose a valid scoresheet source.");
  }

  const rows = importRowsSchema.parse(JSON.parse(rowsJson));
  const game = await getManageableOfficialGame(teamId, gameId, currentUser.id);
  const playerIds = rows.map((row) => row.playerId).filter((id): id is string => Boolean(id));
  const playerResult = playerIds.length
    ? await query<ImportPlayerRow>(
        `
        select id, team_id
        from players
        where id = any($1::text[])
          and roster_status = 'active'
          and team_id = any($2::text[])
        `,
        [playerIds, [game.team_id, game.opponent_team_id].filter(Boolean)]
      )
    : { rows: [] as ImportPlayerRow[] };
  const playersById = new Map(playerResult.rows.map((player) => [player.id, player]));

  if (playerIds.some((playerId) => !playersById.has(playerId))) {
    throw new Error("Every matched player must be on the registered home or away roster.");
  }

  const client = await getPool().connect();
  let batchId = batchIdFromForm;

  try {
    await client.query("begin");

    if (batchId) {
      const updated = await client.query<{ id: string }>(
        `
        update stat_import_batches
        set
          source_type = $4,
          source_file_name = $5,
          updated_at = now()
        where id = $1
          and game_id = $2
          and team_id = $3
          and status = 'draft'
        returning id
        `,
        [batchId, gameId, teamId, sourceType, sourceFileName]
      );

      if (!updated.rows[0]) {
        throw new Error("Only draft review batches can be updated.");
      }
    } else {
      const existing = await client.query<{ id: string }>(
        `
        select id
        from stat_import_batches
        where game_id = $1
          and team_id = $2
          and status = 'draft'
        limit 1
        `,
        [gameId, teamId]
      );

      batchId = existing.rows[0]?.id ?? `sib_${randomUUID()}`;

      if (existing.rows[0]) {
        await client.query(
          `
          update stat_import_batches
          set source_type = $2, source_file_name = $3, updated_at = now()
          where id = $1
          `,
          [batchId, sourceType, sourceFileName]
        );
      } else {
        await client.query(
          `
          insert into stat_import_batches (
            id, game_id, team_id, league_id, source_type, source_file_name, created_by_user_id
          )
          values ($1, $2, $3, $4, $5, $6, $7)
          `,
          [batchId, gameId, teamId, game.league_id, sourceType, sourceFileName, currentUser.id]
        );
      }
    }

    await client.query("delete from stat_import_rows where batch_id = $1", [batchId]);

    for (const [index, row] of rows.entries()) {
      const player = row.playerId ? playersById.get(row.playerId) : undefined;
      const teamSide = player
        ? player.team_id === game.team_id
          ? "home"
          : "away"
        : row.teamSide;
      const [freeThrowsMade, freeThrowsAttempted] = parseMadeAttempt(row.freeThrows, "Free throws");
      const [twoPointersMade, twoPointersAttempted] = parseMadeAttempt(row.twoPointers, "2PT");
      const [threePointersMade, threePointersAttempted] = parseMadeAttempt(row.threePointers, "3PT");

      await client.query(
        `
        insert into stat_import_rows (
          batch_id, player_id, roster_team_id, team_side, source_player_name,
          minutes, points, free_throws_made, free_throws_attempted,
          two_pointers_made, two_pointers_attempted,
          three_pointers_made, three_pointers_attempted,
          rebounds, assists, steals, turnovers, fouls, confidence, row_order
        )
        values (
          $1, $2, $3, $4, $5,
          $6, $7, $8, $9,
          $10, $11, $12, $13,
          $14, $15, $16, $17, $18, $19, $20
        )
        `,
        [
          batchId,
          row.playerId || null,
          player?.team_id ?? null,
          teamSide,
          row.playerName,
          parseOptionalInteger(row.minutes, "Minutes"),
          parseOptionalInteger(row.points, "Points"),
          freeThrowsMade,
          freeThrowsAttempted,
          twoPointersMade,
          twoPointersAttempted,
          threePointersMade,
          threePointersAttempted,
          parseOptionalInteger(row.rebounds, "Rebounds"),
          parseOptionalInteger(row.assists, "Assists"),
          parseOptionalInteger(row.steals, "Steals"),
          parseOptionalInteger(row.turnovers, "Turnovers"),
          parseOptionalInteger(row.fouls, "Fouls"),
          row.confidence,
          index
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

  revalidatePath(photoImportPath(teamId, gameId));
  redirect(`${photoImportPath(teamId, gameId)}?saved=1`);
}

export async function submitStatImportBatch(formData: FormData) {
  const currentUser = await getCurrentUser("admin");
  const teamId = String(formData.get("teamId") ?? "");
  const gameId = String(formData.get("gameId") ?? "");
  const batchId = String(formData.get("batchId") ?? "");
  const game = await getManageableOfficialGame(teamId, gameId, currentUser.id);

  if (!batchId) {
    throw new Error("Save a review batch before submitting it.");
  }

  if (
    game.official_stat_source === "live_scorekeeper" ||
    game.official_stat_source === "simple_scoreboard"
  ) {
    throw new Error("This game already uses a digital scorekeeper workflow.");
  }

  const events = await query<{ count: string }>(
    "select count(*)::text as count from stat_events where game_id = $1 and team_id = $2",
    [gameId, teamId]
  );

  if (Number(events.rows[0]?.count ?? 0) > 0) {
    throw new Error("This game already contains live stat events and cannot use scoresheet import.");
  }

  const rowState = await query<{ row_count: string; unmatched_count: string }>(
    `
    select
      count(*)::text as row_count,
      count(*) filter (where player_id is null)::text as unmatched_count
    from stat_import_rows
    where batch_id = $1
    `,
    [batchId]
  );

  if (Number(rowState.rows[0]?.row_count ?? 0) === 0) {
    throw new Error("A review batch needs player rows before submission.");
  }

  if (Number(rowState.rows[0]?.unmatched_count ?? 0) > 0) {
    throw new Error("Match all extracted rows to registered players before submission.");
  }

  const client = await getPool().connect();

  try {
    await client.query("begin");
    const sourceClaim = await client.query<{ id: string }>(
      `
      update games
      set official_stat_source = 'scoresheet_import'
      where id = $1
        and team_id = $2
        and (official_stat_source is null or official_stat_source = 'scoresheet_import')
      returning id
      `,
      [gameId, teamId]
    );

    if (!sourceClaim.rows[0]) {
      throw new Error("This game already uses live digital scorekeeper capture.");
    }

    const updated = await client.query<{ id: string }>(
      `
      update stat_import_batches
      set
        status = 'submitted',
        submitted_by_user_id = $4,
        submitted_at = now(),
        updated_at = now()
      where id = $1
        and game_id = $2
        and team_id = $3
        and status = 'draft'
      returning id
      `,
      [batchId, gameId, teamId, currentUser.id]
    );

    if (!updated.rows[0]) {
      throw new Error("Only a saved draft batch can be submitted.");
    }

    await client.query("commit");
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }

  revalidatePath(photoImportPath(teamId, gameId));
  revalidatePath(`/leagues/${game.league_id}/admin`);
  redirect(`${photoImportPath(teamId, gameId)}?submitted=1`);
}

export async function reviewStatImportBatch(formData: FormData) {
  const currentUser = await getCurrentUser("admin");
  const leagueId = String(formData.get("leagueId") ?? "");
  const batchId = String(formData.get("batchId") ?? "");
  const status = String(formData.get("status") ?? "");
  const reviewNote = String(formData.get("reviewNote") ?? "").trim() || null;

  if (!leagueId || !batchId || !["approved", "rejected"].includes(status)) {
    throw new Error("Import review is not valid.");
  }

  if (!(await userCanManageLeague(currentUser.id, leagueId))) {
    throw new Error("Only league admins can review scoresheet imports.");
  }

  const result = await query<{ game_id: string; team_id: string }>(
    `
    update stat_import_batches
    set
      status = $3,
      reviewed_by_user_id = $4,
      reviewed_at = now(),
      review_note = $5,
      updated_at = now()
    where id = $1
      and league_id = $2
      and status = 'submitted'
    returning game_id, team_id
    `,
    [batchId, leagueId, status, currentUser.id, reviewNote]
  );
  const batch = result.rows[0];

  if (!batch) {
    throw new Error("This import batch is not awaiting review.");
  }

  revalidatePath(`/leagues/${leagueId}/admin`);
  revalidatePath(photoImportPath(batch.team_id, batch.game_id));
  redirect(`/leagues/${leagueId}/admin`);
}

function parseOptionalInteger(value: string, label: string) {
  if (!value.trim()) {
    return null;
  }

  const number = Number(value);

  if (!Number.isInteger(number) || number < 0) {
    throw new Error(`${label} must be a non-negative whole number.`);
  }

  return number;
}

function parseMadeAttempt(value: string, label: string): [number | null, number | null] {
  if (!value.trim()) {
    return [null, null];
  }

  const match = value.trim().match(/^(\d+)\s*\/\s*(\d+)$/);

  if (!match) {
    throw new Error(`${label} must use made/attempted format, such as 3/5.`);
  }

  const made = Number(match[1]);
  const attempted = Number(match[2]);

  if (made > attempted) {
    throw new Error(`${label} makes cannot exceed attempts.`);
  }

  return [made, attempted];
}
