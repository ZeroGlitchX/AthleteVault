import { ParentDashboardView } from "@/components/parent-dashboard";
import { getCurrentUser } from "@/lib/current-user";
import {
  getLeagueCompetitionData,
  getParentDashboardData
} from "@/lib/dashboard";

export const dynamic = "force-dynamic";

export default async function ParentPage({
  searchParams
}: {
  searchParams: Promise<{
    child?: string;
    inviteAccepted?: string;
    requestSubmitted?: string;
    section?: string;
  }>;
}) {
  const currentUser = await getCurrentUser("parent");
  const data = await getParentDashboardData(currentUser.id);
  const { child, inviteAccepted, requestSubmitted, section } = await searchParams;
  const selectedChild =
    data.children.find((linkedChild) => linkedChild.id === child) ??
    data.children[0] ??
    null;
  const activeSection =
    section === "announcements" ||
    section === "schedule" ||
    section === "standings"
      ? section
      : "home";
  const competitionData =
    activeSection === "standings" && selectedChild?.leagueId
      ? await getLeagueCompetitionData(currentUser.id, selectedChild.leagueId)
      : null;

  return (
    <ParentDashboardView
      competitionData={competitionData}
      data={data}
      inviteAccepted={inviteAccepted === "1"}
      requestSubmitted={requestSubmitted === "1"}
      selectedChildId={child}
      section={activeSection}
    />
  );
}
