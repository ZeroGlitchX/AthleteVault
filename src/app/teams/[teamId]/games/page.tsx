import { notFound, redirect } from "next/navigation";
import { TeamGamesEmpty } from "@/components/team-games-empty";
import { getCurrentUser } from "@/lib/current-user";
import { getDashboardData, userCanCoachTeam } from "@/lib/dashboard";

export const dynamic = "force-dynamic";

export default async function TeamGamesPage({
  params
}: {
  params: Promise<{ teamId: string }>;
}) {
  const { teamId } = await params;
  const currentUser = await getCurrentUser("coach");
  // League admins (non-coaches) get read-only oversight of a team's games too.
  const viewerIsCoach = await userCanCoachTeam(currentUser.id, teamId);
  const dashboard = await getDashboardData(currentUser.id, teamId, undefined, !viewerIsCoach);

  if (!dashboard.teams.some((team) => team.id === teamId)) {
    notFound();
  }

  // The "Game" tab always points here. Jump to the team's current game when there
  // is one (next upcoming, else most recent); otherwise show a stable empty state
  // instead of hiding the tab.
  if (dashboard.spotlight.gameId) {
    redirect(`/teams/${teamId}/games/${dashboard.spotlight.gameId}`);
  }

  return <TeamGamesEmpty canReadTeamWorkspace={!viewerIsCoach} dashboard={dashboard} />;
}
