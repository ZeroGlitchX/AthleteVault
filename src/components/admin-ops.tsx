import Link from "next/link";
import { APP_TIME_ZONE } from "@/lib/datetime";
import { AccountActions } from "@/components/account-actions";
import { TeamSwitcher } from "@/components/team-switcher";
import { TeamWorkspaceNav } from "@/components/team-workspace-nav";
import { AppHeaderBrand } from "@/components/app-header-brand";
import {
  deleteScheduledGame,
  deleteScheduledPractice
} from "@/lib/actions/games";
import type {
  AdminOpsGame,
  AdminOpsPractice,
  TeamAdminOpsData
} from "@/lib/dashboard";

export function TeamAdminOpsView({ data }: { data: TeamAdminOpsData }) {
  const activeTeam = data.dashboard.activeTeam;

  return (
    <main className="min-h-screen bg-[#eef2f7]">
      <header className="border-b border-white/10 bg-vault-night px-6 py-4 text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <AppHeaderBrand leagueNames={[activeTeam?.leagueName]} workspace="Team Management" />
          <AccountActions context="Team Management" />
        </div>
      </header>

      <section className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6">
        <div className="flex flex-col gap-5">
          {activeTeam ? (
            <TeamSwitcher
              activeTeamId={activeTeam.id}
              destination="admin"
              teams={data.dashboard.teams}
            />
          ) : null}

          {activeTeam ? (
            <TeamWorkspaceNav
              activeSection="team-ops"
              canAccessCoachingWorkspace={data.dashboard.canAccessCoachingWorkspace}
              canManageLeagueOperations={data.dashboard.canManageLeagueOperations}
              canManageTeamOperations={data.dashboard.canManageTeamOperations}
              gameId={data.dashboard.spotlight.gameId}
              leagueId={activeTeam.leagueId}
              teamId={activeTeam.id}
            />
          ) : null}

          <section className="relative overflow-hidden rounded-panel bg-[linear-gradient(115deg,#111318_0%,#23191e_54%,#bb171e_100%)] p-6 text-white shadow-[0_22px_55px_rgba(17,19,24,.13)] sm:p-8">
            <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-1/2 border-l border-white/10 bg-[linear-gradient(90deg,rgba(255,255,255,.12)_1px,transparent_1px),linear-gradient(0deg,rgba(255,255,255,.08)_1px,transparent_1px)] bg-[length:42px_42px] md:block" />
            <div className="relative z-10">
              <div className="text-xs font-black uppercase text-vault-gold">
                Operations Cockpit
              </div>
              <div className="mt-3 grid items-end gap-5 lg:grid-cols-[minmax(0,1fr)_auto]">
                <div className="min-w-0">
                  <h1 className="text-3xl font-black uppercase leading-none sm:text-5xl">
                    {activeTeam?.name ?? "Team Management"}
                  </h1>
                  <p className="mt-4 max-w-2xl text-slate-300">
                    Manage practices and non-official team events here. Official game
                    schedules and final results are accountable League Ops actions.
                  </p>
                  {activeTeam ? (
                    <Link
                      className="mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-md bg-vault-red px-5 text-sm font-black text-white shadow-[0_14px_30px_rgba(187,23,30,.28)] transition hover:bg-red-700 sm:w-[190px]"
                      href={`/teams/${activeTeam.id}/schedule/new`}
                    >
                      Schedule Event
                    </Link>
                  ) : null}
                </div>
                <div className="grid grid-cols-2 gap-3 text-center sm:grid-cols-4 lg:justify-self-end">
                  <Metric label="Games" value={data.summary.totalGames} />
                  <Metric label="Practices" value={data.summary.upcomingPractices} />
                  <Metric label="Submitted" value={data.summary.submittedGames} />
                  <Metric label="Locked" value={data.summary.verifiedOrLockedGames} />
                </div>
              </div>
            </div>
          </section>

          <section className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
            <div className="grid gap-6">
              <article className="overflow-hidden rounded-panel border border-slate-200 bg-white shadow-sm">
                <div className="border-b border-slate-200 p-5">
                  <h2 className="text-2xl font-black">Game Operations</h2>
                  <p className="mt-1 text-sm font-bold text-slate-500">
                    Team event history and links to official game records
                  </p>
                </div>
                <div className="divide-y-2 divide-vault-red/60">
                  {data.games.length ? (
                    data.games.map((game) => (
                      <GameOpsRow
                        activeTeamId={activeTeam?.id ?? ""}
                        game={game}
                        key={game.id}
                      />
                    ))
                  ) : (
                    <p className="p-5 text-sm font-bold text-slate-500">No games scheduled.</p>
                  )}
                </div>
              </article>

              <article className="overflow-hidden rounded-panel border border-slate-200 bg-white shadow-sm">
                <div className="border-b border-slate-200 p-5">
                  <h2 className="text-2xl font-black">Practice Operations</h2>
                  <p className="mt-1 text-sm font-bold text-slate-500">
                    Record attendance, or remove future practices before history exists
                  </p>
                </div>
                <div className="divide-y-2 divide-vault-red/60">
                  {data.practices.length ? (
                    data.practices.map((practice) => (
                      <PracticeOpsRow
                        activeTeamId={activeTeam?.id ?? ""}
                        key={practice.id}
                        practice={practice}
                      />
                    ))
                  ) : (
                    <p className="p-5 text-sm font-bold text-slate-500">No practices scheduled.</p>
                  )}
                </div>
              </article>
            </div>

            <aside className="grid auto-rows-max content-start gap-5">
              <article className="self-start rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-2xl font-black">Management Boundaries</h2>
                <div className="mt-5 grid gap-3 text-sm">
                  <Signal label="Official schedule" value="League Ops" />
                  <Signal label="Official results" value="League Ops" />
                  <Signal label="Team practices" value="Managed here" />
                  <Signal label="Exhibitions" value="Managed here" />
                </div>
              </article>
            </aside>
          </section>
        </div>
      </section>
    </main>
  );
}

