import Link from "next/link";
import { AccountActions } from "@/components/account-actions";
import { LeagueCompetitionCenter } from "@/components/league-competition-center";
import {
  ParentWorkspaceNav,
  type ParentWorkspaceSection
} from "@/components/parent-workspace-nav";
import { AppHeaderBrand } from "@/components/app-header-brand";
import { setEventRsvp } from "@/lib/actions/event-rsvp";
import { APP_TIME_ZONE } from "@/lib/datetime";
import {
  RSVP_CIRCLE_META,
  RsvpCountPills,
  RsvpStatusCircle,
  type RsvpCircleStatus
} from "@/components/rsvp-count-pills";
import { submitParentDataRequest } from "@/lib/actions/parent-data-requests";
import type {
  ParentAnnouncement,
  ParentDataRequest,
  ParentDashboardData,
  LeagueCompetitionData,
  ParentPlayerStat,
  ParentScheduleEvent
} from "@/lib/dashboard";

export function ParentDashboardView({
  competitionData,
  data,
  inviteAccepted = false,
  requestSubmitted = false,
  selectedChildId,
  section = "home"
}: {
  competitionData?: LeagueCompetitionData | null;
  data: ParentDashboardData;
  inviteAccepted?: boolean;
  requestSubmitted?: boolean;
  selectedChildId?: string;
  section?: ParentWorkspaceSection;
}) {
  const selectedChild =
    data.children.find((child) => child.id === selectedChildId) ??
    data.children[0] ??
    null;
  const leagueNames = data.children.map((child) => child.leagueName);
  const consentReadyCount = data.children.filter((child) => child.guardianConsentAt).length;
  const visibleEvents = selectedChild
    ? [...data.upcomingEvents, ...data.recentEvents].filter(
        (event) => event.childId === selectedChild.id
      )
    : [];
  const visibleUpcomingEvents = visibleEvents
    .filter((event) => new Date(event.startsAt) >= new Date())
    .slice(0, 8);
  const visibleRecentEvents = visibleEvents
    .filter((event) => new Date(event.startsAt) < new Date())
    .reverse()
    .slice(0, 8);
  const visibleAnnouncements = selectedChild
    ? data.announcements.filter((announcement) =>
        announcement.scopeType === "league"
          ? announcement.leagueId === selectedChild.leagueId
          : announcement.teamId === selectedChild.teamId
      )
    : [];
  const visibleStats = selectedChild
    ? data.playerStats.filter((stat) => stat.playerId === selectedChild.id)
    : [];

  return (
    <main className="min-h-screen bg-[#eef2f7]">
      <header className="border-b border-white/10 bg-vault-night px-6 py-4 text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <AppHeaderBrand leagueNames={leagueNames} workspace="Parent Portal" />
          <AccountActions context="Parent Portal" />
        </div>
      </header>

      <section className="mx-auto max-w-[1500px] px-4 py-6 sm:px-6">
        <div className="flex min-w-0 flex-col gap-5">
          {inviteAccepted ? (
            <div className="rounded-panel border border-emerald-100 bg-emerald-50 px-5 py-4 text-sm font-black text-emerald-700 shadow-sm">
              Parent access accepted. This child and team are now linked to your account.
            </div>
          ) : null}
          {requestSubmitted ? (
            <div className="rounded-panel border border-emerald-100 bg-emerald-50 px-5 py-4 text-sm font-black text-emerald-700 shadow-sm">
              Privacy request submitted. League administration can now review its status.
            </div>
          ) : null}

          <ParentWorkspaceNav
            activeSection={section}
            childId={selectedChild?.id}
            leagueId={selectedChild?.leagueId}
          />

          <section className="relative overflow-hidden rounded-panel bg-[linear-gradient(115deg,#111318_0%,#23191e_54%,#bb171e_100%)] p-6 text-white shadow-[0_22px_55px_rgba(17,19,24,.13)] sm:p-8">
            <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-1/2 border-l border-white/10 bg-[linear-gradient(90deg,rgba(255,255,255,.12)_1px,transparent_1px),linear-gradient(0deg,rgba(255,255,255,.08)_1px,transparent_1px)] bg-[length:42px_42px] md:block" />
            <div className="relative z-10 flex flex-wrap items-end justify-between gap-5">
              <div>
                <div className="text-xs font-black uppercase text-vault-gold">
                  Read-only family view
                </div>
                <h1 className="mt-3 text-4xl font-black uppercase leading-none sm:text-5xl">
                  {selectedChild ? `${selectedChild.name}'s Team` : "Parent Portal"}
                </h1>
                <p className="mt-4 max-w-2xl font-bold leading-7 text-slate-300">
                  Schedule, attendance, team announcements, and your child&apos;s public stat
                  summary. Coaching notes, full roster details, admin tools, and league
                  operations stay private.
                </p>
              </div>
              <div className="grid w-full grid-cols-4 gap-2 text-center lg:w-auto lg:gap-3">
                <Metric label="Children" value={data.children.length} />
                <Metric label="Upcoming" value={visibleUpcomingEvents.length} />
                <Metric label="Messages" value={visibleAnnouncements.length} />
                <Metric label="Consent" value={consentReadyCount} />
              </div>
            </div>
          </section>

          <ChildSwitcher
            linkedChildren={data.children}
            parentName={data.parentName}
            section={section}
            selectedChildId={selectedChild?.id}
          />

          {section === "announcements" ? (
            <AnnouncementsPanel announcements={visibleAnnouncements} />
          ) : null}

          {section === "schedule" ? (
            <section className="grid gap-5">
              <EventPanel
                addToCalendar
                calendarChildId={selectedChild?.id}
                empty="No upcoming schedule items for this child."
                events={visibleUpcomingEvents}
                title="Upcoming"
              />
              <EventPanel
                empty="No recent schedule or attendance records for this child."
                events={visibleRecentEvents}
                title="Recent Schedule"
              />
            </section>
          ) : null}

          {section === "standings" ? (
            competitionData?.canViewLeague && competitionData.league ? (
              <LeagueCompetitionCenter
                divisions={competitionData.divisions}
                games={competitionData.games}
                key={`${selectedChild?.id ?? "none"}-${selectedChild?.divisionId ?? "all"}`}
                leagueId={competitionData.league.id}
                lockToPreferredTeam
                preferredTeamId={selectedChild?.teamId}
                readOnly
                seasons={competitionData.seasons}
                teams={competitionData.teams}
                tieBreakPolicy={competitionData.league.tieBreakPolicy}
              />
            ) : (
              <article className="rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-2xl font-black">Standings Unavailable</h2>
                <p className="mt-2 text-sm font-bold leading-6 text-slate-500">
                  This child is not currently linked to a league with visible standings.
                </p>
              </article>
            )
          ) : null}

          {section === "home" ? (
            <>
              <AnnouncementsPanel announcements={visibleAnnouncements} />

              <section className="grid min-w-0 grid-cols-1 items-start gap-5 xl:grid-cols-[minmax(0,1fr)_360px]">
                <div className="grid min-w-0 grid-cols-1 gap-5">
                  <EventPanel
                    addToCalendar
                    calendarChildId={selectedChild?.id}
                    empty="No upcoming schedule items for this child."
                    events={visibleUpcomingEvents}
                    title="Upcoming"
                  />
                  <StatsPanel
                    linkedPlayers={selectedChild ? [selectedChild] : []}
                    stats={visibleStats}
                  />
                </div>

                <aside className="grid min-w-0 grid-cols-1 content-start gap-5">
                  <article className="rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
                    <h2 className="text-2xl font-black">Family View</h2>
                    <div className="mt-5 grid gap-3 text-sm">
                      <Signal label="Child" value={selectedChild?.name ?? "None linked"} />
                      <Signal label="Team" value={selectedChild?.teamName ?? "None linked"} />
                      <Signal label="Roster" value="Linked child only" />
                      <Signal label="Coach notes" value="Hidden" />
                      <Signal label="Ops tools" value="Hidden" />
                    </div>
                  </article>
                  <PrivacyRequestsPanel
                    linkedChildren={data.children}
                    requests={data.dataRequests}
                  />
                </aside>
              </section>
            </>
          ) : null}
        </div>
      </section>
    </main>
  );
}

