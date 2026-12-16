import { notFound } from "next/navigation";
import { PlayerDetailView } from "@/components/player-detail";
import { getPlayerDetailData } from "@/lib/dashboard";
import { getCurrentUser } from "@/lib/current-user";

export const dynamic = "force-dynamic";

export default async function PlayerDetailPage({
  params
}: {
  params: Promise<{ teamId: string; playerId: string }>;
}) {
  const { teamId, playerId } = await params;
  const currentUser = await getCurrentUser("coach");
  const data = await getPlayerDetailData(currentUser.id, teamId, playerId);

  if (!data.dashboard.teams.some((team) => team.id === teamId) || !data.player) {
    notFound();
  }

  return (
    <PlayerDetailView
      dashboard={data.dashboard}
      gameLogs={data.gameLogs}
      player={data.player}
      summary={data.summary}
    />
  );
}
