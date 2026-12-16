import { notFound } from "next/navigation";
import { GameDetailView } from "@/components/game-detail";
import { getGameDetailData } from "@/lib/dashboard";
import { getCurrentUser } from "@/lib/current-user";

export const dynamic = "force-dynamic";

export default async function GameDetailPage({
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
    true,
    true
  );

  if (!data.dashboard.teams.some((team) => team.id === teamId) || !data.game) {
    notFound();
  }

  // Coaches of this team get the full coach chrome + score editing. Other admitted
  // viewers (e.g. a league admin overseeing a team they don't coach) see it
  // read-only — no team switcher, coach nav, or score edits.
  const readOnly = !data.dashboard.canAccessCoachingWorkspace;

  return (
    <GameDetailView
      boxScore={data.boxScore}
      correctionRequests={data.correctionRequests}
      dashboard={data.dashboard}
      game={data.game}
      readOnly={readOnly}
      scoreAuditEvents={data.scoreAuditEvents}
      summary={data.summary}
    />
  );
}
