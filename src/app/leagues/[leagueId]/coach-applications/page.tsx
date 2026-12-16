import { notFound } from "next/navigation";
import { CoachApplicationsReviewView } from "@/components/coach-applications-review";
import { LeagueAccessRequired } from "@/components/league-access-required";
import { getCoachApplicationsForReview } from "@/lib/coach-applications";
import { getCurrentUser } from "@/lib/current-user";

export const dynamic = "force-dynamic";

export default async function CoachApplicationsPage({
  params
}: {
  params: Promise<{ leagueId: string }>;
}) {
  const { leagueId } = await params;
  const currentUser = await getCurrentUser("admin");
  const data = await getCoachApplicationsForReview(currentUser.id, leagueId);

  if (!data.league) {
    notFound();
  }

  if (!data.canManage) {
    return <LeagueAccessRequired />;
  }

  return <CoachApplicationsReviewView data={{ ...data, league: data.league }} leagueId={leagueId} />;
}
