import { notFound } from "next/navigation";
import { TeamAnnouncementsView } from "@/components/announcements";
import { getCurrentUser } from "@/lib/current-user";
import { getTeamAnnouncementsData } from "@/lib/dashboard";

export const dynamic = "force-dynamic";

export default async function TeamAnnouncementsPage({
  params
}: {
  params: Promise<{ teamId: string }>;
}) {
  const { teamId } = await params;
  const currentUser = await getCurrentUser("coach");
  const data = await getTeamAnnouncementsData(currentUser.id, teamId);

  if (!data.dashboard.teams.some((team) => team.id === teamId)) {
    notFound();
  }

  return <TeamAnnouncementsView data={data} />;
}
