import { notFound } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import { getGameDetailData, normalizeLeagueRules, type LeagueOpsRules } from "@/lib/dashboard";
import { APP_TIME_ZONE } from "@/lib/datetime";
import { query } from "@/lib/db";
import { buildScoresheetPdf } from "@/lib/pdf/scoresheet";

export const dynamic = "force-dynamic";

type PlayerRow = {
  player_id: string;
  player_name: string;
  jersey: number | null;
  position: string | null;
};

type LeagueRulesRow = {
  league_name: string | null;
  rules: Record<string, unknown> | null;
};

// PDF twin of the printable scoresheet page: same auth, same data, laid out
// server-side so mobile browsers print it without injected headers/footers.
export async function GET(
  _request: Request,
  { params }: { params: Promise<{ teamId: string; gameId: string }> }
) {
  const { teamId, gameId } = await params;
  const currentUser = await getCurrentUser("spectator");
  const data = await getGameDetailData(
    currentUser.id,
    teamId,
    gameId,
    ["team_head_coach", "team_assistant_coach", "game_scorekeeper"],
    true
  );

  if (!data.dashboard.teams.some((team) => team.id === teamId) || !data.game) {
    notFound();
  }
  const game = data.game;

  const [homePlayersResult, awayPlayersResult, leagueRulesResult] = await Promise.all([
    query<PlayerRow>(
      `
      select id as player_id, name as player_name, jersey, position
      from players
      where team_id = $1 and roster_status = 'active'
      order by jersey nulls last, name
      `,
      [teamId]
    ),
    game.opponentTeamId
      ? query<PlayerRow>(
          `
          select id as player_id, name as player_name, jersey, position
          from players
          where team_id = $1 and roster_status = 'active'
          order by jersey nulls last, name
          `,
          [game.opponentTeamId]
        )
      : Promise.resolve({ rows: [] as PlayerRow[] }),
    query<LeagueRulesRow>(
      `
      select league.name as league_name, league.rules
      from teams team
      left join leagues league on league.id = team.league_id
      where team.id = $1
      `,
      [teamId]
    )
  ]);
  const leagueRow = leagueRulesResult.rows[0];
  const rules = leagueRow ? normalizeLeagueRules(leagueRow.rules) : null;
  const homeName = data.dashboard.activeTeam?.name ?? "Home";

  const pdf = await buildScoresheetPdf({
    gameId: game.id,
    homeName,
    awayName: game.opponent,
    homeSeed: game.homeSeed,
    awaySeed: game.awaySeed,
    leagueName: leagueRow?.league_name ?? null,
    stageLabel: game.postseasonLabel ?? formatStage(game.competitionStage),
    dateLabel: formatDateTime(game.startsAt),
    location: game.location ?? "Location TBD",
    periodLabels: buildPeriodLabels(rules),
    rules: rules
      ? {
          format: formatRuleFormat(rules),
          fouls: `${rules.maxFouls} max`,
          equalPlay: formatEqualPlay(rules),
          shotClock: rules.shotClock ? `${rules.shotClock}s` : "None",
          notes: rules.notes ?? null
        }
      : null,
    homePlayers: homePlayersResult.rows.map((player) => ({
      jersey: player.jersey,
      name: player.player_name,
      position: player.position
    })),
    awayPlayers: awayPlayersResult.rows.map((player) => ({
      jersey: player.jersey,
      name: player.player_name,
      position: player.position
    }))
  });

  return new Response(Buffer.from(pdf), {
    headers: {
      "Content-Type": "application/pdf",
      "Content-Disposition": `inline; filename="scoresheet-${slug(game.opponent)}-${game.startsAt.slice(0, 10)}.pdf"`,
      "Cache-Control": "private, no-store"
    }
  });
}

function slug(value: string) {
  return value.toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-+|-+$/g, "") || "game";
}

// Presentation helpers mirrored from the HTML scoresheet component.
function buildPeriodLabels(rules: LeagueOpsRules | null) {
  const periodType = rules?.periodType ?? "quarters";
  const periodCount = Math.max(1, Math.min(rules?.periodCount ?? 4, 8));
  const prefix = periodType === "halves" ? "H" : "Q";
  return Array.from({ length: periodCount }, (_, index) => `${prefix}${index + 1}`);
}

function formatRuleFormat(rules: LeagueOpsRules) {
  const periodName = rules.periodType === "halves" ? "halves" : "quarters";
  const length = rules.periodLengthMin ? ` - ${rules.periodLengthMin} min` : "";
  return `${rules.periodCount} ${periodName}${length}`;
}

function formatEqualPlay(rules: LeagueOpsRules) {
  if (rules.equalPlayMode === "minutes" && rules.equalPlayMinutes) {
    return `${rules.equalPlayMinutes} min`;
  }
  if (rules.equalPlayMode === "halves") {
    return "Equal halves";
  }
  return "None";
}

function formatStage(stage: string) {
  return stage
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: APP_TIME_ZONE
  }).format(new Date(value));
}