function ChildSwitcher({
  linkedChildren,
  parentName,
  section,
  selectedChildId
}: {
  linkedChildren: ParentDashboardData["children"];
  parentName: string;
  section: ParentWorkspaceSection;
  selectedChildId?: string;
}) {
  return (
    <section className="rounded-panel border border-slate-200 bg-white p-4 shadow-[0_12px_28px_rgba(17,19,24,.06)]">
      <div className="mb-3 flex flex-wrap items-center justify-between gap-2">
        <div>
          <div className="text-xs font-black uppercase text-slate-500">
            Family Team View
          </div>
          <div className="mt-1 text-sm font-black text-vault-ink">{parentName}</div>
        </div>
        {linkedChildren.length > 1 ? (
          <div className="text-xs font-bold text-slate-500">
            Choose a child to switch teams
          </div>
        ) : null}
      </div>

      <div className="flex gap-2 overflow-x-auto pb-1 [scrollbar-width:none] [&::-webkit-scrollbar]:hidden">
        {linkedChildren.length ? (
          linkedChildren.map((child) => (
            <Link
              aria-current={child.id === selectedChildId ? "true" : undefined}
              className={[
                "block min-w-[220px] flex-1 rounded-panel border p-3 transition",
                child.id === selectedChildId
                  ? "border-vault-red bg-red-50 shadow-[0_10px_22px_rgba(187,23,30,.10)]"
                  : "border-slate-200 bg-white shadow-sm hover:border-vault-red hover:bg-slate-50"
              ].join(" ")}
              href={`/parent?section=${section}&child=${encodeURIComponent(child.id)}`}
              key={child.id}
            >
              <div className="font-black">
                {child.jersey === null ? "" : `#${child.jersey} `}
                {child.name}
              </div>
              <div className="mt-1 text-xs font-bold text-slate-500">
                {child.teamName}
              </div>
              <div className="mt-1 text-[11px] font-black uppercase text-vault-red">
                {child.leagueName ?? "Independent team"}
              </div>
              <div className="mt-3 text-[10px] font-black uppercase text-slate-400">
                {child.id === selectedChildId
                  ? "Current family view"
                  : "Open family view"}
              </div>
            </Link>
          ))
        ) : (
          <p className="rounded-panel border border-slate-200 bg-slate-50 p-3 text-sm font-bold text-slate-500">
            No linked children are available for this parent account.
          </p>
        )}
      </div>
    </section>
  );
}