function GameOpsRow({
  activeTeamId,
  game
}: {
  activeTeamId: string;
  game: AdminOpsGame;
}) {
  const isOfficialGame = game.gameType === "official";
  const score = game.ourScore === null || game.opponentScore === null
    ? "Pending"
    : `${game.ourScore}-${game.opponentScore}`;

  return (
    <div className="grid gap-4 p-5 lg:grid-cols-[1fr_210px_180px]">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <Link className="text-lg font-black hover:text-vault-red" href={`/teams/${activeTeamId}/games/${game.id}`}>
            vs. {game.opponent}
          </Link>
          <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-black text-slate-600">
            {formatLabel(game.gameType)}
          </span>
        </div>
        <div className="mt-2 text-sm font-bold text-slate-500">
          {formatDateTime(game.startsAt)} · {game.location ?? "Location TBD"}
        </div>
      </div>
      <div className="grid content-start gap-2 text-sm">
        <Signal label="Result" value={game.result ?? "Pending"} />
        {isOfficialGame ? (
          <Signal label="Record" value={game.result ? "Recorded" : "Awaiting result"} />
        ) : (
          <Signal label="Score" value={score} />
        )}
      </div>
      <div className="grid content-start gap-2">
        <Link
          className="inline-flex min-h-10 items-center justify-center rounded-md border border-slate-200 bg-white px-4 text-sm font-black text-slate-600 hover:bg-slate-50"
          href={`/teams/${activeTeamId}/games/${game.id}`}
        >
          Game Detail
        </Link>
        {game.canRemove ? (
          <form action={deleteScheduledGame}>
            <input name="teamId" type="hidden" value={activeTeamId} />
            <input name="gameId" type="hidden" value={game.id} />
            <button
              className="min-h-10 w-full rounded-md border border-red-100 bg-red-50 px-4 text-sm font-black text-vault-red transition hover:border-vault-red hover:bg-white"
              type="submit"
            >
              Remove Game
            </button>
          </form>
        ) : (
          <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-center text-xs font-black text-slate-500">
            {game.removeBlockedReason}
          </div>
        )}
      </div>
    </div>
  );
}

function PracticeOpsRow({
  activeTeamId,
  practice
}: {
  activeTeamId: string;
  practice: AdminOpsPractice;
}) {
  return (
    <div className="grid gap-4 p-5 lg:grid-cols-[1fr_180px]">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <div className="text-lg font-black">Practice</div>
          <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-black text-slate-600">
            {practice.durationMin} min
          </span>
        </div>
        <div className="mt-2 text-sm font-bold text-slate-500">
          {formatDateTime(practice.startsAt)} · {practice.location ?? "Location TBD"}
        </div>
        {practice.notes ? (
          <p className="mt-3 text-sm font-bold leading-6 text-slate-600">{practice.notes}</p>
        ) : null}
      </div>
      <div className="grid content-start gap-2">
        <Signal label="Duration" value={`${practice.durationMin}m`} />
        <Signal
          label="Attendance"
          value={practice.attendanceRecordedCount ? `${practice.attendanceRecordedCount} recorded` : "Not recorded"}
        />
        <Link
          className="inline-flex min-h-10 items-center justify-center rounded-md border border-slate-200 bg-white px-4 text-sm font-black text-slate-600 hover:border-vault-red hover:text-vault-red"
          href={`/teams/${activeTeamId}/practices/${practice.id}/attendance`}
        >
          Record Attendance
        </Link>
        {practice.canRemove ? (
          <form action={deleteScheduledPractice}>
            <input name="teamId" type="hidden" value={activeTeamId} />
            <input name="practiceId" type="hidden" value={practice.id} />
            <button
              className="min-h-10 w-full rounded-md border border-red-100 bg-red-50 px-4 text-sm font-black text-vault-red transition hover:border-vault-red hover:bg-white"
              type="submit"
            >
              Remove Practice
            </button>
          </form>
        ) : (
          <div className="rounded-md border border-slate-200 bg-slate-50 px-3 py-2 text-center text-xs font-black text-slate-500">
            {practice.removeBlockedReason}
          </div>
        )}
      </div>
    </div>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="min-w-24 rounded-md bg-white px-3 py-2 text-vault-ink shadow-[0_12px_28px_rgba(17,19,24,.14)]">
      <div className="text-xl font-black">{value}</div>
      <div className="mt-1 text-[10px] font-black uppercase text-slate-500">{label}</div>
    </div>
  );
}

function Signal({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-2 last:border-0 last:pb-0">
      <span className="font-bold text-slate-500">{label}</span>
      <span className="text-right font-black">{value}</span>
    </div>
  );
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: APP_TIME_ZONE
  }).format(new Date(value));
}

function formatLabel(value: string) {
  return value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}
