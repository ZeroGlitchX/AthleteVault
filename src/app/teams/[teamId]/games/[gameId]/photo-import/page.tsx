import { notFound } from "next/navigation";
import { PhotoImportPrototype } from "@/components/photo-import";
import { getCurrentUser } from "@/lib/current-user";
import { getGameDetailData } from "@/lib/dashboard";
import { query } from "@/lib/db";

type PlayerRow = {
  player_id: string;
  player_name: string;
  jersey: number | null;
  position: string | null;
  team_side: "home" | "away";
  team_name: string;
};

type BatchRow = {
  id: string;
  source_type: string;
  source_file_name: string | null;
  status: string;
  review_note: string | null;
};

type ImportRow = {
  id: string;
  player_id: string | null;
  source_player_name: string;
  team_side: "home" | "away";
  minutes: number | null;
  points: number | null;
  free_throws_made: number | null;
  free_throws_attempted: number | null;
  two_pointers_made: number | null;
  two_pointers_attempted: number | null;
  three_pointers_made: number | null;
  three_pointers_attempted: number | null;
  rebounds: number | null;
  assists: number | null;
  steals: number | null;
  turnovers: number | null;
  fouls: number | null;
  confidence: string;
};

export const dynamic = "force-dynamic";

export default async function GamePhotoImportPage({
  params
}: {
  params: Promise<{ teamId: string; gameId: string }>;
}) {
  const { teamId, gameId } = await params;
  const currentUser = await getCurrentUser("admin");
  const data = await getGameDetailData(
    currentUser.id,
    teamId,
    gameId,
    undefined,
    true
  );

  if (!data.dashboard.teams.some((team) => team.id === teamId) || !data.game) {
    notFound();
  }

  const [playersResult, batchResult] = await Promise.all([
    query<PlayerRow>(
      `
      select
        p.id as player_id,
        p.name as player_name,
        p.jersey,
        p.position,
        case when p.team_id = $1 then 'home' else 'away' end as team_side,
        t.name as team_name
      from players p
      join teams t on t.id = p.team_id
      where (
          p.team_id = $1
          or ($2::text is not null and p.team_id = $2)
        )
        and p.roster_status = 'active'
      order by
        case when p.team_id = $1 then 0 else 1 end,
        p.jersey nulls last,
        p.name
      `,
      [teamId, data.game.opponentTeamId]
    ),
    query<BatchRow>(
      `
      select id, source_type, source_file_name, status, review_note
      from stat_import_batches
      where game_id = $1
        and team_id = $2
      order by
        case status
          when 'draft' then 0
          when 'submitted' then 1
          when 'approved' then 2
          else 3
        end,
        updated_at desc
      limit 1
      `,
      [gameId, teamId]
    )
  ]);
  const batch = batchResult.rows[0] ?? null;
  const rowsResult = batch
    ? await query<ImportRow>(
        `
        select
          id::text,
          player_id,
          source_player_name,
          team_side,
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
          confidence
        from stat_import_rows
        where batch_id = $1
        order by row_order, id
        `,
        [batch.id]
      )
    : { rows: [] as ImportRow[] };

  return (
    <PhotoImportPrototype
      dashboard={data.dashboard}
      game={data.game}
      initialBatch={batch
        ? {
            id: batch.id,
            sourceType: batch.source_type,
            sourceFileName: batch.source_file_name,
            status: batch.status,
            reviewNote: batch.review_note,
            rows: rowsResult.rows.map((row) => ({
              id: row.id,
              playerId: row.player_id ?? "",
              playerName: row.source_player_name,
              teamSide: row.team_side,
              minutes: statValue(row.minutes),
              points: statValue(row.points),
              freeThrows: shootingValue(row.free_throws_made, row.free_throws_attempted),
              twoPointers: shootingValue(row.two_pointers_made, row.two_pointers_attempted),
              threePointers: shootingValue(row.three_pointers_made, row.three_pointers_attempted),
              rebounds: statValue(row.rebounds),
              assists: statValue(row.assists),
              steals: statValue(row.steals),
              turnovers: statValue(row.turnovers),
              fouls: statValue(row.fouls),
              confidence: row.confidence
            }))
          }
        : null}
      players={playersResult.rows.map((player) => ({
        playerId: player.player_id,
        playerName: player.player_name,
        jersey: player.jersey,
        position: player.position,
        teamSide: player.team_side,
        teamName: player.team_name
      }))}
    />
  );
}

function statValue(value: number | null) {
  return value === null ? "" : String(value);
}

function shootingValue(made: number | null, attempted: number | null) {
  return made === null || attempted === null ? "" : `${made}/${attempted}`;
}