function PrivacyRequestsPanel({
  linkedChildren,
  requests
}: {
  linkedChildren: ParentDashboardData["children"];
  requests: ParentDataRequest[];
}) {
  return (
    <article className="rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-2xl font-black">Privacy Requests</h2>
      <p className="mt-2 text-sm font-bold leading-6 text-slate-500">
        Request a copy of your child&apos;s AthleteVault data or ask administrators
        to review data for deletion. Deletion requests are reviewed before records change.
      </p>

      <form action={submitParentDataRequest} className="mt-5 grid grid-cols-1 gap-3">
        <label className="grid min-w-0 gap-1 text-sm font-bold text-slate-600">
          Child
          <select
            className="h-11 w-full min-w-0 rounded-md border border-slate-200 bg-white px-3 font-bold text-vault-ink"
            disabled={!linkedChildren.length}
            name="playerId"
            required
          >
            <option value="">Choose child</option>
            {linkedChildren.map((child) => (
              <option key={child.id} value={child.id}>
                {child.name} · {child.teamName}
              </option>
            ))}
          </select>
        </label>
        <label className="grid min-w-0 gap-1 text-sm font-bold text-slate-600">
          Request
          <select
            className="h-11 w-full min-w-0 rounded-md border border-slate-200 bg-white px-3 font-bold text-vault-ink"
            disabled={!linkedChildren.length}
            name="requestType"
            required
          >
            <option value="access">Data access copy</option>
            <option value="deletion">Data deletion review</option>
          </select>
        </label>
        <label className="grid min-w-0 gap-1 text-sm font-bold text-slate-600">
          Details
          <textarea
            className="min-h-20 w-full min-w-0 rounded-md border border-slate-200 bg-white px-3 py-2 font-medium text-vault-ink"
            maxLength={500}
            name="requestNote"
            placeholder="Optional context or records you are asking about"
          />
        </label>
        <button
          className="min-h-10 rounded-md bg-vault-red px-4 text-sm font-black text-white shadow-[0_10px_22px_rgba(187,23,30,.18)] transition hover:bg-red-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
          disabled={!linkedChildren.length}
          type="submit"
        >
          Submit Request
        </button>
      </form>

      <div className="mt-5 border-t border-slate-200 pt-5">
        <h3 className="text-sm font-black uppercase text-slate-500">Request History</h3>
        <div className="mt-3 grid gap-3">
          {requests.length ? (
            requests.map((request) => (
              <div className="rounded-md bg-slate-50 p-3" key={request.id}>
                <div className="flex flex-wrap items-center justify-between gap-2">
                  <span className="text-sm font-black">
                    {request.requestType === "access" ? "Data access" : "Deletion review"}
                  </span>
                  <RequestStatus status={request.status} />
                </div>
                <p className="mt-1 text-xs font-bold text-slate-500">
                  {request.playerName} · {request.teamName} · {formatShortDate(request.createdAt)}
                </p>
                {request.requestNote ? (
                  <p className="mt-2 text-sm font-medium leading-5 text-slate-600">
                    {request.requestNote}
                  </p>
                ) : null}
                {request.resolutionNote ? (
                  <p className="mt-2 border-t border-slate-200 pt-2 text-sm font-bold leading-5 text-slate-600">
                    League Ops response: {request.resolutionNote}
                  </p>
                ) : null}
              </div>
            ))
          ) : (
            <p className="text-sm font-bold text-slate-500">No privacy requests submitted.</p>
          )}
        </div>
      </div>
    </article>
  );
}

