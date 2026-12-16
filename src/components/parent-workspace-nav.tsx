import { WorkspaceSectionNav } from "@/components/workspace-section-nav";

export type ParentWorkspaceSection =
  | "announcements"
  | "home"
  | "schedule"
  | "standings";

export function ParentWorkspaceNav({
  activeSection,
  childId,
  leagueId
}: {
  activeSection: ParentWorkspaceSection;
  childId?: string | null;
  leagueId?: string | null;
}) {
  const childQuery = childId ? `&child=${encodeURIComponent(childId)}` : "";

  return (
    <WorkspaceSectionNav
      activeKey={activeSection}
      ariaLabel="Parent portal sections"
      items={[
        {
          key: "home",
          label: "Parent Home",
          href: `/parent?section=home${childQuery}`,
          icon: "overview"
        },
        {
          key: "announcements",
          label: "News",
          href: `/parent?section=announcements${childQuery}`,
          icon: "announcements",
          title: "Team and League Announcements"
        },
        {
          key: "schedule",
          label: "Schedule",
          href: `/parent?section=schedule${childQuery}`,
          icon: "schedule"
        },
        {
          key: "standings",
          label: "Standings",
          href: leagueId ? `/parent?section=standings${childQuery}` : undefined,
          icon: "standings",
          disabled: !leagueId,
          title: leagueId ? "League Standings & Postseason" : "No league is linked"
        },
        {
          key: "chat",
          label: "Chat Soon",
          icon: "chat",
          disabled: true,
          title: "Parent and coach chat is planned for a later release"
        }
      ]}
    />
  );
}
