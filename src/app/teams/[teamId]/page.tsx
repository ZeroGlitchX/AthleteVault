import { notFound } from "next/navigation";
import { CoachDashboard } from "@/components/dashboard";
import { getDashboardData } from "@/lib/dashboard";
import { getCurrentUser } from "@/lib/current-user";

export const dynamic = "force-dynamic";

export default async function TeamPage({
  params,
  searchParams
}: {
  params: Promise<{ teamId: string }>;
  searchParams: Promise<{ staffInviteAccepted?: string }>;
}) {
  const { teamId } = await params;
  const { staffInviteAccepted } = await searchParams;
  const currentUser = await getCurrentUser("coach");
  const dashboard = await getDashboardData(currentUser.id, teamId);

  if (!dashboard.teams.some((team) => team.id === teamId)) {
    notFound();
  }

  return (
    <CoachDashboard
      dashboard={dashboard}
      staffInviteAccepted={staffInviteAccepted === "1"}
    />
  );
}
