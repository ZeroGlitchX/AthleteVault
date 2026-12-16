import { notFound } from "next/navigation";
import { LiveGameView } from "@/components/live-game";
import { getGameLiveSpectatorData } from "@/lib/dashboard";
import { getCurrentUser } from "@/lib/current-user";

export const dynamic = "force-dynamic";

export default async function LiveGamePage({
  params
}: {
  params: Promise<{ teamId: string; gameId: string }>;
}) {
  const { teamId, gameId } = await params;
  const currentUser = await getCurrentUser("spectator");
  const data = await getGameLiveSpectatorData(currentUser.id, teamId, gameId);

  if (!data.dashboard.teams.some((team) => team.id === teamId) || !data.game) {
    notFound();
  }

  if (!data.game.canUseLiveView) {
    notFound();
  }

  return (
    <LiveGameView
      awayPlayers={data.awayPlayers}
      correctionRequests={data.correctionRequests}
      dashboard={data.dashboard}
      equalPlayMinutes={data.equalPlayMinutes}
      game={data.game}
      opponentScore={data.opponentScore}
      periodInfo={data.periodInfo}
      players={data.players}
      recentEvents={data.recentEvents}
      teamScore={data.teamScore}
    />
  );
}
