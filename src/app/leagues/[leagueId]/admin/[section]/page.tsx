import { notFound } from "next/navigation";
import { LeagueAccessRequired } from "@/components/league-access-required";
import {
  isLeagueOpsSection,
  LeagueAdminOpsView
} from "@/components/league-admin-ops";
import { getCurrentUser } from "@/lib/current-user";
import { getLeagueAdminOpsData } from "@/lib/dashboard";
import { EntitlementLockedScreen } from "@/components/league-entitlement-panel";
import { getLeagueEntitlement } from "@/lib/entitlement";

export const dynamic = "force-dynamic";

export default async function LeagueAdminSectionPage({
  params,
  searchParams
}: {
  params: Promise<{ leagueId: string; section: string }>;
  searchParams: Promise<{ openPrivacyRequest?: string }>;
}) {
  const { leagueId, section } = await params;
  const { openPrivacyRequest } = await searchParams;

  if (!isLeagueOpsSection(section) || section === "overview") {
    notFound();
  }

  const currentUser = await getCurrentUser("admin");
  const data = await getLeagueAdminOpsData(currentUser.id, leagueId);

  if (!data.league) {
    notFound();
  }

  if (!data.canManageLeague) {
    return <LeagueAccessRequired />;
  }

  const entitlement = await getLeagueEntitlement(leagueId);
  if (entitlement && entitlement.state === "locked") {
    return (
      <EntitlementLockedScreen
        entitlement={entitlement}
        leagueId={leagueId}
        leagueName={data.league.name}
      />
    );
  }

  return (
    <LeagueAdminOpsView
      data={data}
      entitlement={entitlement}
      section={section}
      uiState={{ openPrivacyRequestId: openPrivacyRequest }}
    />
  );
}
