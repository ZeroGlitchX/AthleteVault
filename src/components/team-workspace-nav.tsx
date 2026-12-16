import {
  WorkspaceSectionNav,
  type WorkspaceNavItem
} from "@/components/workspace-section-nav";

export type TeamWorkspaceSection =
  | "announcements"
  | "overview"
  | "pregame"
  | "roster"
  | "schedule"
  | "team-ops";

export function TeamWorkspaceNav({
  activeSection,
  canAccessCoachingWorkspace = true,
  canReadTeamWorkspace = false,
  canManageLeagueOperations = false,
  canManageTeamOperations = false,
  extraItems = [],
  gameId,
  leagueId,
  teamId
}: {
  activeSection: string;
  canAccessCoachingWorkspace?: boolean;
  canReadTeamWorkspace?: boolean;
  canManageLeagueOperations?: boolean;
  canManageTeamOperations?: boolean;
  extraItems?: WorkspaceNavItem[];
  gameId?: string | null;
  leagueId?: string | null;
  teamId: string;
}) {
  const items: WorkspaceNavItem[] = canAccessCoachingWorkspace
    ? [
        {
          key: "overview",
          label: "Coach View",
          href: `/teams/${teamId}`,
          icon: "overview",
          title: "Coach Dashboard"
        },
        {
          key: "roster",
          label: "Roster",
          href: `/teams/${teamId}/roster`,
          icon: "roster"
        },
        {
          key: "pregame",
          label: "Pre-Game",
          href: `/teams/${teamId}/pregame`,
          icon: "game",
          title: "Pre-Game Summary"
        },
        {
          key: "game",
          label: "Game",
          // Always present so the tab doesn't appear/disappear per team. Deep-links
          // to the current game when there is one; otherwise the /games landing
          // shows a stable "no games yet" state.
          href: gameId ? `/teams/${teamId}/games/${gameId}` : `/teams/${teamId}/games`,
          icon: "game",
          title: "Game Detail"
        },
        {
          key: "schedule",
          label: "Schedule",
          href: `/teams/${teamId}/schedule`,
          icon: "schedule"
        },
        {
          key: "announcements",
          label: "News",
          href: `/teams/${teamId}/announcements`,
          icon: "announcements",
          title: "Announcements"
        }
      ]
    : canReadTeamWorkspace
      ? [
          {
            key: "roster",
            label: "Roster",
            href: `/teams/${teamId}/roster`,
            icon: "roster"
          },
          {
            key: "game",
            label: "Game",
            href: gameId ? `/teams/${teamId}/games/${gameId}` : `/teams/${teamId}/games`,
            icon: "game",
            title: "Game Detail"
          },
          {
            key: "schedule",
            label: "Schedule",
            href: `/teams/${teamId}/schedule`,
            icon: "schedule"
          }
        ]
      : [];

  items.push(...extraItems);

  if (leagueId) {
    items.push({
      key: "standings",
      label: "Standings",
      href: `/leagues/${leagueId}/standings?team=${encodeURIComponent(teamId)}`,
      icon: "standings",
      title: "League Standings & Postseason"
    });
  }

  if (canManageTeamOperations) {
    items.push({
      key: "team-ops",
      label: "Manage",
      href: `/teams/${teamId}/admin`,
      icon: "settings",
      title: "Team Management"
    });
  }

  if (leagueId && canManageLeagueOperations) {
    items.push({
      key: "league-ops",
      label: "League Ops",
      href: `/leagues/${leagueId}/admin`,
      icon: "league"
    });
  }

  return (
    <WorkspaceSectionNav
      activeKey={activeSection}
      ariaLabel="Team workspace sections"
      items={items}
    />
  );
}
