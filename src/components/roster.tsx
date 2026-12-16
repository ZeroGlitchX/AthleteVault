import Link from "next/link";
import { getReferenceDate } from "@/lib/datetime";
import { AccountActions } from "@/components/account-actions";
import { TeamSwitcher } from "@/components/team-switcher";
import { TeamWorkspaceNav } from "@/components/team-workspace-nav";
import { AppHeaderBrand } from "@/components/app-header-brand";
import { importRosterCsv } from "@/lib/actions/players";
import type { DashboardData, RosterPlayer } from "@/lib/dashboard";

export function RosterView({
  canManageRoster,
  canUseRosterCsv,
  canReadTeamWorkspace = false,
  dashboard,
  players
}: {
  canManageRoster: boolean;
  canUseRosterCsv: boolean;
  canReadTeamWorkspace?: boolean;
  dashboard: DashboardData;
  players: RosterPlayer[];
}) {
  const activeTeam = dashboard.activeTeam;
  const under13Count = players.filter((player) => getAge(player.birthdate) < 13).length;
  const consentReadyCount = players.filter((player) => player.guardianConsentAt).length;
  const parentReadyCount = players.filter(isParentPortalReady).length;
  const warningCount = players.filter(
    (player) => player.isGhost || player.ageException || player.playTimeViolations > 0
  ).length;

  return (
    <main className="min-h-screen bg-[#eef2f7]">
      <header className="border-b border-white/10 bg-vault-night px-6 py-4 text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <AppHeaderBrand leagueNames={[activeTeam?.leagueName]} workspace="Coach Workspace" />
          <AccountActions context="Roster" />
        </div>
      </header>

      <section className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6">
        <div className="flex flex-col gap-5">
          {activeTeam ? (
            <TeamSwitcher
              activeTeamId={activeTeam.id}
              destination="roster"
              teams={dashboard.teams}
            />
          ) : null}

          {activeTeam ? (
            <TeamWorkspaceNav
              activeSection="roster"
              canAccessCoachingWorkspace={dashboard.canAccessCoachingWorkspace}
              canReadTeamWorkspace={canReadTeamWorkspace}
              canManageLeagueOperations={dashboard.canManageLeagueOperations}
              canManageTeamOperations={dashboard.canManageTeamOperations}
              gameId={dashboard.spotlight.gameId}
              leagueId={activeTeam.leagueId}
              teamId={activeTeam.id}
            />
          ) : null}

          <section className="relative overflow-hidden rounded-panel bg-[linear-gradient(115deg,#111318_0%,#23191e_54%,#bb171e_100%)] p-6 text-white shadow-[0_22px_55px_rgba(17,19,24,.13)] sm:p-8">
            <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-1/2 border-l border-white/10 bg-[linear-gradient(90deg,rgba(255,255,255,.12)_1px,transparent_1px),linear-gradient(0deg,rgba(255,255,255,.08)_1px,transparent_1px)] bg-[length:42px_42px] md:block" />
            <div className="relative z-10">
              <div className="text-xs font-black uppercase text-vault-gold">
                Team roster
              </div>
              <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h1 className="text-3xl font-black uppercase leading-none sm:text-5xl">
                    {activeTeam?.name ?? "Roster"}
                  </h1>
                  <p className="mt-4 max-w-2xl text-slate-300">
                    Player profiles are separate from user accounts, with guardian
                    consent and warning states ready for the coaching workflow.
                  </p>
                </div>
                <div className="grid w-full grid-cols-4 gap-2 text-center lg:w-auto lg:gap-3 lg:justify-self-end">
                  <Metric label="Players" value={players.length} />
                  <Metric label="Under 13" value={under13Count} />
                  <Metric label="Parent ready" value={parentReadyCount} />
                  <Metric label="Warnings" value={warningCount} />
                </div>
              </div>
            </div>
          </section>

          <section className="grid items-start gap-6 lg:grid-cols-[1fr_340px]">
            <article className="overflow-hidden rounded-panel border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-200 p-5">
                <h2 className="text-2xl font-black">Players</h2>
                <p className="mt-1 text-sm font-bold text-slate-500">
                  Jersey, position, consent state, tags, and seeded warnings
                </p>
              </div>
              <div className="divide-y-2 divide-vault-red/60">
                {players.map((player) => (
                  <RosterPlayerCard
                    canManageRoster={canManageRoster}
                    key={player.id}
                    player={player}
                    teamId={activeTeam?.id ?? ""}
                  />
                ))}
              </div>
            </article>

            <aside className="self-start rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-2xl font-black">Roster Readiness</h2>
              <div className="mt-5 grid gap-3 text-sm">
                <RosterStat label="Guardian consents" value={`${consentReadyCount}/${under13Count}`} />
                <RosterStat label="Parent portal ready" value={`${parentReadyCount}/${players.length}`} />
                <RosterStat label="AI enabled" value={activeTeam?.aiEnabled ? "Yes" : "No"} />
                <RosterStat label="League" value={activeTeam?.leagueName ?? "None"} />
                <RosterStat label="Season" value={activeTeam?.seasonName ?? "None"} />
              </div>
              <div className="mt-5 border-t border-slate-200 pt-5">
                <h3 className="text-lg font-black">CSV Tools</h3>
                <p className="mt-1 text-sm font-bold leading-6 text-slate-500">
                  Export, edit, and re-import player profile fields.
                </p>
                <div className="mt-4 grid gap-3">
                  <Link
                    className={[
                      "inline-flex min-h-10 items-center justify-center rounded-md px-4 text-sm font-black",
                      canUseRosterCsv
                        ? "bg-vault-night text-white hover:bg-black"
                        : "pointer-events-none bg-slate-200 text-slate-500"
                    ].join(" ")}
                    href={`/teams/${activeTeam?.id ?? ""}/roster/export`}
                  >
                    Export CSV
                  </Link>
                  <form action={importRosterCsv} className="grid gap-3">
                    <input name="teamId" type="hidden" value={activeTeam?.id ?? ""} />
                    <input
                      accept=".csv,text/csv"
                      className="block w-full rounded-md border border-slate-200 bg-white text-sm font-bold text-slate-600 file:mr-3 file:min-h-10 file:border-0 file:bg-slate-100 file:px-3 file:text-sm file:font-black file:text-vault-ink"
                      disabled={!canUseRosterCsv}
                      name="rosterCsv"
                      required
                      type="file"
                    />
                    <button
                      className="min-h-10 rounded-md bg-vault-red px-4 text-sm font-black text-white shadow-[0_10px_22px_rgba(187,23,30,.22)] transition hover:bg-[#a70f15] disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500 disabled:shadow-none"
                      disabled={!canUseRosterCsv}
                      type="submit"
                    >
                      Import CSV
                    </button>
                  </form>
                </div>
              </div>
            </aside>
          </section>
        </div>
      </section>
    </main>
  );
}

