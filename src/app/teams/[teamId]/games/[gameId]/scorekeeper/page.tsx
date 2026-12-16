import { notFound } from "next/navigation";
import { ScorekeeperView } from "@/components/scorekeeper";
import { SimpleScoreboardView } from "@/components/simple-scoreboard";
import {
  getGameScorekeeperCaptureData,
  getSimpleScoreboardData
} from "@/lib/dashboard";
import { getCurrentUser } from "@/lib/current-user";

export const dynamic = "force-dynamic";

export default async function ScorekeeperPage({
  params,
  searchParams
}: {
  params: Promise<{ teamId: string; gameId: string }>;
  searchParams: Promise<{ mode?: string; player?: string; side?: string }>;
}) {
  const { teamId, gameId } = await params;
  const { mode, player, side } = await searchParams;
  const currentUser = await getCurrentUser("scorekeeper");
  const useFullStats = mode === "full";

  if (useFullStats) {
    const data = await getGameScorekeeperCaptureData(
      currentUser.id,
      teamId,
      gameId
    );

    if (!data.dashboard.teams.some((team) => team.id === teamId) || !data.game) {
      notFound();
    }

    return (
      <ScorekeeperView
        awayPlayers={data.awayPlayers}
        correctionRequests={data.correctionRequests}
        dashboard={data.dashboard}
        equalPlayMinutes={data.equalPlayMinutes}
        game={data.game}
        opponentScore={data.opponentScore}
        periodInfo={data.periodInfo}
        players={data.players}
        recentEvents={data.recentEvents}
        selectedPlayerId={player ?? null}
        selectedSide={side === "away" ? "away" : "home"}
        teamScore={data.teamScore}
      />
    );
  }

  const data = await getSimpleScoreboardData(currentUser.id, teamId, gameId);

  if (!data.dashboard.teams.some((team) => team.id === teamId) || !data.game) {
    notFound();
  }

  return <SimpleScoreboardView data={{ ...data, game: data.game }} />;
}
