import Link from "next/link";
import { AccountActions } from "@/components/account-actions";
import { TeamSwitcher } from "@/components/team-switcher";
import { TeamWorkspaceNav } from "@/components/team-workspace-nav";
import { AppHeaderBrand } from "@/components/app-header-brand";
import type { DashboardData } from "@/lib/dashboard";

// Stable "Game" tab destination for a team with no games yet. The tab is always
// shown (so it doesn't appear/disappear per team); with a game it deep-links to
// the current game, and without one it lands here.
export function TeamGamesEmpty({
  canReadTeamWorkspace = false,
  dashboard
}: {
  canReadTeamWorkspace?: boolean;
  dashboard: DashboardData;
}) {
  const team = dashboard.activeTeam;
  if (!team) {
    return null;
  }

  return (
    <main className="min-h-screen bg-[#eef2f7] text-vault-ink">
      <header className="border-b border-white/10 bg-vault-night px-6 py-4 text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <AppHeaderBrand leagueNames={[team.leagueName]} workspace="Coach Workspace" />
          <AccountActions context="Games" />
        </div>
      </header>

      <section className="mx-auto grid max-w-[1600px] gap-5 px-4 py-6 sm:px-6">
        <TeamSwitcher activeTeamId={team.id} destination="game" teams={dashboard.teams} />

        <TeamWorkspaceNav
          activeSection="game"
          canAccessCoachingWorkspace={dashboard.canAccessCoachingWorkspace}
          canReadTeamWorkspace={canReadTeamWorkspace}
          canManageLeagueOperations={dashboard.canManageLeagueOperations}
          canManageTeamOperations={dashboard.canManageTeamOperations}
          gameId={dashboard.spotlight.gameId}
          leagueId={team.leagueId}
          teamId={team.id}
        />

        <article className="rounded-panel border border-slate-200 bg-white p-8 text-center shadow-sm">
          <div className="text-xs font-black uppercase tracking-wide text-vault-red">
            Game
          </div>
          <h1 className="mt-2 text-2xl font-black">No games scheduled yet</h1>
          <p className="mx-auto mt-3 max-w-xl text-sm font-bold leading-6 text-slate-500">
            Once {team.name} has a game, this tab opens the current one — next up if
            there&apos;s an upcoming game, otherwise the most recent result. Official
            games are scheduled by your league; scrimmages can be added in Team
            Management.
          </p>
          <div className="mt-5 flex flex-wrap justify-center gap-3">
            <Link
              className="inline-flex min-h-10 items-center rounded-md bg-vault-night px-4 text-sm font-black text-white transition hover:bg-black"
              href={`/teams/${team.id}/schedule`}
            >
              View Schedule
            </Link>
            {dashboard.canManageTeamOperations ? (
              <Link
                className="inline-flex min-h-10 items-center rounded-md border border-slate-200 bg-white px-4 text-sm font-black text-vault-ink transition hover:border-vault-red hover:text-vault-red"
                href={`/teams/${team.id}/admin`}
              >
                Team Management
              </Link>
            ) : null}
          </div>
        </article>
      </section>
    </main>
  );
}
