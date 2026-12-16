import Link from "next/link";
import { APP_TIME_ZONE } from "@/lib/datetime";
import { AccountActions } from "@/components/account-actions";
import { TeamSwitcher } from "@/components/team-switcher";
import { TeamWorkspaceNav } from "@/components/team-workspace-nav";
import { AppHeaderBrand } from "@/components/app-header-brand";
import { createScheduledGame, createScheduledPractice } from "@/lib/actions/games";
import { GameOpponentFields } from "@/components/game-opponent-fields";
import type { ScheduleAdminData } from "@/lib/dashboard";

export function ScheduleGameAdminView({ data }: { data: ScheduleAdminData }) {
  const activeTeam = data.dashboard.activeTeam;
  const defaultStartsAt = defaultLocalGameTime();
  const defaultPracticeStartsAt = defaultLocalPracticeTime();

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
              destination="new-event"
              teams={data.dashboard.teams}
            />
          ) : null}

          {activeTeam ? (
            <TeamWorkspaceNav
              activeSection="schedule-event"
              canAccessCoachingWorkspace={data.dashboard.canAccessCoachingWorkspace}
              canManageLeagueOperations={data.dashboard.canManageLeagueOperations}
              canManageTeamOperations={data.dashboard.canManageTeamOperations}
              extraItems={[
                {
                  key: "schedule-event",
                  label: "New Event",
                  href: `/teams/${activeTeam.id}/schedule/new`,
                  icon: "game"
                }
              ]}
              leagueId={activeTeam.leagueId}
              teamId={activeTeam.id}
            />
          ) : null}

          <section className="relative overflow-hidden rounded-panel bg-[linear-gradient(115deg,#111318_0%,#23191e_54%,#bb171e_100%)] p-6 text-white shadow-[0_22px_55px_rgba(17,19,24,.13)] sm:p-8">
            <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-1/2 border-l border-white/10 bg-[linear-gradient(90deg,rgba(255,255,255,.12)_1px,transparent_1px),linear-gradient(0deg,rgba(255,255,255,.08)_1px,transparent_1px)] bg-[length:42px_42px] md:block" />
            <div className="relative z-10 max-w-4xl">
              <div className="text-xs font-black uppercase text-vault-gold">
                Schedule Creation
              </div>
              <h1 className="mt-3 text-3xl font-black uppercase leading-none sm:text-5xl">
                {activeTeam?.name ?? "Schedule Event"}
              </h1>
              <p className="mt-4 max-w-2xl text-slate-300">
                Create games and practices from Team Management so schedule changes stay
                deliberate, accountable, and ready for reminders.
              </p>
            </div>
          </section>

          <section className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
            <div className="grid gap-6">
              <article className="rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-2xl font-black">Scrimmage / Exhibition</h2>
                    <p className="mt-1 text-sm font-bold text-slate-500">
                      Team-scoped non-official games, notes, and reminders
                    </p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-black uppercase text-slate-600">
                    Team event
                  </span>
                </div>
                <form action={createScheduledGame} className="mt-5 grid gap-4">
                  <input name="teamId" type="hidden" value={activeTeam?.id ?? ""} />

                  <GameOpponentFields allowOfficial={false} opponentTeams={data.opponentTeams} />

                  <div className="grid gap-4 md:grid-cols-2">
                    <label className="grid gap-1 text-sm font-bold text-slate-600">
                      Game date and time
                      <input
                        className="h-11 rounded-md border border-slate-200 bg-white px-3 font-bold text-vault-ink"
                        defaultValue={defaultStartsAt}
                        name="startsAt"
                        required
                        type="datetime-local"
                      />
                    </label>

                    <label className="grid gap-1 text-sm font-bold text-slate-600">
                      Location
                      <input
                        className="h-11 rounded-md border border-slate-200 bg-white px-3 font-bold text-vault-ink"
                        name="location"
                        placeholder="Example: Tournament C - Court 2"
                      />
                    </label>
                  </div>

                  <label className="grid gap-1 text-sm font-bold text-slate-600">
                    Notes
                    <textarea
                      className="min-h-24 rounded-md border border-slate-200 bg-white px-3 py-2 font-medium text-vault-ink"
                      name="notes"
                      placeholder="Optional: court notes, rematch context, or uniform color."
                    />
                  </label>

                  <div className="flex flex-wrap gap-3">
                    <button
                      className="min-h-11 rounded-md bg-vault-red px-5 text-sm font-black text-white transition hover:bg-[#a70f15]"
                      type="submit"
                    >
                      Create Game
                    </button>
                  </div>
                </form>
              </article>

              <article className="rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3">
                  <div>
                    <h2 className="text-2xl font-black">Practice</h2>
                    <p className="mt-1 text-sm font-bold text-slate-500">
                      Team event for reminders, attendance, and planning
                    </p>
                  </div>
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-black uppercase text-slate-600">
                    Practice
                  </span>
                </div>
                <form action={createScheduledPractice} className="mt-5 grid gap-4">
                  <input name="teamId" type="hidden" value={activeTeam?.id ?? ""} />

                  <div className="grid gap-4 md:grid-cols-[1fr_140px]">
                    <label className="grid gap-1 text-sm font-bold text-slate-600">
                      Practice date and time
                      <input
                        className="h-11 rounded-md border border-slate-200 bg-white px-3 font-bold text-vault-ink"
                        defaultValue={defaultPracticeStartsAt}
                        name="startsAt"
                        required
                        type="datetime-local"
                      />
                    </label>

                    <label className="grid gap-1 text-sm font-bold text-slate-600">
                      Duration
                      <input
                        className="h-11 rounded-md border border-slate-200 bg-white px-3 font-bold text-vault-ink"
                        defaultValue={90}
                        max={240}
                        min={15}
                        name="durationMin"
                        required
                        type="number"
                      />
                    </label>
                  </div>

                  <label className="grid gap-1 text-sm font-bold text-slate-600">
                    Location
                    <input
                      className="h-11 rounded-md border border-slate-200 bg-white px-3 font-bold text-vault-ink"
                      name="location"
                      placeholder="Example: Central Gym - Court A"
                    />
                  </label>

                  <label className="grid gap-1 text-sm font-bold text-slate-600">
                    Notes
                    <textarea
                      className="min-h-24 rounded-md border border-slate-200 bg-white px-3 py-2 font-medium text-vault-ink"
                      name="notes"
                      placeholder="Optional: focus area, court notes, or what players should bring."
                    />
                  </label>

                  <div className="flex flex-wrap gap-3">
                    <button
                      className="min-h-11 rounded-md bg-vault-red px-5 text-sm font-black text-white transition hover:bg-[#a70f15]"
                      type="submit"
                    >
                      Create Practice
                    </button>
                    {activeTeam ? (
                      <Link
                        className="inline-flex min-h-11 items-center rounded-md border border-slate-200 bg-white px-5 text-sm font-black text-slate-600 hover:bg-slate-50"
                        href={`/teams/${activeTeam.id}/schedule`}
                      >
                        Cancel
                      </Link>
                    ) : null}
                  </div>
                </form>
              </article>
            </div>

            <aside className="grid gap-5">
              <article className="rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-2xl font-black">Management Guardrails</h2>
                <div className="mt-5 grid gap-3 text-sm">
                  <Signal label="Event status" value="Draft on create" />
                  <Signal label="Official games" value="League Ops only" />
                  <Signal label="Official results" value="League Ops records" />
                  <Signal label="Scrimmage score" value="Game Detail" />
                  <Signal label="Timezone" value={APP_TIME_ZONE} />
                </div>
              </article>

              <article className="rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-2xl font-black">Opponent Pool</h2>
                <p className="mt-2 text-sm leading-6 text-slate-600">
                  Team Management can use registered teams or custom labels for scrimmage and
                  exhibition records. Official league games are scheduled in League Ops.
                </p>
                <div className="mt-4 grid gap-2">
                  {data.opponentTeams.slice(0, 5).map((team) => (
                    <div className="rounded-md bg-slate-50 p-3" key={team.id}>
                      <div className="text-sm font-black">{team.name}</div>
                      <div className="mt-1 text-xs font-bold text-slate-500">
                        {team.divisionName ?? team.ageGroup ?? team.leagueName ?? "League team"}
                      </div>
                    </div>
                  ))}
                </div>
              </article>
            </aside>
          </section>
        </div>
      </section>
    </main>
  );
}

function Signal({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-2 last:border-0 last:pb-0">
      <span className="font-bold text-slate-500">{label}</span>
      <span className="text-right font-black">{value}</span>
    </div>
  );
}

function defaultLocalGameTime() {
  return defaultLocalDateTime(7, 14, 0);
}

function defaultLocalPracticeTime() {
  return defaultLocalDateTime(3, 18, 0);
}

function defaultLocalDateTime(daysFromNow: number, hourValue: number, minuteValue: number) {
  const date = new Date();
  date.setDate(date.getDate() + daysFromNow);
  date.setHours(hourValue, minuteValue, 0, 0);

  const year = date.getFullYear();
  const month = String(date.getMonth() + 1).padStart(2, "0");
  const day = String(date.getDate()).padStart(2, "0");
  const hour = String(date.getHours()).padStart(2, "0");
  const minute = String(date.getMinutes()).padStart(2, "0");

  return `${year}-${month}-${day}T${hour}:${minute}`;
}
