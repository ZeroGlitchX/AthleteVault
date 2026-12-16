import { notFound } from "next/navigation";
import { PregameSummary } from "@/components/pregame-summary";
import { getCurrentUser } from "@/lib/current-user";
import { getDashboardData } from "@/lib/dashboard";

export const dynamic = "force-dynamic";

export default async function PregameSummaryPage({
  params
}: {
  params: Promise<{ teamId: string }>;
}) {
  const { teamId } = await params;
  const currentUser = await getCurrentUser("coach");
  const dashboard = await getDashboardData(currentUser.id, teamId);

  if (!dashboard.teams.some((team) => team.id === teamId)) {
    notFound();
  }

  return <PregameSummary dashboard={dashboard} />;
}
