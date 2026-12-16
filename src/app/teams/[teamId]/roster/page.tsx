import { notFound } from "next/navigation";
import { RosterView } from "@/components/roster";
import { getTeamRosterData } from "@/lib/dashboard";
import { getCurrentUser } from "@/lib/current-user";

export const dynamic = "force-dynamic";

export default async function TeamRosterPage({
  params
}: {
  params: Promise<{ teamId: string }>;
}) {
  const { teamId } = await params;
  const currentUser = await getCurrentUser("coach");
  const { dashboard, players, canManageRoster, canUseRosterCsv } = await getTeamRosterData(
    currentUser.id,
    teamId,
    false,
    true
  );

  if (!dashboard.teams.some((team) => team.id === teamId)) {
    notFound();
  }

  // Coaches manage; a league admin viewing a team they don't coach sees it read-only.
  const readOnly = !dashboard.canAccessCoachingWorkspace;

  return (
    <RosterView
      canManageRoster={readOnly ? false : canManageRoster}
      canUseRosterCsv={readOnly ? false : canUseRosterCsv}
      canReadTeamWorkspace={readOnly}
      dashboard={dashboard}
      players={players}
    />
  );
}