function RequestStatus({ status }: { status: ParentDataRequest["status"] }) {
  const style =
    status === "completed"
      ? "bg-emerald-50 text-emerald-700"
      : status === "denied"
        ? "bg-red-50 text-vault-red"
        : status === "in_review"
          ? "bg-amber-50 text-amber-700"
          : "bg-sky-50 text-sky-700";

  return (
    <span className={`rounded-full px-2 py-1 text-xs font-black uppercase ${style}`}>
      {formatLabel(status)}
    </span>
  );
}

function RsvpControl({ event }: { event: ParentScheduleEvent }) {
  const options: {
    value: "going" | "maybe" | "not_going";
    label: string;
    on: string;
  }[] = [
    { value: "going", label: "Yes", on: "border-emerald-600 bg-emerald-600 text-white" },
    { value: "maybe", label: "Maybe", on: "border-amber-500 bg-amber-500 text-white" },
    { value: "not_going", label: "No", on: "border-vault-red bg-vault-red text-white" }
  ];

  const circleStatus: RsvpCircleStatus =
    event.rsvpStatus === "going"
      ? "going"
      : event.rsvpStatus === "maybe"
        ? "maybe"
        : event.rsvpStatus === "not_going"
          ? "notGoing"
          : "noReply";

  return (
    <div className="rounded-md border border-slate-200 bg-slate-50 p-3">
      <div className="flex items-center justify-between gap-2">
        <div className="text-xs font-black uppercase text-slate-500">
          Is {event.childName} going?
        </div>
        <span title={`Current status: ${RSVP_CIRCLE_META[circleStatus].label}`}>
          <RsvpStatusCircle size="h-6 w-6 text-xs" status={circleStatus} />
        </span>
      </div>
      <div className="mt-2 flex gap-1.5">
        {options.map((option) => {
          const selected = event.rsvpStatus === option.value;
          return (
            <form action={setEventRsvp} className="flex-1" key={option.value}>
              <input name="eventType" type="hidden" value={event.type} />
              <input name="eventId" type="hidden" value={event.id} />
              <input name="playerId" type="hidden" value={event.childId} />
              <input name="status" type="hidden" value={option.value} />
              <button
                aria-pressed={selected}
                className={[
                  "min-h-9 w-full rounded-md border px-2 text-xs font-black uppercase transition",
                  selected
                    ? option.on
                    : "border-slate-200 bg-white text-slate-600 hover:border-vault-red hover:text-vault-red"
                ].join(" ")}
                type="submit"
              >
                {option.label}
              </button>
            </form>
          );
        })}
      </div>
    </div>
  );
}

