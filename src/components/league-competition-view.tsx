import { AccountActions } from "@/components/account-actions";
import { LeagueCompetitionCenter } from "@/components/league-competition-center";
import { TeamSwitcher } from "@/components/team-switcher";
import { TeamWorkspaceNav } from "@/components/team-workspace-nav";
import { AppHeaderBrand } from "@/components/app-header-brand";
import type { DashboardData, LeagueCompetitionData } from "@/lib/dashboard";

export function LeagueCompetitionView({
  data,
  preferredTeamId,
  teamDashboard
}: {
  data: LeagueCompetitionData;
  preferredTeamId?: string | null;
  teamDashboard?: DashboardData | null;
}) {
  const activeTeam = teamDashboard?.activeTeam ?? null;

  return (
    <main className="min-h-screen bg-[#eef2f7]">
      <header className="border-b border-white/10 bg-vault-night px-6 py-4 text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <AppHeaderBrand leagueNames={[data.league?.name]} workspace="League Competition" />
          <AccountActions context="League Competition" />
        </div>
      </header>

      <section className="mx-auto grid max-w-[1500px] gap-5 px-3 py-5 sm:px-6 sm:py-6">
        {activeTeam ? (
          <TeamSwitcher
            activeTeamId={activeTeam.id}
            destination="standings"
            teams={teamDashboard?.teams ?? []}
          />
        ) : null}

        {activeTeam ? (
          <TeamWorkspaceNav
            activeSection="standings"
            canAccessCoachingWorkspace={
              teamDashboard?.canAccessCoachingWorkspace ?? false
            }
            canManageLeagueOperations={
              teamDashboard?.canManageLeagueOperations ?? false
            }
            canManageTeamOperations={teamDashboard?.canManageTeamOperations ?? false}
            leagueId={activeTeam.leagueId}
            teamId={activeTeam.id}
          />
        ) : null}

        <section className="relative overflow-hidden rounded-panel bg-[linear-gradient(115deg,#111318_0%,#23191e_54%,#bb171e_100%)] p-6 text-white shadow-[0_22px_55px_rgba(17,19,24,.13)] sm:p-8">
          <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-1/2 border-l border-white/10 bg-[linear-gradient(90deg,rgba(255,255,255,.12)_1px,transparent_1px),linear-gradient(0deg,rgba(255,255,255,.08)_1px,transparent_1px)] bg-[length:42px_42px] md:block" />
          <div className="relative z-10">
            <div className="text-xs font-black uppercase text-vault-gold">
              Competition Center
            </div>
            <h1 className="mt-3 text-3xl font-black uppercase leading-none sm:text-5xl">
              Standings & Postseason
            </h1>
            <p className="mt-4 max-w-2xl font-bold leading-7 text-slate-300">
              Read-only league results and scheduled postseason matchups. Official
              seeds and tie-break decisions remain controlled by League Ops.
            </p>
          </div>
        </section>

        <LeagueCompetitionCenter
          divisions={data.divisions}
          games={data.games}
          key={`${data.league?.id ?? "league"}-${preferredTeamId ?? "all"}`}
          leagueId={data.league?.id ?? ""}
          lockToPreferredTeam={Boolean(preferredTeamId)}
          preferredTeamId={preferredTeamId}
          readOnly
          seasons={data.seasons}
          teams={data.teams}
          tieBreakPolicy={data.league?.tieBreakPolicy ?? ""}
        />
      </section>
    </main>
  );
}
