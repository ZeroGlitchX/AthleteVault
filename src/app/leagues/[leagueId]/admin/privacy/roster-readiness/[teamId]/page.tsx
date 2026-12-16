import { notFound } from "next/navigation";
import { LeagueAccessRequired } from "@/components/league-access-required";
import { LeagueRosterReadinessDetail } from "@/components/league-roster-readiness-detail";
import { getCurrentUser } from "@/lib/current-user";
import { getLeagueRosterReadinessDetailData } from "@/lib/dashboard";

export const dynamic = "force-dynamic";

export default async function LeagueRosterReadinessDetailPage({
  params
}: {
  params: Promise<{ leagueId: string; teamId: string }>;
}) {
  const { leagueId, teamId } = await params;
  const currentUser = await getCurrentUser("admin");
  const data = await getLeagueRosterReadinessDetailData(
    currentUser.id,
    leagueId,
    teamId
  );

  if (!data.league) {
    notFound();
  }

  if (!data.canManageLeague) {
    return <LeagueAccessRequired />;
  }

  if (!data.team) {
    notFound();
  }

  return <LeagueRosterReadinessDetail data={data} />;
}