function RosterPlayerCard({
  canManageRoster,
  player,
  teamId
}: {
  canManageRoster: boolean;
  player: RosterPlayer;
  teamId: string;
}) {
  const age = getAge(player.birthdate);

  return (
    <details className="group transition open:bg-slate-50">
      <summary className="cursor-pointer list-none p-5 [&::-webkit-details-marker]:hidden">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="mb-2 flex flex-wrap items-center gap-2">
              <ParentAccessBadge player={player} />
            </div>
            <div className="flex min-w-0 flex-wrap items-center gap-2">
              <div className="grid h-12 w-12 shrink-0 place-items-center rounded-full bg-vault-night text-base font-black text-white">
                {player.jersey ?? "--"}
              </div>
              <span className="min-w-0 break-words text-lg font-black leading-tight text-vault-ink">
                {player.name}
              </span>
              {player.position ? (
                <span className="whitespace-nowrap rounded-full bg-slate-100 px-2 py-1 text-xs font-black text-slate-600">
                  {player.position}
                </span>
              ) : null}
              {player.ageException ? (
                <span className="whitespace-nowrap rounded-full bg-amber-50 px-2 py-1 text-xs font-black text-amber-700">
                  Age exception
                </span>
              ) : null}
              {player.isGhost ? (
                <span className="whitespace-nowrap rounded-full bg-red-50 px-2 py-1 text-xs font-black text-vault-red">
                  Never attended
                </span>
              ) : null}
            </div>
          </div>
          <span
            aria-hidden="true"
            className="shrink-0 text-2xl font-black leading-none text-vault-ink transition group-open:rotate-90"
          >
            ›
          </span>
        </div>
      </summary>

      <div className="grid gap-4 border-t border-slate-200 px-5 pb-5 pt-4 md:grid-cols-[1fr_180px]">
        <div>
          <div className="text-sm font-bold text-slate-500">
            Age {age} · Guardian {player.guardianName ? player.guardianName : "not linked"}
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            {player.skillTags.length ? (
              player.skillTags.map((tag) => (
                <span
                  className="whitespace-nowrap rounded-full bg-slate-100 px-2 py-1 text-xs font-black text-slate-500"
                  key={tag}
                >
                  {tag.replaceAll("_", " ")}
                </span>
              ))
            ) : (
              <span className="text-xs font-bold text-slate-400">No tags yet</span>
            )}
          </div>
          {player.notes ? (
            <p className="mt-3 text-sm leading-6 text-slate-600">{player.notes}</p>
          ) : null}
        </div>
        <div className="grid content-start gap-2 text-sm">
          <RosterStat label="Games" value={player.gamesLogged} />
          <RosterStat label="Avg min" value={player.avgMinutes ?? "--"} />
          <RosterStat label="Min flags" value={player.playTimeViolations} />
          <Link
            className="mt-2 inline-flex min-h-9 items-center justify-center rounded-md border border-slate-200 bg-white px-3 text-sm font-black text-slate-600 hover:bg-slate-50"
            href={`/teams/${teamId}/roster/${player.id}`}
          >
            View Profile
          </Link>
          {canManageRoster ? (
            <Link
              className="inline-flex min-h-9 items-center justify-center rounded-md bg-vault-night px-3 text-sm font-black text-white shadow-[0_10px_22px_rgba(17,19,24,.12)] transition hover:bg-black"
              href={`/teams/${teamId}/roster/${player.id}/edit`}
            >
              Edit Player
            </Link>
          ) : null}
        </div>
      </div>
    </details>
  );
}

