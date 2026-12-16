import { notFound } from "next/navigation";
import { PrintableScoresheet } from "@/components/scoresheet";
import { getCurrentUser } from "@/lib/current-user";
import { getGameDetailData, normalizeLeagueRules } from "@/lib/dashboard";
import { query } from "@/lib/db";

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

export const dynamic = "force-dynamic";

export default async function GameScoresheetPage({
  params
}: {
  params: Promise<{ teamId: string; gameId: string }>;
}) {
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

  const [homePlayersResult, awayPlayersResult, leagueRulesResult] = await Promise.all([
    query<PlayerRow>(
      `
      select
        id as player_id,
        name as player_name,
        jersey,
        position
      from players
      where team_id = $1
        and roster_status = 'active'
      order by jersey nulls last, name
      `,
      [teamId]
    ),
    data.game.opponentTeamId
      ? query<PlayerRow>(
          `
          select
            id as player_id,
            name as player_name,
            jersey,
            position
          from players
          where team_id = $1
            and roster_status = 'active'
          order by jersey nulls last, name
          `,
          [data.game.opponentTeamId]
        )
      : Promise.resolve({ rows: [] as PlayerRow[] }),
    query<LeagueRulesRow>(
      `
      select
        league.name as league_name,
        league.rules
      from teams team
      left join leagues league on league.id = team.league_id
      where team.id = $1
      `,
      [teamId]
    )
  ]);
  const leagueRules = leagueRulesResult.rows[0];

  return (
    <PrintableScoresheet
      dashboard={data.dashboard}
      game={data.game}
      awayPlayers={awayPlayersResult.rows.map((player) => ({
        playerId: player.player_id,
        playerName: player.player_name,
        jersey: player.jersey,
        position: player.position
      }))}
      homePlayers={homePlayersResult.rows.map((player) => ({
        playerId: player.player_id,
        playerName: player.player_name,
        jersey: player.jersey,
        position: player.position
      }))}
      leagueName={leagueRules?.league_name ?? null}
      leagueRules={leagueRules ? normalizeLeagueRules(leagueRules.rules) : null}
    />
  );
}
