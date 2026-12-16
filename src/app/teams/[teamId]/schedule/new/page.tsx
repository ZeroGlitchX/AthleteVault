import { notFound } from "next/navigation";
import { ScheduleGameAdminView } from "@/components/game-admin";
import { getCurrentUser } from "@/lib/current-user";
import { getScheduleAdminData } from "@/lib/dashboard";

export const dynamic = "force-dynamic";

export default async function NewScheduledEventPage({
  params
}: {
  params: Promise<{ teamId: string }>;
}) {
  const { teamId } = await params;
  const currentUser = await getCurrentUser("admin");
  const data = await getScheduleAdminData(currentUser.id, teamId);

  if (!data.dashboard.teams.some((team) => team.id === teamId) || !data.canManageSchedule) {
    notFound();
  }

  return <ScheduleGameAdminView data={data} />;
}
