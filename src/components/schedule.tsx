import Link from "next/link";
import { APP_TIME_ZONE } from "@/lib/datetime";
import { AccountActions } from "@/components/account-actions";
import { TeamSwitcher } from "@/components/team-switcher";
import { TeamWorkspaceNav } from "@/components/team-workspace-nav";
import { AppHeaderBrand } from "@/components/app-header-brand";
import { RsvpCountPills } from "@/components/rsvp-count-pills";
import { queueScheduleReminder } from "@/lib/actions/announcements";
import type { DashboardData, ScheduleEvent } from "@/lib/dashboard";

export function ScheduleView({
  canPostAnnouncements,
  canRecordAttendance,
  canReadTeamWorkspace = false,
  dashboard,
  upcoming,
  past
}: {
  canPostAnnouncements: boolean;
  canRecordAttendance: boolean;
  canReadTeamWorkspace?: boolean;
  dashboard: DashboardData;
  upcoming: ScheduleEvent[];
  past: ScheduleEvent[];
}) {
  const activeTeam = dashboard.activeTeam;
  const conflictCount = [...upcoming, ...past].filter((event) => event.hasConflict).length;

  return (
    <main className="min-h-screen bg-[#eef2f7]">
      <header className="border-b border-white/10 bg-vault-night px-6 py-4 text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <AppHeaderBrand leagueNames={[activeTeam?.leagueName]} workspace="Coach Workspace" />
          <AccountActions context="Schedule" />
        </div>
      </header>

      <section className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6">
        <div className="flex flex-col gap-5">
          {activeTeam ? (
            <TeamSwitcher
              activeTeamId={activeTeam.id}
              destination="schedule"
              teams={dashboard.teams}
            />
          ) : null}

          {activeTeam ? (
            <TeamWorkspaceNav
              activeSection="schedule"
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
                Schedule
              </div>
              <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h1 className="text-3xl font-black uppercase leading-none sm:text-5xl">
                    {activeTeam?.name ?? "Schedule"}
                  </h1>
                  <p className="mt-4 max-w-2xl text-slate-300">
                    Practices and games share one team-scoped schedule, while
                    conflict detection checks every team Kyle coaches.
                  </p>
                </div>
                <div className="grid w-full gap-3 sm:w-auto">
                  <div className="grid grid-cols-3 gap-3 text-center">
                    <Metric label="Upcoming" value={upcoming.length} />
                    <Metric label="Past" value={past.length} />
                    <Metric label="Conflicts" value={conflictCount} />
                  </div>
                  <Link
                    className="inline-flex min-h-10 items-center justify-center rounded-md border border-white/20 bg-white px-4 text-sm font-black text-vault-ink shadow-[0_12px_28px_rgba(17,19,24,.18)] transition hover:bg-slate-100"
                    download
                    href={`/teams/${activeTeam?.id ?? ""}/schedule/calendar.ics`}
                  >
                    Export Team Calendar
                  </Link>
                </div>
              </div>
            </div>
          </section>

          <section className="grid items-start gap-6 lg:grid-cols-[1fr_340px]">
            <div className="grid gap-6">
              <EventPanel
                empty="No upcoming events seeded for this team."
                events={upcoming}
                remindersEnabled={canPostAnnouncements}
                attendanceEnabled={canRecordAttendance}
                showRsvpSummary
                teamId={activeTeam?.id ?? ""}
                title="Upcoming"
              />
              <EventPanel
                empty="No past events seeded for this team."
                events={past}
                remindersEnabled={false}
                attendanceEnabled={canRecordAttendance}
                showRsvpSummary={false}
                teamId={activeTeam?.id ?? ""}
                title="Past"
              />
            </div>

            <aside className="self-start rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-2xl font-black">Schedule Signals</h2>
              <div className="mt-5 grid gap-3 text-sm">
                <Signal label="Conflict checks" value="Across coach teams" />
                <Signal label="League" value={activeTeam?.leagueName ?? "None"} />
                <Signal label="Season" value={activeTeam?.seasonName ?? "None"} />
                <Signal label="Calendar export" value="ICS ready" />
              </div>
            </aside>
          </section>
        </div>
      </section>
    </main>
  );
}

function EventPanel({
  title,
  events,
  empty,
  remindersEnabled,
  attendanceEnabled,
  showRsvpSummary,
  teamId
}: {
  title: string;
  events: ScheduleEvent[];
  empty: string;
  remindersEnabled: boolean;
  attendanceEnabled: boolean;
  showRsvpSummary: boolean;
  teamId: string;
}) {
  return (
    <article className="overflow-hidden rounded-panel border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-200 p-5">
        <h2 className="text-2xl font-black">{title}</h2>
      </div>
      {events.length ? (
        <div className="divide-y-2 divide-vault-red/60">
          {events.map((event) => (
            <div className="grid gap-4 p-5 md:grid-cols-[96px_1fr_170px]" key={`${event.type}-${event.id}`}>
              <div className="rounded-panel bg-slate-100 p-3 text-center">
                <div className="text-xs font-black uppercase text-slate-500">
                  {formatMonth(event.startsAt)}
                </div>
                <div className="text-3xl font-black">{formatDay(event.startsAt)}</div>
                <div className="text-xs font-black text-slate-500">{formatTime(event.startsAt)}</div>
              </div>
              <div>
                <div className="flex flex-wrap items-center gap-2">
                  {event.type === "game" ? (
                    <Link className="text-lg font-black hover:text-vault-red" href={`/teams/${teamId}/games/${event.id}`}>
                      {event.title}
                    </Link>
                  ) : (
                    <h3 className="text-lg font-black">{event.title}</h3>
                  )}
                  <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-black text-slate-600">
                    {event.type}
                  </span>
                  {event.gameType ? (
                    <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-black text-slate-600">
                      {formatStatus(event.gameType)}
                    </span>
                  ) : null}
                  {event.competitionStage ? (
                    <span
                      className={[
                        "rounded-full px-2 py-1 text-xs font-black",
                        event.competitionStage === "postseason"
                          ? "bg-vault-red text-white"
                          : "bg-slate-100 text-slate-600"
                      ].join(" ")}
                    >
                      {event.postseasonLabel ?? formatStatus(event.competitionStage)}
                    </span>
                  ) : null}
                  {event.hasConflict ? (
                    <span className="rounded-full bg-red-50 px-2 py-1 text-xs font-black text-vault-red">
                      Conflict
                    </span>
                  ) : null}
                </div>
                <div className="mt-2 text-sm font-bold text-slate-500">
                  {event.location ?? "Location TBD"}
                  {event.durationMin ? ` · ${event.durationMin} min` : ""}
                </div>
                {event.hasConflict ? (
                  <p className="mt-3 rounded-panel border border-red-100 bg-red-50 p-3 text-sm font-bold text-vault-red">
                    Overlaps with {event.conflictWith}.
                  </p>
                ) : null}
                {event.notes ? (
                  <p className="mt-3 text-sm leading-6 text-slate-600">{event.notes}</p>
                ) : null}
              </div>
              <div className="grid content-start gap-2 text-sm">
                <Signal
                  label={event.type === "practice" ? "Attendance" : "Result"}
                  value={
                    event.type === "practice"
                      ? event.attendanceRecordedCount
                        ? `${event.attendanceRecordedCount} recorded`
                        : "Not recorded"
                      : event.result ?? "Pending"
                  }
                />
                <Signal
                  label="Type"
                  value={event.gameType ? formatStatus(event.gameType) : capitalize(event.type)}
                />
                {showRsvpSummary ? (
                  <div className="grid gap-1.5">
                    <span className="text-sm font-bold text-slate-500">Player RSVPs</span>
                    <RsvpCountPills
                      going={event.rsvpGoingCount}
                      maybe={event.rsvpMaybeCount}
                      notGoing={event.rsvpNotGoingCount}
                      noReply={event.rsvpNoReplyCount}
                    />
                  </div>
                ) : null}
                {event.competitionStage ? (
                  <Signal
                    label="Stage"
                    value={event.postseasonLabel ?? formatStatus(event.competitionStage)}
                  />
                ) : null}
                <Link
                  className="inline-flex min-h-10 items-center justify-center rounded-md border border-slate-200 bg-white px-3 text-sm font-black text-slate-600 transition hover:border-vault-red hover:text-vault-red"
                  download
                  href={`/teams/${teamId}/schedule/calendar.ics?eventType=${event.type}&eventId=${encodeURIComponent(event.id)}`}
                >
                  Add to Calendar
                </Link>
                {event.type === "practice" && attendanceEnabled ? (
                  <Link
                    className="inline-flex min-h-10 items-center justify-center rounded-md border border-slate-200 bg-white px-3 text-sm font-black text-slate-600 transition hover:border-vault-red hover:text-vault-red"
                    href={`/teams/${teamId}/practices/${event.id}/attendance`}
                  >
                    Record Attendance
                  </Link>
                ) : null}
                {remindersEnabled ? (
                  <form action={queueScheduleReminder}>
                    <input name="teamId" type="hidden" value={teamId} />
                    <input name="eventId" type="hidden" value={event.id} />
                    <input name="eventType" type="hidden" value={event.type} />
                    <button
                      className="min-h-10 w-full rounded-md bg-vault-red px-3 text-sm font-black text-white shadow-[0_10px_22px_rgba(187,23,30,.18)] transition hover:bg-[#a70f15]"
                      type="submit"
                    >
                      Queue Reminder
                    </button>
                  </form>
                ) : null}
              </div>
            </div>
          ))}
        </div>
      ) : (
        <p className="p-5 text-sm font-bold text-slate-500">{empty}</p>
      )}
    </article>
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

function formatMonth(value: string) {
  return new Intl.DateTimeFormat("en-US", { month: "short", timeZone: APP_TIME_ZONE }).format(new Date(value));
}

function formatDay(value: string) {
  return new Intl.DateTimeFormat("en-US", { day: "numeric", timeZone: APP_TIME_ZONE }).format(new Date(value));
}

function formatTime(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: APP_TIME_ZONE
  }).format(new Date(value));
}

function formatStatus(status: string) {
  return status
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function capitalize(value: string) {
  return value.charAt(0).toUpperCase() + value.slice(1);
}

// (RSVP counts now render via the shared RsvpCountPills component.)
