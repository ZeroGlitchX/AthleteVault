import { notFound } from "next/navigation";
import { ScheduleView } from "@/components/schedule";
import { getTeamScheduleData } from "@/lib/dashboard";
import { getCurrentUser } from "@/lib/current-user";

export const dynamic = "force-dynamic";

export default async function TeamSchedulePage({
  params
}: {
  params: Promise<{ teamId: string }>;
}) {
  const { teamId } = await params;
  const currentUser = await getCurrentUser("coach");
  const { dashboard, upcoming, past, canPostAnnouncements, canRecordAttendance } = await getTeamScheduleData(
    currentUser.id,
    teamId,
    true
  );

  if (!dashboard.teams.some((team) => team.id === teamId)) {
    notFound();
  }

  // Coaches manage; a league admin viewing a team they don't coach sees it read-only.
  const readOnly = !dashboard.canAccessCoachingWorkspace;

  return (
    <ScheduleView
      canPostAnnouncements={readOnly ? false : canPostAnnouncements}
      canRecordAttendance={readOnly ? false : canRecordAttendance}
      canReadTeamWorkspace={readOnly}
      dashboard={dashboard}
      past={past}
      upcoming={upcoming}
    />
  );
}