function ParentAccessBadge({ player }: { player: RosterPlayer }) {
  const state = getParentAccessState(player);

  return (
    <span
      className={[
        "inline-flex items-center rounded-full px-2.5 py-1 text-xs font-black leading-none",
        state === "Ready"
          ? "bg-emerald-50 text-emerald-700"
          : state === "Invite ready" || state === "Invite queued"
            ? "bg-sky-50 text-sky-700"
          : state === "Consent needed"
            ? "bg-amber-50 text-amber-700"
            : "border border-red-200 bg-red-100 text-vault-red shadow-[0_8px_18px_rgba(187,23,30,.14)]"
      ].join(" ")}
    >
      Parent {state}
    </span>
  );
}

function isParentPortalReady(player: RosterPlayer) {
  return Boolean(player.guardianUserId && player.guardianConsentAt && player.guardianIsTeamParent);
}

function getParentAccessState(player: RosterPlayer) {
  if (!player.guardianUserId) {
    return "Missing guardian";
  }

  if (!player.guardianConsentAt) {
    return "Consent needed";
  }

  if (!player.guardianIsTeamParent) {
    if (player.parentInviteStatus === "sent") {
      return "Invite ready";
    }

    if (player.parentInviteStatus === "queued") {
      return "Invite queued";
    }

    return "Invite pending";
  }

  return "Ready";
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="min-w-0 rounded-md bg-white px-2 py-2 text-vault-ink shadow-[0_12px_28px_rgba(17,19,24,.14)] sm:px-3">
      <div className="text-xl font-black">{value}</div>
      <div className="mt-1 truncate text-[10px] font-black uppercase text-slate-500">{label}</div>
    </div>
  );
}

function RosterStat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-2 last:border-0 last:pb-0">
      <span className="font-bold text-slate-500">{label}</span>
      <span className="font-black">{value}</span>
    </div>
  );
}

function getAge(birthdate: string) {
  const birth = new Date(`${birthdate}T00:00:00Z`);
  const today = getReferenceDate();
  let age = today.getUTCFullYear() - birth.getUTCFullYear();
  const monthDelta = today.getUTCMonth() - birth.getUTCMonth();

  if (monthDelta < 0 || (monthDelta === 0 && today.getUTCDate() < birth.getUTCDate())) {
    age -= 1;
  }

  return age;
}