function EventPanel({
  empty,
  events,
  title,
  addToCalendar = false,
  calendarChildId
}: {
  empty: string;
  events: ParentScheduleEvent[];
  title: string;
  addToCalendar?: boolean;
  calendarChildId?: string;
}) {
  const calendarParam = calendarChildId
    ? `?child=${encodeURIComponent(calendarChildId)}`
    : "";

  return (
    <article className="overflow-hidden rounded-panel border border-slate-200 bg-white shadow-sm">
      <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-5">
        <h2 className="text-2xl font-black">{title}</h2>
        {addToCalendar && events.length ? (
          <a
            className="inline-flex min-h-9 items-center justify-center rounded-md border border-slate-200 bg-white px-3 text-xs font-black uppercase text-vault-ink transition hover:border-vault-red hover:text-vault-red"
            download
            href={`/parent/calendar.ics${calendarParam}`}
          >
            Add all to calendar
          </a>
        ) : null}
      </div>
      {events.length ? (
        <div className="divide-y-2 divide-vault-red/60">
          {events.map((event) => (
            <div
              className="grid gap-4 p-5 md:grid-cols-[96px_minmax(0,1fr)_180px]"
              key={`${event.type}-${event.id}-${event.childName}`}
            >
              <div className="rounded-panel bg-slate-100 p-3 text-center">
                <div className="text-xs font-black uppercase text-slate-500">
                  {formatMonth(event.startsAt)}
                </div>
                <div className="text-3xl font-black">{formatDay(event.startsAt)}</div>
                <div className="text-xs font-black text-slate-500">{formatTime(event.startsAt)}</div>
              </div>
              <div className="min-w-0">
                <div className="flex flex-wrap items-center gap-2">
                  <h3 className="text-lg font-black">{event.title}</h3>
                  <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-black uppercase text-slate-600">
                    {event.type}
                  </span>
                </div>
                <div className="mt-2 text-sm font-bold text-slate-500">
                  {event.teamName} · {event.location ?? "Location TBD"}
                  {event.durationMin ? ` · ${event.durationMin} min` : ""}
                </div>
                {new Date(event.startsAt) >= new Date() ? (
                  <RsvpCountPills
                    className="mt-2.5 flex flex-wrap items-center gap-3"
                    going={event.rsvpCounts.going}
                    maybe={event.rsvpCounts.maybe}
                    noReply={event.rsvpCounts.noReply}
                    notGoing={event.rsvpCounts.notGoing}
                  />
                ) : null}
              </div>
              <div className="grid content-start gap-2 text-sm">
                {new Date(event.startsAt) >= new Date() ? (
                  <RsvpControl event={event} />
                ) : null}
                <Signal
                  label={event.type === "practice" ? "Attendance" : "Result"}
                  value={
                    event.type === "practice"
                      ? event.attendanceStatus
                        ? formatLabel(event.attendanceStatus)
                        : "Not recorded"
                      : event.result ?? "Pending"
                  }
                />
                <Signal label="Child" value={event.childName} />
                {addToCalendar ? (
                  <a
                    className="inline-flex min-h-9 items-center justify-center rounded-md border border-slate-200 bg-white px-3 text-xs font-black uppercase text-vault-ink transition hover:border-vault-red hover:text-vault-red"
                    download
                    href={`/parent/calendar.ics?eventType=${event.type}&eventId=${encodeURIComponent(event.id)}&child=${encodeURIComponent(event.childId)}`}
                  >
                    + Add to calendar
                  </a>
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

function StatsPanel({
  linkedPlayers,
  stats
}: {
  linkedPlayers: ParentDashboardData["children"];
  stats: ParentPlayerStat[];
}) {
  return (
    <article className="overflow-hidden rounded-panel border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-200 p-5">
        <h2 className="text-2xl font-black">Child Stat Summary</h2>
        <p className="mt-1 text-sm font-bold text-slate-500">
          Player-specific game rows only
        </p>
      </div>
      {stats.length ? (
        <div className="overflow-x-auto">
          <table className="w-full min-w-[720px] text-left text-sm">
            <thead>
              <tr className="border-b border-slate-200 text-xs font-black uppercase text-slate-500">
                <th className="px-5 py-3">Child</th>
                <th className="px-3 py-3">Game</th>
                <th className="px-3 py-3 text-right">Min</th>
                <th className="px-3 py-3 text-right">Pts</th>
                <th className="px-3 py-3 text-right">Reb</th>
                <th className="px-3 py-3 text-right">Ast</th>
                <th className="px-5 py-3 text-right">Fouls</th>
              </tr>
            </thead>
            <tbody>
              {stats.map((stat) => (
                <tr className="border-b border-slate-100 last:border-0" key={`${stat.playerId}-${stat.gameId}`}>
                  <td className="px-5 py-3 font-black">
                    {linkedPlayers.find((child) => child.id === stat.playerId)?.name ?? "Child"}
                  </td>
                  <td className="px-3 py-3 font-bold text-slate-600">
                    vs. {stat.opponent}
                    <span className="block text-xs text-slate-400">{formatShortDate(stat.startsAt)}</span>
                  </td>
                  <td className="px-3 py-3 text-right font-black">{stat.minutes}</td>
                  <td className="px-3 py-3 text-right font-black">{stat.points}</td>
                  <td className="px-3 py-3 text-right font-black">{stat.rebounds}</td>
                  <td className="px-3 py-3 text-right font-black">{stat.assists}</td>
                  <td className="px-5 py-3 text-right font-black">{stat.fouls}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      ) : (
        <p className="p-5 text-sm font-bold text-slate-500">No child-specific game stats are available.</p>
      )}
    </article>
  );
}

function AnnouncementsPanel({ announcements }: { announcements: ParentAnnouncement[] }) {
  return (
    <article className="rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-2xl font-black">Team & League Announcements</h2>
      <div className="mt-4 grid gap-3">
        {announcements.length ? (
          announcements.map((announcement) => (
            <div className="rounded-panel border border-slate-200 bg-slate-50 p-3" key={announcement.id}>
              <span
                className={
                  announcement.scopeType === "league"
                    ? "inline-flex items-center rounded-full bg-vault-night px-2 py-1 text-[10px] font-black uppercase text-white"
                    : "inline-flex items-center rounded-full bg-red-50 px-2 py-1 text-[10px] font-black uppercase text-vault-red"
                }
              >
                {announcement.scopeType === "league"
                  ? "League Announcement"
                  : "Team Announcement"}
              </span>
              <div className="mt-2 text-sm font-black">
                {announcement.title}
              </div>
              <p className="mt-2 text-sm font-bold leading-6 text-slate-600">
                {announcement.body}
              </p>
              <div className="mt-2 text-xs font-bold text-slate-500">
                {announcement.teamName} · {announcement.authorName} · {formatShortDate(announcement.createdAt)}
              </div>
            </div>
          ))
        ) : (
          <p className="text-sm font-bold text-slate-500">No team announcements yet.</p>
        )}
      </div>
    </article>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="min-w-0 rounded-md bg-white px-2 py-2 text-vault-ink shadow-[0_12px_28px_rgba(17,19,24,.14)] sm:px-3">
      <div className="text-xl font-black">{value}</div>
      <div className="mt-1 truncate text-[10px] font-black uppercase text-slate-500">
        {label}
      </div>
    </div>
  );
}

function Signal({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex min-w-0 items-center justify-between gap-4 border-b border-slate-100 pb-2 last:border-0 last:pb-0">
      <span className="font-bold text-slate-500">{label}</span>
      <span className="min-w-0 break-words text-right font-black">{value}</span>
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

function formatShortDate(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    timeZone: APP_TIME_ZONE
  }).format(new Date(value));
}

function formatLabel(value: string) {
  return value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}
