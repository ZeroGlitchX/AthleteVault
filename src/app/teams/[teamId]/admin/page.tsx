import { notFound } from "next/navigation";
import { TeamAdminOpsView } from "@/components/admin-ops";
import { TeamAccessRequired } from "@/components/team-access-required";
import { getCurrentUser } from "@/lib/current-user";
import { getTeamAdminOpsData, teamExists } from "@/lib/dashboard";

export const dynamic = "force-dynamic";

export default async function TeamAdminPage({
  params
}: {
  params: Promise<{ teamId: string }>;
}) {
  const { teamId } = await params;
  const currentUser = await getCurrentUser("admin");
  const [data, exists] = await Promise.all([
    getTeamAdminOpsData(currentUser.id, teamId),
    teamExists(teamId)
  ]);

  if (!exists) {
    notFound();
  }

  if (!data.dashboard.teams.some((team) => team.id === teamId) || !data.canManageSchedule) {
    return <TeamAccessRequired />;
  }

  return <TeamAdminOpsView data={data} />;
}
