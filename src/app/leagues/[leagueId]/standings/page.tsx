import { notFound } from "next/navigation";
import { LeagueAccessRequired } from "@/components/league-access-required";
import { LeagueCompetitionView } from "@/components/league-competition-view";
import { getCurrentUser } from "@/lib/current-user";
import {
  getDashboardData,
  getLeagueCompetitionData,
  userCanCoachTeam
} from "@/lib/dashboard";

export const dynamic = "force-dynamic";

export default async function LeagueStandingsPage({
  params,
  searchParams
}: {
  params: Promise<{ leagueId: string }>;
  searchParams: Promise<{ team?: string }>;
}) {
  const { leagueId } = await params;
  const { team: requestedTeamId } = await searchParams;
  const currentUser = await getCurrentUser("spectator");
  const [data, canUseRequestedTeam] = await Promise.all([
    getLeagueCompetitionData(currentUser.id, leagueId),
    requestedTeamId ? userCanCoachTeam(currentUser.id, requestedTeamId) : false
  ]);

  if (!data.league) {
    notFound();
  }

  if (!data.canViewLeague) {
    return <LeagueAccessRequired />;
  }

  const preferredTeamId =
    requestedTeamId &&
    canUseRequestedTeam &&
    data.teams.some((team) => team.id === requestedTeamId)
      ? requestedTeamId
      : null;
  const teamDashboard = preferredTeamId
    ? await getDashboardData(currentUser.id, preferredTeamId)
    : null;

  return (
    <LeagueCompetitionView
      data={data}
      preferredTeamId={preferredTeamId}
      teamDashboard={teamDashboard}
    />
  );
}
