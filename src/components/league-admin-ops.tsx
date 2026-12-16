import Link from "next/link";
import {
  EntitlementBanner,
  EntitlementCard
} from "@/components/league-entitlement-panel";
import type { LeagueEntitlement } from "@/lib/entitlement";
import { APP_TIME_ZONE } from "@/lib/datetime";
import { AccountActions } from "@/components/account-actions";
import { LeagueCompetitionCenter } from "@/components/league-competition-center";
import { LeagueOfficialGameEditor } from "@/components/league-official-game-editor";
import { LeagueOfficialGameForm } from "@/components/league-official-game-form";
import {
  RegistrationAssignment,
  type RegistrationTeamOption
} from "@/components/league-registration-assignment";
import { LeagueRuleManagement } from "@/components/league-rule-management";
import { RegistrationWindowControls } from "@/components/registration-window-controls";
import { SeasonPoolResolve } from "@/components/season-pool-resolve";
import { LeagueStructureManagement } from "@/components/league-structure-management";
import { LeagueTeamCreateForm } from "@/components/league-team-create-form";
import { LeagueTeamRegistrationForm } from "@/components/league-team-registration-form";
import { LeagueTeamStaffForm } from "@/components/league-team-staff-form";
import { AppHeaderBrand } from "@/components/app-header-brand";
import {
  createLeagueAnnouncement,
  deleteAnnouncement,
  updateAnnouncement,
  removeQueuedLeagueAnnouncement
} from "@/lib/actions/announcements";
import { createScheduledPractice } from "@/lib/actions/games";
import {
  lockLeagueVerifiedResult,
  submitLeagueOfficialResult,
  verifyLeagueSubmittedResult
} from "@/lib/actions/league-review";
import { reviewParentDataRequest } from "@/lib/actions/parent-data-requests";
import type {
  LeagueAdminOpsData,
  LeagueOpsDivision,
  LeagueOpsEvent,
  LeagueOpsParentDataRequest,
  LeagueOpsPlayerRegistration,
  LeagueOpsResultEntryGame,
  LeagueOpsRosterWarning,
  LeagueOpsSeason,
  LeagueOpsSubmittedGame,
  LeagueOpsTeam
} from "@/lib/dashboard";

export type LeagueOpsSectionKey =
  | "overview"
  | "schedule"
  | "teams"
  | "registrations"
  | "structure"
  | "rules"
  | "results"
  | "standings"
  | "announcements"
  | "privacy";

const leagueOpsSections: Array<{
  description: string;
  icon:
    | "dashboard"
    | "calendar"
    | "teams"
    | "registrations"
    | "structure"
    | "rules"
    | "results"
    | "standings"
    | "announcements"
    | "privacy";
  key: LeagueOpsSectionKey;
  label: string;
}> = [
  {
    description: "League health, queues, and operational signals",
    icon: "dashboard",
    key: "overview",
    label: "Overview"
  },
  {
    description: "Seasons, divisions, and lifecycle state",
    icon: "structure",
    key: "structure",
    label: "Structure"
  },
  {
    description: "Audited league rules and equal-play policy",
    icon: "rules",
    key: "rules",
    label: "Rules"
  },
  {
    description: "Pre-roster player pool and assignment readiness",
    icon: "registrations",
    key: "registrations",
    label: "Registrations"
  },
  {
    description: "Registered teams, staff, and roster readiness",
    icon: "teams",
    key: "teams",
    label: "Teams"
  },
  {
    description: "Official games, practices, and event planning",
    icon: "calendar",
    key: "schedule",
    label: "Schedule"
  },
  {
    description: "Post-game entry, review, and locks",
    icon: "results",
    key: "results",
    label: "Results"
  },
  {
    description: "Division standings and manually scheduled postseason rounds",
    icon: "standings",
    key: "standings",
    label: "Standings"
  },
  {
    description: "League-wide weather, facility, schedule, and postseason updates",
    icon: "announcements",
    key: "announcements",
    label: "News"
  },
  {
    description: "Parent requests and roster compliance signals",
    icon: "privacy",
    key: "privacy",
    label: "Privacy"
  }
];

export function isLeagueOpsSection(value: string): value is LeagueOpsSectionKey {
  return leagueOpsSections.some((section) => section.key === value);
}

export function LeagueAdminOpsView({
  data,
  entitlement = null,
  section = "overview",
  uiState
}: {
  data: LeagueAdminOpsData;
  entitlement?: LeagueEntitlement | null;
  section?: LeagueOpsSectionKey;
  uiState?: LeagueOpsUiState;
}) {
  const schedulableTeams = data.teams.filter(
    (team) =>
      team.status !== "archived" &&
      (team.seasonStatus ?? "") === "open" &&
      team.divisionStatus === "active"
  );
  const defaultGameStartsAt = defaultLocalGameTime();
  const defaultPracticeStartsAt = defaultLocalPracticeTime();
  const leagueId = data.league?.id ?? "";

  return (
    <main className="min-h-screen bg-[#eef2f7]">
      <header className="border-b border-white/10 bg-vault-night px-6 py-4 text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <AppHeaderBrand leagueNames={[data.league?.name]} workspace="League Ops" />
          <AccountActions context="League Ops" />
        </div>
      </header>

      <section className="mx-auto grid max-w-[1600px] gap-5 px-3 py-5 sm:px-6 sm:py-6">
        <LeagueOpsSectionNav activeSection={section} leagueId={leagueId} />

        {entitlement ? (
          <EntitlementBanner entitlement={entitlement} leagueId={leagueId} />
        ) : null}
        {entitlement && section === "overview" ? (
          <EntitlementCard entitlement={entitlement} leagueId={leagueId} />
        ) : null}

        <div className="flex min-w-0 flex-col gap-5">
          <LeagueOpsHero data={data} section={section} />
          {renderLeagueOpsSection({
            data,
            defaultGameStartsAt,
            defaultPracticeStartsAt,
            leagueId,
            schedulableTeams,
            section,
            uiState
          })}
        </div>
      </section>
    </main>
  );
}

function LeagueOpsSectionNav({
  activeSection,
  leagueId
}: {
  activeSection: LeagueOpsSectionKey;
  leagueId: string;
}) {
  return (
    <aside className="sticky top-2 z-20 h-fit min-w-0 rounded-panel border border-slate-200 bg-white/95 p-2 shadow-[0_12px_28px_rgba(17,19,24,.08)] backdrop-blur">
      <nav
        aria-label="League Ops sections"
        className="flex gap-2 overflow-x-auto overflow-y-hidden [scrollbar-width:none] [&::-webkit-scrollbar]:hidden"
      >
        {leagueOpsSections.map((item) => {
          const isActive = item.key === activeSection;
          const href =
            item.key === "overview"
              ? `/leagues/${leagueId}/admin`
              : `/leagues/${leagueId}/admin/${item.key}`;

          return (
            <Link
              aria-current={isActive ? "page" : undefined}
              className={[
                "group inline-flex min-h-[58px] min-w-[76px] shrink-0 flex-col items-center justify-center gap-1 rounded-md px-2 py-2 text-center text-[11px] font-black uppercase leading-none transition sm:min-w-[88px]",
                isActive
                  ? "bg-vault-night text-white shadow-[0_14px_30px_rgba(17,19,24,.16)]"
                  : "bg-slate-50 text-slate-600 hover:bg-white hover:text-vault-red hover:shadow-sm"
              ].join(" ")}
              href={href}
              key={item.key}
              title={item.description}
            >
              <LeagueOpsNavIcon icon={item.icon} />
              <span>{item.label}</span>
            </Link>
          );
        })}
      </nav>
    </aside>
  );
}

function LeagueOpsHero({
  data,
  section
}: {
  data: LeagueAdminOpsData;
  section: LeagueOpsSectionKey;
}) {
  const activeSection = leagueOpsSections.find((item) => item.key === section);

  return (
    <section className="relative overflow-hidden rounded-panel bg-[linear-gradient(115deg,#111318_0%,#23191e_54%,#bb171e_100%)] p-5 text-white shadow-[0_22px_55px_rgba(17,19,24,.13)] sm:p-8">
      <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-1/2 border-l border-white/10 bg-[linear-gradient(90deg,rgba(255,255,255,.12)_1px,transparent_1px),linear-gradient(0deg,rgba(255,255,255,.08)_1px,transparent_1px)] bg-[length:42px_42px] md:block" />
      <div className="relative z-10">
        <div className="text-xs font-black uppercase text-vault-gold">
          League Ops · {activeSection?.label ?? "Overview"}
        </div>
        <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
          <div className="min-w-0">
            <h1 className="text-3xl font-black uppercase leading-none sm:text-5xl">
              {data.league?.name ?? "League"}
            </h1>
            <p className="mt-4 max-w-2xl text-slate-300">
              {activeSection?.description ??
                "Manage league operations from one accountable surface."}
            </p>
            <div className="mt-4 text-sm font-bold text-slate-300">
              {data.league?.organizationName}
            </div>
          </div>
          <div className="grid w-full min-w-0 grid-cols-2 gap-2 text-center sm:grid-cols-6 sm:gap-3 lg:w-auto">
            <Metric
              href={`/leagues/${data.league?.id ?? ""}/admin/teams`}
              label="Teams"
              value={data.summary.teams}
            />
            <Metric
              href={`/leagues/${data.league?.id ?? ""}/admin/schedule`}
              label="Events"
              value={data.summary.upcomingEvents}
            />
            <Metric
              href={`/leagues/${data.league?.id ?? ""}/admin/results`}
              label="Score Review"
              value={data.resultEntryGames.length + data.submittedGames.length}
            />
            <Metric
              href={`/leagues/${data.league?.id ?? ""}/admin/privacy`}
              label="Warnings"
              value={data.summary.rosterWarnings}
            />
            <Metric
              href={`/leagues/${data.league?.id ?? ""}/admin/privacy`}
              label="Privacy Requests"
              value={data.summary.parentDataRequests}
            />
            <Metric
              href={`/leagues/${data.league?.id ?? ""}/admin/announcements`}
              label="News"
              value={data.announcements.length}
            />
          </div>
        </div>
      </div>
    </section>
  );
}

function renderLeagueOpsSection({
  data,
  defaultGameStartsAt,
  defaultPracticeStartsAt,
  leagueId,
  schedulableTeams,
  section,
  uiState
}: {
  data: LeagueAdminOpsData;
  defaultGameStartsAt: string;
  defaultPracticeStartsAt: string;
  leagueId: string;
  schedulableTeams: LeagueOpsTeam[];
  section: LeagueOpsSectionKey;
  uiState?: LeagueOpsUiState;
}) {
  if (section === "schedule") {
    return (
      <ScheduleOpsSection
        data={data}
        defaultGameStartsAt={defaultGameStartsAt}
        defaultPracticeStartsAt={defaultPracticeStartsAt}
        leagueId={leagueId}
        schedulableTeams={schedulableTeams}
      />
    );
  }

  if (section === "teams") {
    return <TeamsOpsSection data={data} leagueId={leagueId} />;
  }

  if (section === "registrations") {
    return <RegistrationsOpsSection data={data} leagueId={leagueId} />;
  }

  if (section === "structure") {
    return (
      <LeagueStructureManagement
        divisions={data.divisions}
        leagueId={leagueId}
        seasons={data.seasons}
      />
    );
  }

  if (section === "rules") {
    return data.league ? <LeagueRuleManagement leagueId={leagueId} rules={data.league.rules} /> : null;
  }

  if (section === "results") {
    return <ResultsOpsSection data={data} leagueId={leagueId} />;
  }

  if (section === "standings") {
    return (
      <LeagueCompetitionCenter
        divisions={data.divisions}
        games={data.competitionGames}
        leagueId={leagueId}
        seasons={data.seasons}
        teams={data.teams}
        tieBreakPolicy={data.league?.rules.tieBreakPolicy ?? ""}
      />
    );
  }

  if (section === "announcements") {
    return <LeagueAnnouncementsSection data={data} leagueId={leagueId} />;
  }

  if (section === "privacy") {
    return <PrivacyOpsSection data={data} leagueId={leagueId} uiState={uiState} />;
  }

  return <LeagueOpsOverview data={data} leagueId={leagueId} />;
}

type LeagueOpsUiState = {
  openPrivacyRequestId?: string;
};

function LeagueOpsOverview({
  data,
  leagueId
}: {
  data: LeagueAdminOpsData;
  leagueId: string;
}) {
  return (
    <section className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
      <div className="grid min-w-0 auto-rows-max content-start gap-6">
        <article className="overflow-hidden rounded-panel border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 p-5">
            <h2 className="text-2xl font-black">Operational Areas</h2>
            <p className="mt-1 text-sm font-bold text-slate-500">
              Jump into the league function that needs attention
            </p>
          </div>
          <div className="grid gap-3 p-5 md:grid-cols-2">
            <OpsAreaCard
              href={`/leagues/${leagueId}/admin/schedule`}
              label="Schedule"
              value={`${data.summary.upcomingEvents} Upcoming`}
            />
            <OpsAreaCard
              href={`/leagues/${leagueId}/admin/teams`}
              label="Teams"
              value={`${data.summary.teams} Registered`}
            />
            <OpsAreaCard
              href={`/leagues/${leagueId}/admin/registrations`}
              label="Registrations"
              value={`${data.summary.playerRegistrations} Open`}
            />
            <OpsAreaCard
              href={`/leagues/${leagueId}/admin/structure`}
              label="Season"
              value={`${data.seasons.length} Season${data.seasons.length === 1 ? "" : "s"}`}
            />
            <OpsAreaCard
              href={`/leagues/${leagueId}/admin/results`}
              label="Score Review"
              value={`${data.resultEntryGames.length + data.submittedGames.length} Open`}
            />
            <OpsAreaCard
              href={`/leagues/${leagueId}/admin/privacy`}
              label="Privacy"
              value={`${data.summary.parentDataRequests} Privacy Request${data.summary.parentDataRequests === 1 ? "" : "s"}`}
            />
          </div>
        </article>

        <UpcomingEventsPanel events={data.upcomingEvents} />
      </div>

      <aside className="grid min-w-0 content-start gap-5">
        <OfficialResultsPanel games={data.submittedGames} leagueId={leagueId} />
        <RosterReadinessPanel leagueId={leagueId} warnings={data.rosterWarnings} />
      </aside>
    </section>
  );
}

function ScheduleOpsSection({
  data,
  defaultGameStartsAt,
  defaultPracticeStartsAt,
  leagueId,
  schedulableTeams
}: {
  data: LeagueAdminOpsData;
  defaultGameStartsAt: string;
  defaultPracticeStartsAt: string;
  leagueId: string;
  schedulableTeams: LeagueOpsTeam[];
}) {
  return (
    <section className="grid min-w-0 gap-6">
      <article className="flex flex-wrap items-center justify-between gap-4 rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
        <div className="min-w-0">
          <h2 className="text-2xl font-black">Schedule Publishing</h2>
          <p className="mt-1 text-sm font-bold text-slate-500">
            Download the current league schedule for calendar review
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            className="inline-flex min-h-11 items-center justify-center rounded-md border border-slate-200 bg-white px-5 text-sm font-black text-vault-ink shadow-[0_14px_30px_rgba(17,19,24,.08)] transition hover:border-vault-red hover:text-vault-red"
            href={`/leagues/${leagueId}/schedule`}
          >
            Print Schedule
          </Link>
          <Link
            className="inline-flex min-h-11 items-center justify-center rounded-md bg-vault-night px-5 text-sm font-black text-white shadow-[0_14px_30px_rgba(17,19,24,.14)] transition hover:bg-black"
            href={`/leagues/${leagueId}/schedule/calendar.ics`}
          >
            Export League ICS
          </Link>
        </div>
      </article>

      <div className="grid min-w-0 gap-6 xl:grid-cols-2">
        <details className="group min-w-0 overflow-hidden rounded-panel border border-slate-200 bg-white shadow-sm transition open:border-vault-red/40 open:shadow-md">
          <summary className="cursor-pointer list-none p-5 transition hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-2xl font-black">Schedule Official Game</h2>
                <p className="mt-1 text-sm font-bold text-slate-500">
                  Create official games from registered league teams only
                </p>
              </div>
              <span
                aria-hidden="true"
                className="shrink-0 text-2xl font-black leading-none text-vault-night transition group-open:rotate-90"
              >
                ›
              </span>
            </div>
          </summary>
          <div className="border-t border-slate-200 px-5 pb-5">
            <LeagueOfficialGameForm
              defaultStartsAt={defaultGameStartsAt}
              leagueId={leagueId}
              teams={schedulableTeams}
            />
          </div>
        </details>

        <details className="group min-w-0 overflow-hidden rounded-panel border border-slate-200 bg-white shadow-sm transition open:border-vault-red/40 open:shadow-md">
          <summary className="cursor-pointer list-none p-5 transition hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-2xl font-black">Schedule Practice</h2>
                <p className="mt-1 text-sm font-bold text-slate-500">
                  Add team practices for reminders and planning context
                </p>
              </div>
              <span
                aria-hidden="true"
                className="shrink-0 text-2xl font-black leading-none text-vault-night transition group-open:rotate-90"
              >
                ›
              </span>
            </div>
          </summary>
          <div className="border-t border-slate-200 px-5 pb-5">
            <PracticeScheduleForm
              defaultPracticeStartsAt={defaultPracticeStartsAt}
              leagueId={leagueId}
              teams={schedulableTeams}
            />
          </div>
        </details>
      </div>

      <UpcomingEventsPanel
        events={data.upcomingEvents}
        leagueId={leagueId}
        teams={schedulableTeams}
      />
    </section>
  );
}

function RegistrationsOpsSection({
  data,
  leagueId
}: {
  data: LeagueAdminOpsData;
  leagueId: string;
}) {
  const groups = groupPlayerRegistrationsByDivision(data.playerRegistrations);
  const openCount = data.playerRegistrations.filter((registration) =>
    ["pending", "reviewed", "waitlisted"].includes(registration.registrationStatus)
  ).length;
  const assignedCount = data.playerRegistrations.filter(
    (registration) => registration.registrationStatus === "assigned"
  ).length;

  return (
    <section className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
      <article className="overflow-hidden rounded-panel border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 p-5">
          <div className="text-xs font-black uppercase text-vault-red">
            Pre-roster assignment pool
          </div>
          <h2 className="mt-1 text-2xl font-black">Player Registrations</h2>
          <p className="mt-1 text-sm font-bold leading-6 text-slate-500">
            Review signups before they become official team roster spots. Assign a
            registration to an existing team to stage it for roster creation; the
            guardian invite and roster spot are still created separately.
          </p>
        </div>
        <div className="grid gap-3 p-4 sm:p-5">
          {groups.length ? (
            groups.map((group) => (
              <RegistrationDivisionGroup
                group={group}
                key={group.key}
                leagueId={leagueId}
                teams={data.teams}
              />
            ))
          ) : (
            <p className="text-sm font-bold text-slate-500">
              No player registrations are waiting for assignment.
            </p>
          )}
        </div>
      </article>

      <aside className="grid gap-5 self-start">
        <div className="rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-2xl font-black">Registration Window</h2>
          <p className="mt-1 text-sm font-bold leading-6 text-slate-500">
            Open a season to accept signups, then share its embed link. Closing the
            window stops new submissions even if the form is still embedded on the
            league&rsquo;s site.
          </p>
          <div className="mt-4">
            <RegistrationWindowControls
              leagueId={leagueId}
              windows={data.registrationWindows}
            />
          </div>
        </div>

        <div className="rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-2xl font-black">Pool Readiness</h2>
          <div className="mt-5 grid gap-3 text-sm">
            <Signal label="Open records" value={openCount} />
            <Signal label="Assigned" value={assignedCount} />
            <Signal label="Groups" value={groups.length} />
          </div>
          <div className="mt-5 rounded-md border border-slate-200 bg-slate-50 p-4 text-sm font-bold leading-6 text-slate-600">
            Registration records are intentionally not parent portal access. A league or
            team admin must assign a child to an official roster before guardian consent
            and parent invites begin.
          </div>
        </div>
      </aside>
    </section>
  );
}

type RegistrationDivisionGroupData = {
  divisionLabel: string;
  key: string;
  openCount: number;
  registrations: LeagueOpsPlayerRegistration[];
  seasonLabel: string;
  seasonStatus: LeagueOpsPlayerRegistration["seasonStatus"];
};

// Terminal outcomes (assigned, withdrawn, not placed) don't count as open work.
function isOpenRegistration(registration: LeagueOpsPlayerRegistration) {
  return ["pending", "reviewed", "waitlisted"].includes(registration.registrationStatus);
}

function groupPlayerRegistrationsByDivision(
  registrations: LeagueOpsPlayerRegistration[]
): RegistrationDivisionGroupData[] {
  const groups = new Map<string, RegistrationDivisionGroupData>();

  for (const registration of registrations) {
    const key = [
      registration.seasonId,
      registration.divisionId ?? "no-division"
    ].join(":");
    const existing = groups.get(key);

    if (existing) {
      existing.registrations.push(registration);
      if (isOpenRegistration(registration)) {
        existing.openCount += 1;
      }
      continue;
    }

    groups.set(key, {
      divisionLabel: registration.divisionName ?? "Unassigned Division",
      key,
      openCount: isOpenRegistration(registration) ? 1 : 0,
      registrations: [registration],
      seasonLabel: registration.seasonName,
      seasonStatus: registration.seasonStatus
    });
  }

  return Array.from(groups.values()).sort((a, b) => {
    const seasonDifference =
      seasonLabelChronologyValue(b.seasonLabel) - seasonLabelChronologyValue(a.seasonLabel);

    if (seasonDifference !== 0) {
      return seasonDifference;
    }

    return a.divisionLabel.localeCompare(b.divisionLabel);
  });
}

function RegistrationDivisionGroup({
  group,
  leagueId,
  teams
}: {
  group: RegistrationDivisionGroupData;
  leagueId: string;
  teams: LeagueOpsTeam[];
}) {
  const seasonId = group.registrations[0]?.seasonId ?? null;
  const divisionId = group.registrations[0]?.divisionId ?? null;
  const candidateTeams: RegistrationTeamOption[] = teams
    .filter(
      (team) =>
        team.status !== "archived" &&
        team.seasonId === seasonId &&
        (divisionId === null || team.divisionId === null || team.divisionId === divisionId)
    )
    .map((team) => ({ id: team.id, name: team.name }));

  return (
    <details className="group overflow-hidden rounded-panel border border-slate-200 bg-slate-50 transition open:border-vault-red/40 open:bg-white open:shadow-sm">
      <summary className="cursor-pointer list-none p-4 transition hover:bg-white [&::-webkit-details-marker]:hidden">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2 text-xs font-black uppercase text-vault-red">
              {group.seasonLabel}
              {group.seasonStatus !== "open" ? (
                <span className="rounded-full bg-slate-200 px-2 py-0.5 text-[10px] font-black uppercase tracking-wide text-slate-600">
                  Season {group.seasonStatus}
                </span>
              ) : null}
            </div>
            <h3 className="mt-1 text-xl font-black">{group.divisionLabel}</h3>
            <div className="mt-2 flex flex-wrap gap-2 text-xs font-black uppercase text-slate-500">
              <span className="rounded-full bg-white px-2 py-1">
                {group.registrations.length} registration
                {group.registrations.length === 1 ? "" : "s"}
              </span>
              <span className="rounded-full bg-white px-2 py-1">
                {group.openCount} open
              </span>
            </div>
          </div>
          <span
            aria-hidden="true"
            className="shrink-0 text-2xl font-black leading-none text-vault-night transition group-open:rotate-90"
          >
            ›
          </span>
        </div>
      </summary>
      {group.seasonStatus === "closed" && group.openCount > 0 && seasonId ? (
        <SeasonPoolResolve
          leagueId={leagueId}
          seasonId={seasonId}
          seasonName={group.seasonLabel}
        />
      ) : null}
      <div className="divide-y-2 divide-vault-red/60 border-t border-slate-200 bg-white">
        {group.registrations.map((registration) => (
          <RegistrationRow
            candidateTeams={candidateTeams}
            key={registration.id}
            leagueId={leagueId}
            registration={registration}
          />
        ))}
      </div>
    </details>
  );
}

function RegistrationRow({
  candidateTeams,
  leagueId,
  registration
}: {
  candidateTeams: RegistrationTeamOption[];
  leagueId: string;
  registration: LeagueOpsPlayerRegistration;
}) {
  return (
    <div className="grid gap-4 p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_220px]">
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <RegistrationStatusBadge status={registration.registrationStatus} />
          <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-black uppercase text-slate-600">
            {formatLabel(registration.skillLevel ?? "unknown")}
          </span>
          <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-black uppercase text-slate-600">
            {formatLabel(registration.source)}
          </span>
        </div>
        <h4 className="mt-2 text-lg font-black">{registration.playerName}</h4>
        <p className="mt-1 text-sm font-bold text-slate-500">
          Grade {registration.grade ?? "--"} · Born {formatDateOnly(registration.birthdate)}
        </p>
        <p className="mt-2 break-words text-sm font-bold leading-6 text-slate-600">
          Guardian: {registration.guardianName} · {registration.guardianEmail}
        </p>
        {registration.requestedTeammate ||
        registration.preferredCoach ||
        registration.preferredTeam ? (
          <div className="mt-3 grid gap-2 rounded-md bg-slate-50 p-3 text-sm font-bold text-slate-600">
            {registration.requestedTeammate ? (
              <div>Teammate/family request: {registration.requestedTeammate}</div>
            ) : null}
            {registration.preferredCoach ? (
              <div>Preferred coach: {registration.preferredCoach}</div>
            ) : null}
            {registration.preferredTeam ? (
              <div>Preferred team: {registration.preferredTeam}</div>
            ) : null}
          </div>
        ) : null}
        {registration.balancingNotes ? (
          <p className="mt-3 text-sm leading-6 text-slate-600">
            {registration.balancingNotes}
          </p>
        ) : null}
      </div>
      <div className="grid content-start gap-2 text-sm">
        <Signal label="Payment" value={formatLabel(registration.paymentStatus)} />
        <Signal label="Waiver" value={formatLabel(registration.waiverStatus)} />
        <Signal
          label="Assigned"
          value={registration.assignedTeamName ?? "Not yet"}
        />
        <RegistrationAssignment
          candidateTeams={candidateTeams}
          leagueId={leagueId}
          registration={registration}
        />
      </div>
    </div>
  );
}

function RegistrationStatusBadge({
  status
}: {
  status: LeagueOpsPlayerRegistration["registrationStatus"];
}) {
  const style =
    status === "assigned"
      ? "bg-emerald-50 text-emerald-700"
      : status === "reviewed"
        ? "bg-sky-50 text-sky-700"
        : status === "waitlisted"
          ? "bg-amber-50 text-amber-700"
          : status === "withdrawn"
            ? "bg-red-50 text-vault-red"
            : "bg-slate-100 text-slate-600";

  return (
    <span className={`rounded-full px-2 py-1 text-xs font-black uppercase ${style}`}>
      {formatLabel(status)}
    </span>
  );
}

function TeamsOpsSection({
  data,
  leagueId
}: {
  data: LeagueAdminOpsData;
  leagueId: string;
}) {
  return (
    <section className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
      <TeamsPanel data={data} leagueId={leagueId} />
      <details className="group min-w-0 self-start overflow-hidden rounded-panel border border-slate-200 bg-white shadow-sm transition open:border-vault-red/40 open:shadow-md">
        <summary className="cursor-pointer list-none p-5 transition hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-2xl font-black">Register Team</h2>
              <p className="mt-1 text-sm font-bold text-slate-500">
                Add teams to the official opponent registry
              </p>
            </div>
            <span
              aria-hidden="true"
              className="shrink-0 text-2xl font-black leading-none text-vault-night transition group-open:rotate-90"
            >
              ›
            </span>
          </div>
        </summary>
        <div className="border-t border-slate-200 px-5 pb-5">
          <LeagueTeamCreateForm
            divisions={data.divisions}
            leagueId={leagueId}
            seasons={data.seasons}
          />
        </div>
      </details>
    </section>
  );
}

function ResultsOpsSection({
  data,
  leagueId
}: {
  data: LeagueAdminOpsData;
  leagueId: string;
}) {
  return (
    <section className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
      <RecordFinalScorePanel games={data.resultEntryGames} leagueId={leagueId} />
      <OfficialResultsPanel games={data.submittedGames} leagueId={leagueId} />
    </section>
  );
}

function PrivacyOpsSection({
  data,
  leagueId,
  uiState
}: {
  data: LeagueAdminOpsData;
  leagueId: string;
  uiState?: LeagueOpsUiState;
}) {
  return (
    <section className="grid min-w-0 gap-6 xl:grid-cols-[minmax(0,1fr)_380px]">
      <ParentPrivacyPanel
        openRequestId={uiState?.openPrivacyRequestId}
        requests={data.parentDataRequests}
        leagueId={leagueId}
      />
      <RosterReadinessPanel leagueId={leagueId} warnings={data.rosterWarnings} />
    </section>
  );
}

function PracticeScheduleForm({
  defaultPracticeStartsAt,
  leagueId,
  teams
}: {
  defaultPracticeStartsAt: string;
  leagueId: string;
  teams: LeagueOpsTeam[];
}) {
  return (
    <form action={createScheduledPractice} className="mt-5 flex flex-1 flex-col gap-4">
      <input name="leagueId" type="hidden" value={leagueId} />
      <label className="grid min-w-0 gap-1 text-sm font-bold text-slate-600">
        Team
        <select
          className="h-11 min-w-0 rounded-md border border-slate-200 bg-white px-3 font-bold text-vault-ink"
          name="teamId"
          required
        >
          <option value="">Choose team</option>
          {teams.map((team) => (
            <option key={team.id} value={team.id}>
              {team.name}
            </option>
          ))}
        </select>
      </label>

      <div className="grid gap-4 md:grid-cols-[minmax(0,1fr)_130px]">
        <label className="grid min-w-0 gap-1 text-sm font-bold text-slate-600">
          Practice date and time
          <input
            className="h-11 min-w-0 rounded-md border border-slate-200 bg-white px-3 font-bold text-vault-ink"
            defaultValue={defaultPracticeStartsAt}
            name="startsAt"
            required
            type="datetime-local"
          />
        </label>

        <label className="grid min-w-0 gap-1 text-sm font-bold text-slate-600">
          Duration
          <input
            className="h-11 min-w-0 rounded-md border border-slate-200 bg-white px-3 font-bold text-vault-ink"
            defaultValue={90}
            max={240}
            min={15}
            name="durationMin"
            required
            type="number"
          />
        </label>
      </div>

      <label className="grid min-w-0 gap-1 text-sm font-bold text-slate-600">
        Location
        <input
          className="h-11 min-w-0 rounded-md border border-slate-200 bg-white px-3 font-bold text-vault-ink"
          name="location"
          placeholder="Example: Central Gym - Court A"
        />
      </label>

      <label className="grid min-w-0 gap-1 text-sm font-bold text-slate-600">
        Notes
        <textarea
          className="min-h-20 min-w-0 rounded-md border border-slate-200 bg-white px-3 py-2 font-medium text-vault-ink"
          name="notes"
          placeholder="Optional: focus area, court notes, or what players should bring."
        />
      </label>

      <button
        className="mt-auto min-h-11 rounded-md bg-vault-red px-5 text-sm font-black text-white shadow-[0_14px_30px_rgba(187,23,30,.22)] transition hover:bg-red-700"
        type="submit"
      >
        Create Practice
      </button>
    </form>
  );
}

function TeamsPanel({
  data,
  leagueId
}: {
  data: LeagueAdminOpsData;
  leagueId: string;
}) {
  const groups = groupTeamsByDivision(data.teams, data.seasons);

  return (
    <article className="self-start overflow-hidden rounded-panel border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-200 p-5">
        <h2 className="text-2xl font-black">Teams</h2>
        <p className="mt-1 text-sm font-bold text-slate-500">
          Registered teams grouped by season and division
        </p>
      </div>
      <div className="grid gap-3 p-4 sm:p-5">
        {groups.length ? (
          groups.map((group) => (
            <TeamDivisionGroup
              divisions={data.divisions}
              group={group}
              key={group.key}
              leagueId={leagueId}
              seasons={data.seasons}
              staffCandidates={data.staffCandidates}
            />
          ))
        ) : (
          <p className="text-sm font-bold text-slate-500">No teams registered.</p>
        )}
      </div>
    </article>
  );
}

type TeamDivisionGroupData = {
  activePlayers: number;
  divisionLabel: string;
  key: string;
  rosterWarnings: number;
  seasonEndsOn: string | null;
  seasonLabel: string;
  seasonStartsOn: string | null;
  seasonStatus: LeagueOpsSeason["status"] | null;
  staffCount: number;
  teams: LeagueOpsTeam[];
};

function groupTeamsByDivision(
  teams: LeagueOpsTeam[],
  seasons: LeagueOpsSeason[]
): TeamDivisionGroupData[] {
  const groups = new Map<string, TeamDivisionGroupData>();
  const seasonById = new Map(seasons.map((season) => [season.id, season]));

  for (const team of teams) {
    const season = team.seasonId ? seasonById.get(team.seasonId) : null;
    const key = [
      team.seasonId ?? "no-season",
      team.divisionId ?? team.ageGroup ?? "no-division"
    ].join(":");
    const existing = groups.get(key);

    if (existing) {
      existing.activePlayers += team.activePlayers;
      existing.rosterWarnings += team.rosterWarnings;
      existing.staffCount += team.staff.length;
      existing.teams.push(team);
      continue;
    }

    groups.set(key, {
      activePlayers: team.activePlayers,
      divisionLabel: team.divisionName ?? team.ageGroup ?? "Unassigned Division",
      key,
      rosterWarnings: team.rosterWarnings,
      seasonEndsOn: season?.endsOn ?? null,
      seasonLabel: team.seasonName ?? "Unassigned Season",
      seasonStartsOn: season?.startsOn ?? null,
      seasonStatus: season?.status ?? team.seasonStatus,
      staffCount: team.staff.length,
      teams: [team]
    });
  }

  return Array.from(groups.values()).sort(compareTeamDivisionGroups);
}

function compareTeamDivisionGroups(
  a: TeamDivisionGroupData,
  b: TeamDivisionGroupData
) {
  const statusDifference =
    seasonStatusRank(a.seasonStatus) - seasonStatusRank(b.seasonStatus);

  if (statusDifference !== 0) {
    return statusDifference;
  }

  const aDate = seasonDateValue(a);
  const bDate = seasonDateValue(b);

  if (aDate !== bDate) {
    return bDate - aDate;
  }

  const seasonLabelDifference = a.seasonLabel.localeCompare(b.seasonLabel);

  if (seasonLabelDifference !== 0) {
    return seasonLabelDifference;
  }

  return a.divisionLabel.localeCompare(b.divisionLabel);
}

function seasonStatusRank(status: LeagueOpsSeason["status"] | null) {
  if (status === "open") {
    return 0;
  }

  if (status === "closed") {
    return 1;
  }

  if (status === "archived") {
    return 2;
  }

  return 3;
}

function seasonDateValue(group: TeamDivisionGroupData) {
  const value = group.seasonStartsOn ?? group.seasonEndsOn;

  if (!value) {
    return seasonLabelChronologyValue(group.seasonLabel);
  }

  const timestamp = Date.parse(`${value}T00:00:00Z`);

  return Number.isNaN(timestamp) ? seasonLabelChronologyValue(group.seasonLabel) : timestamp;
}

function seasonLabelChronologyValue(label: string) {
  const yearMatch = label.match(/\b(20\d{2})\b/);
  const year = yearMatch ? Number(yearMatch[1]) : 0;
  const normalized = label.toLowerCase();
  const seasonRank = normalized.includes("fall")
    ? 3
    : normalized.includes("summer")
      ? 2
      : normalized.includes("spring")
        ? 1
        : normalized.includes("winter")
          ? 0
          : -1;

  return year * 10 + seasonRank;
}

function TeamDivisionGroup({
  divisions,
  group,
  leagueId,
  seasons,
  staffCandidates
}: {
  divisions: LeagueOpsDivision[];
  group: TeamDivisionGroupData;
  leagueId: string;
  seasons: LeagueOpsSeason[];
  staffCandidates: LeagueAdminOpsData["staffCandidates"];
}) {
  return (
    <details className="group overflow-hidden rounded-panel border border-slate-200 bg-slate-50 transition open:border-vault-red/40 open:bg-white open:shadow-sm">
      <summary className="cursor-pointer list-none p-4 transition hover:bg-white [&::-webkit-details-marker]:hidden">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="text-xs font-black uppercase text-vault-red">
              {group.seasonLabel}
            </div>
            <h3 className="mt-1 text-xl font-black">{group.divisionLabel}</h3>
            <div className="mt-2 flex flex-wrap gap-2 text-xs font-black uppercase text-slate-500">
              <span className="rounded-full bg-white px-2 py-1">
                {group.teams.length} team{group.teams.length === 1 ? "" : "s"}
              </span>
              <span className="rounded-full bg-white px-2 py-1">
                {group.activePlayers} active players
              </span>
              <span className="rounded-full bg-white px-2 py-1">
                {group.staffCount} staff assigned
              </span>
              {group.rosterWarnings > 0 ? (
                <span className="rounded-full bg-red-50 px-2 py-1 text-vault-red">
                  {group.rosterWarnings} roster signal
                  {group.rosterWarnings === 1 ? "" : "s"}
                </span>
              ) : null}
            </div>
          </div>
          <span
            aria-hidden="true"
            className="shrink-0 text-2xl font-black leading-none text-vault-night transition group-open:rotate-90"
          >
            ›
          </span>
        </div>
      </summary>
      <div className="divide-y-2 divide-vault-red/60 border-t border-slate-200 bg-white">
        {group.teams.map((team) => (
          <TeamRow
            divisions={divisions}
            key={team.id}
            leagueId={leagueId}
            seasons={seasons}
            staffCandidates={staffCandidates}
            team={team}
          />
        ))}
      </div>
    </details>
  );
}

function UpcomingEventsPanel({
  events,
  leagueId,
  teams
}: {
  events: LeagueOpsEvent[];
  leagueId?: string;
  teams?: LeagueOpsTeam[];
}) {
  return (
    <article className="self-start overflow-hidden rounded-panel border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-200 p-5">
        <h2 className="text-2xl font-black">Upcoming Events</h2>
        <p className="mt-1 text-sm font-bold text-slate-500">
          League-wide games and practices coming next
        </p>
      </div>
      <div className="divide-y-2 divide-vault-red/60">
        {events.length ? (
          events.map((event) => (
            <EventRow
              event={event}
              key={event.id}
              leagueId={leagueId}
              teams={teams}
            />
          ))
        ) : (
          <p className="p-5 text-sm font-bold text-slate-500">No upcoming events.</p>
        )}
      </div>
    </article>
  );
}

function RecordFinalScorePanel({
  games,
  leagueId
}: {
  games: LeagueOpsResultEntryGame[];
  leagueId: string;
}) {
  return (
    <article className="self-start overflow-hidden rounded-panel border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-200 p-5">
        <h2 className="text-2xl font-black">Record Final Score</h2>
        <p className="mt-1 text-sm font-bold text-slate-500">
          Manual post-game entry does not require an uploaded scoresheet
        </p>
      </div>
      <div className="divide-y-2 divide-vault-red/60">
        {games.length ? (
          games.map((game) => (
            <ResultEntryRow game={game} key={game.id} leagueId={leagueId} />
          ))
        ) : (
          <p className="p-5 text-sm font-bold text-slate-500">
            No completed official games need a final score.
          </p>
        )}
      </div>
    </article>
  );
}

function OfficialResultsPanel({
  games,
  leagueId
}: {
  games: LeagueOpsSubmittedGame[];
  leagueId: string;
}) {
  return (
    <article className="min-w-0 rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-2xl font-black">Official Results</h2>
      <p className="mt-3 text-sm font-bold leading-6 text-slate-600">
        Verify a league-admin entered result, then lock the official game record.
        Locked results retain their recorded review history here.
      </p>
      <div className="mt-4 grid gap-3">
        {games.length ? (
          games.map((game) => (
            <ResultReviewItem game={game} key={game.id} leagueId={leagueId} />
          ))
        ) : (
          <p className="text-sm font-bold text-slate-500">
            No official results have been recorded.
          </p>
        )}
      </div>
    </article>
  );
}

function ParentPrivacyPanel({
  leagueId,
  openRequestId,
  requests
}: {
  leagueId: string;
  openRequestId?: string;
  requests: LeagueOpsParentDataRequest[];
}) {
  return (
    <article className="min-w-0 rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-2xl font-black">Parent Privacy Requests</h2>
      <p className="mt-2 text-sm font-bold leading-6 text-slate-500">
        Review data-access and deletion requests without automatically changing
        official league records.
      </p>
      <div className="mt-4 grid gap-3">
        {requests.length ? (
          requests.map((request) => (
            <ParentDataRequestItem
              defaultOpen={request.id === openRequestId}
              key={request.id}
              leagueId={leagueId}
              request={request}
            />
          ))
        ) : (
          <p className="text-sm font-bold text-slate-500">
            No parent privacy requests have been submitted.
          </p>
        )}
      </div>
    </article>
  );
}

function RosterReadinessPanel({
  leagueId,
  warnings
}: {
  leagueId: string;
  warnings: LeagueOpsRosterWarning[];
}) {
  const missingGuardianWarnings = warnings.filter(
    (warning) => normalizeRosterWarningType(warning.warningType) === "missing guardian"
  );
  const missingConsentWarnings = warnings.filter(
    (warning) => normalizeRosterWarningType(warning.warningType) === "missing consent"
  );
  const otherWarnings = warnings.filter((warning) => {
    const warningType = normalizeRosterWarningType(warning.warningType);
    return warningType !== "missing guardian" && warningType !== "missing consent";
  });

  return (
    <article className="min-w-0 rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-2xl font-black">Roster Readiness</h2>
      <p className="mt-2 text-sm font-bold leading-6 text-slate-500">
        Review child-access readiness before parent portal access is issued.
      </p>
      <div className="mt-4 grid gap-4">
        <RosterWarningGroup
          collapsible
          emptyText="No teams have players missing guardian links."
          leagueId={leagueId}
          title="Missing Guardian"
          tone="guardian"
          warnings={missingGuardianWarnings}
        />
        <RosterWarningGroup
          collapsible
          emptyText="No teams have linked guardians waiting on consent."
          leagueId={leagueId}
          title="Missing Consent"
          tone="consent"
          warnings={missingConsentWarnings}
        />
        <RosterWarningGroup
          collapsible
          emptyText="No team-level readiness warnings."
          leagueId={leagueId}
          title="Roster Size / Team Signals"
          tone="other"
          warnings={otherWarnings}
        />
      </div>
    </article>
  );
}

function LeagueAnnouncementsSection({
  data,
  leagueId
}: {
  data: LeagueAdminOpsData;
  leagueId: string;
}) {
  return (
    <section className="grid items-start gap-6">
      <article className="overflow-hidden rounded-panel border border-slate-200 bg-white shadow-sm">
        <div className="border-b border-slate-200 p-5">
          <h2 className="text-2xl font-black">Recent Updates</h2>
          <p className="mt-1 text-sm font-bold text-slate-500">
            Review previous league-wide announcements before queueing a new one
          </p>
        </div>
        {data.announcements.length ? (
          <div className="divide-y-2 divide-vault-red/60">
            {data.announcements.map((announcement) => (
              <div className="grid gap-3 p-4" key={announcement.id}>
                <div>
                  <span className="inline-flex items-center rounded-full bg-vault-night px-2 py-1 text-[10px] font-black uppercase text-white">
                    League Announcement
                  </span>
                  <h3 className="mt-2 font-black">{announcement.title}</h3>
                  <p className="mt-1 text-xs font-bold uppercase text-slate-400">
                    {announcement.authorName} · {formatDateTime(announcement.createdAt)}
                  </p>
                </div>
                <p className="text-sm font-bold leading-6 text-slate-600">
                  {announcement.body}
                </p>
                {announcement.canEdit || announcement.canDelete ? (
                  <LeagueAnnouncementOwnerControls
                    announcement={announcement}
                  />
                ) : null}
                <div className="flex flex-wrap items-center gap-2">
                  <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-black uppercase text-slate-600">
                    {announcement.queuedCount} queued
                  </span>
                  <span className="rounded-full bg-emerald-50 px-3 py-1 text-xs font-black uppercase text-emerald-700">
                    {announcement.sentCount} sent
                  </span>
                  {announcement.canRemove ? (
                    <form action={removeQueuedLeagueAnnouncement}>
                      <input name="leagueId" type="hidden" value={leagueId} />
                      <input
                        name="announcementId"
                        type="hidden"
                        value={announcement.id}
                      />
                      <button
                        className="rounded-full border border-red-100 bg-red-50 px-3 py-1 text-xs font-black text-vault-red hover:border-vault-red"
                        type="submit"
                      >
                        Remove Queued
                      </button>
                    </form>
                  ) : null}
                </div>
              </div>
            ))}
          </div>
        ) : (
          <p className="p-5 text-sm font-bold text-slate-500">
            No league-wide announcements yet.
          </p>
        )}
      </article>

      <article className="rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
        <h2 className="text-2xl font-black">League Announcement</h2>
        <p className="mt-1 text-sm font-bold text-slate-500">
          Queue one-way updates for adult coaches, operators, and parents across
          this league.
        </p>
        <form action={createLeagueAnnouncement} className="mt-5 grid gap-4">
          <input name="leagueId" type="hidden" value={leagueId} />
          <label className="grid gap-1 text-sm font-black text-slate-600">
            Title
            <input
              className="h-11 rounded-md border border-slate-200 bg-white px-3 font-bold text-vault-ink"
              maxLength={120}
              name="title"
              placeholder="Weather or facility update"
              required
            />
          </label>
          <label className="grid gap-1 text-sm font-black text-slate-600">
            Message
            <textarea
              className="min-h-32 rounded-md border border-slate-200 bg-white px-3 py-3 font-bold leading-6 text-vault-ink"
              maxLength={1200}
              name="body"
              placeholder="Share the operational update and any action families should take."
              required
            />
          </label>
          <button
            className="min-h-11 rounded-md bg-vault-red px-5 text-sm font-black text-white shadow-[0_12px_24px_rgba(187,23,30,.20)] transition hover:bg-red-700"
            type="submit"
          >
            Queue League Announcement
          </button>
        </form>
      </article>
    </section>
  );
}

function LeagueAnnouncementOwnerControls({
  announcement
}: {
  announcement: LeagueAdminOpsData["announcements"][number];
}) {
  return (
    <div className="grid gap-3 rounded-panel border border-slate-200 bg-slate-50 p-3">
      {announcement.canEdit ? (
        <details>
          <summary className="inline-flex min-h-11 w-full cursor-pointer list-none items-center justify-center rounded-md bg-vault-night px-4 text-center text-xs font-black uppercase text-white shadow-[0_10px_22px_rgba(17,19,24,.18)] transition hover:bg-black [&::-webkit-details-marker]:hidden">
            Edit announcement
          </summary>
          <form action={updateAnnouncement} className="mt-3 grid gap-3">
            <input name="announcementId" type="hidden" value={announcement.id} />
            <input name="scopeId" type="hidden" value={announcement.scopeId} />
            <input name="scopeType" type="hidden" value="league" />
            <label className="grid gap-1 text-xs font-black uppercase text-slate-500">
              Title
              <input
                className="min-h-10 rounded-md border border-slate-200 bg-white px-3 text-sm font-bold normal-case text-vault-ink"
                defaultValue={announcement.title}
                maxLength={120}
                name="title"
                required
              />
            </label>
            <label className="grid gap-1 text-xs font-black uppercase text-slate-500">
              Message
              <textarea
                className="min-h-28 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-bold leading-6 normal-case text-vault-ink"
                defaultValue={announcement.body}
                maxLength={1200}
                name="body"
                required
              />
            </label>
            <button
              className="min-h-11 w-full rounded-md bg-vault-night px-4 text-center text-sm font-black text-white shadow-[0_10px_22px_rgba(17,19,24,.18)] transition hover:bg-black"
              type="submit"
            >
              Save Changes
            </button>
          </form>
        </details>
      ) : null}

      {announcement.canDelete ? (
        <form action={deleteAnnouncement}>
          <input name="announcementId" type="hidden" value={announcement.id} />
          <input name="scopeId" type="hidden" value={announcement.scopeId} />
          <input name="scopeType" type="hidden" value="league" />
          <button
            className="min-h-11 w-full rounded-md bg-vault-red px-4 text-center text-sm font-black text-white shadow-[0_10px_22px_rgba(187,23,30,.22)] transition hover:bg-[#a70f15]"
            type="submit"
          >
            Delete Announcement
          </button>
        </form>
      ) : null}
    </div>
  );
}

function OpsAreaCard({
  href,
  label,
  value
}: {
  href: string;
  label: string;
  value: string;
}) {
  return (
    <Link
      className="group rounded-panel border border-slate-200 bg-white p-4 shadow-[0_10px_24px_rgba(17,19,24,.09)] transition duration-200 hover:-translate-y-0.5 hover:border-vault-red hover:shadow-[0_16px_32px_rgba(17,19,24,.14)] focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-vault-red focus-visible:ring-offset-2 active:translate-y-0 active:shadow-sm"
      href={href}
    >
      <div className="flex items-center justify-between gap-3">
        <div className="text-xs font-black uppercase text-slate-500">{label}</div>
        <span className="inline-flex items-center gap-1 text-[11px] font-black uppercase tracking-wide text-vault-red">
          Open
          <svg
            aria-hidden="true"
            className="h-4 w-4 transition-transform group-hover:translate-x-0.5"
            fill="none"
            stroke="currentColor"
            strokeLinecap="round"
            strokeLinejoin="round"
            strokeWidth="2"
            viewBox="0 0 24 24"
          >
            <path d="m9 18 6-6-6-6" />
          </svg>
        </span>
      </div>
      <div className="mt-2 text-2xl font-black text-vault-ink">{value}</div>
    </Link>
  );
}

function LeagueOpsNavIcon({
  icon
}: {
  icon: (typeof leagueOpsSections)[number]["icon"];
}) {
  if (icon === "calendar") {
    return (
      <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
        <path d="M8 2v4" />
        <path d="M16 2v4" />
        <rect height="18" rx="2" width="18" x="3" y="4" />
        <path d="M3 10h18" />
      </svg>
    );
  }

  if (icon === "teams") {
    return (
      <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
        <path d="M16 21v-2a4 4 0 0 0-4-4H6a4 4 0 0 0-4 4v2" />
        <circle cx="9" cy="7" r="4" />
        <path d="M22 21v-2a4 4 0 0 0-3-3.87" />
        <path d="M16 3.13a4 4 0 0 1 0 7.75" />
      </svg>
    );
  }

  if (icon === "registrations") {
    return (
      <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
        <path d="M16 21v-2a4 4 0 0 0-4-4H7a4 4 0 0 0-4 4v2" />
        <circle cx="9.5" cy="7" r="4" />
        <path d="M17 8h4" />
        <path d="M19 6v4" />
        <path d="M15 18h6" />
      </svg>
    );
  }

  if (icon === "structure") {
    return (
      <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
        <path d="M4 6h16" />
        <path d="M4 12h10" />
        <path d="M4 18h7" />
        <path d="M18 14v6" />
        <path d="M15 17h6" />
      </svg>
    );
  }

  if (icon === "rules") {
    return (
      <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
        <path d="M14 2H6a2 2 0 0 0-2 2v16a2 2 0 0 0 2 2h12a2 2 0 0 0 2-2V8z" />
        <path d="M14 2v6h6" />
        <path d="M8 13h8" />
        <path d="M8 17h6" />
      </svg>
    );
  }

  if (icon === "results") {
    return (
      <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
        <path d="M3 3v18h18" />
        <path d="m19 9-5 5-4-4-3 3" />
      </svg>
    );
  }

  if (icon === "privacy") {
    return (
      <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
        <path d="M12 22s8-4 8-10V5l-8-3-8 3v7c0 6 8 10 8 10z" />
        <path d="m9 12 2 2 4-4" />
      </svg>
    );
  }

  if (icon === "standings") {
    return (
      <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
        <path d="M4 20V10" />
        <path d="M10 20V4" />
        <path d="M16 20v-7" />
        <path d="M22 20H2" />
      </svg>
    );
  }

  if (icon === "announcements") {
    return (
      <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
        <path d="m3 11 18-5v12L3 14z" />
        <path d="M11.6 16.4 13 21H8l-1.8-5.5" />
      </svg>
    );
  }

  return (
    <svg className="h-5 w-5" fill="none" stroke="currentColor" strokeWidth="2" viewBox="0 0 24 24">
      <path d="M3 13h8V3H3z" />
      <path d="M13 21h8V11h-8z" />
      <path d="M13 9h8V3h-8z" />
      <path d="M3 21h8v-6H3z" />
    </svg>
  );
}

function ParentDataRequestItem({
  defaultOpen = false,
  leagueId,
  request
}: {
  defaultOpen?: boolean;
  leagueId: string;
  request: LeagueOpsParentDataRequest;
}) {
  const isSubmitted = request.status === "submitted";
  const isInReview = request.status === "in_review";

  return (
    <details
      className="group rounded-panel border border-slate-200 bg-slate-50 p-3 shadow-sm"
      open={defaultOpen}
    >
      <summary className="cursor-pointer list-none [&::-webkit-details-marker]:hidden">
        <div className="flex items-center justify-between gap-3">
          <div className="min-w-0">
            <div className="flex flex-wrap items-center gap-2">
              <span className="text-xs font-black uppercase text-slate-500">
                {request.requestType === "access" ? "Data access" : "Deletion review"}
              </span>
              <PrivacyStatus status={request.status} />
            </div>
            <p className="mt-2 text-sm font-black leading-6 text-vault-ink">
              {request.playerName} · {request.teamName}
            </p>
            <p className="mt-1 break-words text-xs font-bold text-slate-500">
              {request.parentName} · {request.parentEmail}
            </p>
            <p className="mt-1 text-xs font-bold text-slate-500">
              Submitted {formatDateTime(request.createdAt)}
            </p>
          </div>
          <span
            aria-hidden="true"
            className="shrink-0 text-2xl font-black leading-none text-vault-ink transition group-open:rotate-90"
          >
            ›
          </span>
        </div>
      </summary>

      <div className="mt-3 border-t border-slate-200 pt-3">
        <span className="rounded-full bg-white px-2 py-1 text-xs font-black uppercase text-slate-500">
          Review Action
        </span>
        {request.requestNote ? (
          <p className="mt-3 rounded-md bg-white p-2 text-sm font-medium leading-5 text-slate-600">
            {request.requestNote}
          </p>
        ) : null}

        {isSubmitted ? (
          <form action={reviewParentDataRequest} className="mt-3">
            <input name="leagueId" type="hidden" value={leagueId} />
            <input name="requestId" type="hidden" value={request.id} />
            <input name="status" type="hidden" value="in_review" />
            <button
              className="min-h-9 w-full rounded-md bg-vault-night px-3 text-sm font-black text-white transition hover:bg-black"
              type="submit"
            >
              Start Review
            </button>
          </form>
        ) : isInReview ? (
          <form action={reviewParentDataRequest} className="mt-3 grid gap-3">
            <input name="leagueId" type="hidden" value={leagueId} />
            <input name="requestId" type="hidden" value={request.id} />
            <label className="grid gap-1 text-xs font-black uppercase text-slate-500">
              Resolution note
              <textarea
                className="min-h-20 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium normal-case text-vault-ink"
                maxLength={500}
                name="resolutionNote"
                placeholder="What was provided, retained, removed, or why the request was denied"
                required
              />
            </label>
            <div className="grid gap-2 sm:grid-cols-2">
              <button
                className="min-h-9 rounded-md bg-vault-red px-3 text-sm font-black text-white transition hover:bg-red-700"
                name="status"
                type="submit"
                value="completed"
              >
                Complete
              </button>
              <button
                className="min-h-9 rounded-md border border-red-100 bg-white px-3 text-sm font-black text-vault-red transition hover:border-vault-red"
                name="status"
                type="submit"
                value="denied"
              >
                Deny
              </button>
            </div>
          </form>
        ) : (
          <div className="mt-3 text-xs font-bold leading-5 text-slate-500">
            {request.resolutionNote ?? "No resolution note recorded."}
            {request.reviewedByName ? (
              <span className="mt-1 block">
                {request.reviewedByName} · {formatDateTime(request.reviewedAt ?? request.createdAt)}
              </span>
            ) : null}
          </div>
        )}
      </div>
    </details>
  );
}

function PrivacyStatus({ status }: { status: LeagueOpsParentDataRequest["status"] }) {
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

function TeamRow({
  divisions,
  leagueId,
  seasons,
  staffCandidates,
  team
}: {
  divisions: LeagueOpsDivision[];
  leagueId: string;
  seasons: LeagueOpsSeason[];
  staffCandidates: LeagueAdminOpsData["staffCandidates"];
  team: LeagueOpsTeam;
}) {
  return (
    <div className="px-4 pb-3 pt-4 sm:px-5 sm:pb-4 sm:pt-5">
      <div className="grid min-w-0 gap-4 lg:grid-cols-[minmax(0,1fr)_220px]">
        <div className="min-w-0">
          <div className="flex flex-wrap items-center gap-2">
            <div className="min-w-0 text-lg font-black">{team.name}</div>
            <StatusBadge status={team.status} />
            {team.rosterWarnings > 0 ? (
              <span className="rounded-full bg-red-50 px-2 py-1 text-xs font-black text-vault-red">
                {team.rosterWarnings} roster signals
              </span>
            ) : null}
          </div>
          <div className="mt-2 break-words text-sm font-bold text-slate-500">
            {[team.divisionName ?? team.ageGroup, team.seasonName].filter(Boolean).join(" · ")}
          </div>
        </div>
        <div className="grid content-start gap-2 text-sm">
          <Signal label="Active players" value={team.activePlayers} />
          <Signal label="Coaching staff" value={team.staff.length} />
          <Signal label="Games played" value={team.gamesPlayed} />
        </div>
      </div>
      <div className="mt-3 flex flex-wrap items-start gap-2">
        <Link
          className="inline-flex min-h-10 items-center justify-center rounded-md bg-vault-night px-4 text-sm font-black text-white shadow-[0_12px_26px_rgba(17,19,24,.16)] transition hover:-translate-y-0.5 hover:bg-black hover:shadow-[0_16px_34px_rgba(17,19,24,.22)]"
          href={`/teams/${team.id}/admin`}
        >
          Manage Team
        </Link>
        <details className="group/edit-registration min-w-[260px] flex-1 overflow-hidden rounded-md border border-slate-300 bg-slate-50 transition open:border-vault-red/40 open:bg-white">
          <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between gap-3 px-3 py-2 text-sm font-black text-slate-600 transition hover:bg-white [&::-webkit-details-marker]:hidden">
            <span>Edit Registration</span>
            <span
              aria-hidden="true"
              className="shrink-0 text-xl font-black leading-none text-vault-night transition group-open/edit-registration:rotate-90"
            >
              ›
            </span>
          </summary>
          <LeagueTeamRegistrationForm
            divisions={divisions}
            leagueId={leagueId}
            seasons={seasons}
            team={team}
          />
        </details>
        <details className="group/manage-staff min-w-[260px] flex-1 overflow-hidden rounded-md border border-slate-300 bg-slate-50 transition open:border-vault-red/40 open:bg-white">
          <summary className="flex min-h-10 cursor-pointer list-none items-center justify-between gap-3 px-3 py-2 text-sm font-black text-slate-600 transition hover:bg-white [&::-webkit-details-marker]:hidden">
            <span>Manage Staff</span>
            <span
              aria-hidden="true"
              className="shrink-0 text-xl font-black leading-none text-vault-night transition group-open/manage-staff:rotate-90"
            >
              ›
            </span>
          </summary>
          <LeagueTeamStaffForm
            candidates={staffCandidates}
            disabled={team.status === "archived"}
            leagueId={leagueId}
            staff={team.staff}
            staffInvites={team.staffInvites}
            teamId={team.id}
          />
        </details>
      </div>
    </div>
  );
}

function EventRow({
  event,
  leagueId,
  teams
}: {
  event: LeagueOpsEvent;
  leagueId?: string;
  teams?: LeagueOpsTeam[];
}) {
  const href =
    event.type === "game"
      ? `/teams/${event.teamId}/games/${event.id}`
      : `/teams/${event.teamId}/schedule`;

  return (
    <div className="grid gap-3 px-4 pb-3 pt-4 sm:px-5 sm:pb-4 sm:pt-5">
    <Link
      className="grid min-w-0 gap-4 rounded-md transition hover:bg-slate-50 lg:grid-cols-[minmax(0,1fr)_160px]"
      href={href}
    >
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <div className="min-w-0 text-lg font-black">{event.title}</div>
          <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-black uppercase text-slate-600">
            {event.type}
          </span>
        </div>
        <div className="mt-2 break-words text-sm font-bold text-slate-500">
          {event.teamName} · {formatDateTime(event.startsAt)} · {event.location ?? "Location TBD"}
        </div>
      </div>
      <div className="grid content-start gap-2 text-sm">
        <Signal label="Team" value={event.teamName} />
      </div>
    </Link>
      {event.canEditSchedule && leagueId && teams ? (
        <LeagueOfficialGameEditor
          event={event}
          leagueId={leagueId}
          teams={teams}
        />
      ) : null}
    </div>
  );
}

function ResultEntryRow({
  game,
  leagueId
}: {
  game: LeagueOpsResultEntryGame;
  leagueId: string;
}) {
  return (
    <div className="grid gap-4 p-5">
      <div>
        <div className="flex flex-wrap items-center gap-2">
          <Link
            className="text-lg font-black hover:text-vault-red"
            href={`/teams/${game.teamId}/games/${game.id}`}
          >
            {game.teamName} vs. {game.opponent}
          </Link>
          <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-black uppercase text-slate-600">
            Official
          </span>
        </div>
        <div className="mt-2 text-sm font-bold text-slate-500">
          {formatDateTime(game.startsAt)} · {game.location ?? "Location TBD"}
        </div>
      </div>
      <form action={submitLeagueOfficialResult} className="grid gap-3">
        <input name="leagueId" type="hidden" value={leagueId} />
        <input name="teamId" type="hidden" value={game.teamId} />
        <input name="gameId" type="hidden" value={game.id} />
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-sm font-bold text-slate-600">
            {game.teamName}
            <input
              className="h-11 min-w-0 rounded-md border border-slate-200 bg-white px-3 font-black text-vault-ink"
              max={300}
              min={0}
              name="homeScore"
              placeholder="Home score"
              required
              type="number"
            />
          </label>
          <label className="grid gap-1 text-sm font-bold text-slate-600">
            {game.opponent}
            <input
              className="h-11 min-w-0 rounded-md border border-slate-200 bg-white px-3 font-black text-vault-ink"
              max={300}
              min={0}
              name="awayScore"
              placeholder="Away score"
              required
              type="number"
            />
          </label>
        </div>
        <label className="grid gap-1 text-sm font-bold text-slate-600">
          Result source
          <select
            className="h-11 rounded-md border border-slate-200 bg-white px-3 font-bold text-vault-ink"
            defaultValue="manual_entry"
            name="sourceType"
            required
          >
            <option value="manual_entry">Manual entry</option>
            <option value="paper_scoresheet">Paper scoresheet</option>
            <option value="uploaded_scoresheet_reference">Uploaded scoresheet</option>
          </select>
        </label>
        <label className="grid gap-1 text-sm font-bold text-slate-600">
          Scoresheet attachment (optional)
          <input
            accept=".pdf,.jpg,.jpeg,.png,.webp,application/pdf,image/jpeg,image/png,image/webp"
            className="min-h-11 min-w-0 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-bold text-vault-ink file:mr-3 file:rounded-md file:border-0 file:bg-slate-100 file:px-3 file:py-2 file:text-xs file:font-black file:text-vault-ink hover:file:bg-slate-200"
            name="sourceFile"
            type="file"
          />
          <span className="text-xs leading-5 text-slate-500">
            PDF, JPEG, PNG, or WebP up to 5 MB. Manual entry remains available without a file.
          </span>
        </label>
        <label className="grid gap-1 text-sm font-bold text-slate-600">
          Source note (optional)
          <input
            className="h-11 rounded-md border border-slate-200 bg-white px-3 font-bold text-vault-ink"
            maxLength={240}
            name="sourceNote"
            placeholder="Signed sheet held by league office or file reference"
            type="text"
          />
        </label>
        <button
          className="min-h-11 rounded-md bg-vault-red px-4 text-sm font-black text-white shadow-[0_14px_30px_rgba(187,23,30,.18)] transition hover:bg-red-700 sm:w-[180px]"
          type="submit"
        >
          Record Final Score
        </button>
      </form>
    </div>
  );
}

function ResultReviewItem({
  game,
  leagueId
}: {
  game: LeagueOpsSubmittedGame;
  leagueId: string;
}) {
  const isSubmitted = game.statsStatus === "submitted";
  const isVerified = game.statsStatus === "verified";

  return (
    <div className="rounded-panel border border-slate-200 bg-slate-50 p-3">
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className="text-xs font-black uppercase text-slate-500">
          {isSubmitted ? "Needs verification" : isVerified ? "Verified" : "Locked"}
        </span>
        <span className="rounded-full bg-white px-2 py-1 text-xs font-black text-vault-red">
          {game.ourScore}-{game.opponentScore}
        </span>
      </div>
      <p className="mt-2 text-sm font-black leading-6 text-vault-ink">
        {game.teamName} vs. {game.opponent}
      </p>
      <p className="mt-1 text-xs font-bold text-slate-500">{formatDateTime(game.startsAt)}</p>
      {game.attachment ? (
        <div className="mt-3 rounded-md border border-slate-200 bg-white p-3">
          <div className="text-xs font-black uppercase text-slate-500">Source attachment</div>
          <Link
            className="mt-1 block break-words text-sm font-black text-vault-red hover:underline"
            href={`/leagues/${leagueId}/results/${game.id}/attachment`}
          >
            {game.attachment.fileName}
          </Link>
          <div className="mt-1 text-xs font-bold text-slate-500">
            {formatFileSize(game.attachment.fileSize)} ·{" "}
            {game.attachment.uploadedByName ?? "League admin"} ·{" "}
            {formatDateTime(game.attachment.createdAt)}
          </div>
        </div>
      ) : null}
      {game.auditEvents.length ? (
        <div className="mt-3 grid gap-2 border-t border-slate-200 pt-3">
          {game.auditEvents.map((event) => (
            <div className="rounded-md bg-white p-2 text-xs" key={event.id}>
              <div className="flex flex-wrap items-center justify-between gap-2 font-black text-vault-ink">
                <span>{formatLabel(event.actionType)}</span>
                <span>{event.ourScore}-{event.opponentScore}</span>
              </div>
              <div className="mt-1 font-bold text-slate-500">
                {event.changedByName ?? "League admin"} · {formatDateTime(event.createdAt)}
              </div>
              {event.sourceType ? (
                <div className="mt-1 font-bold text-slate-600">
                  Source: {formatLabel(event.sourceType)}
                </div>
              ) : null}
              {event.sourceNote ? (
                <p className="mt-1 break-words font-bold text-slate-500">{event.sourceNote}</p>
              ) : null}
            </div>
          ))}
        </div>
      ) : (
        <p className="mt-3 border-t border-slate-200 pt-3 text-xs font-bold leading-5 text-slate-500">
          Seeded result record. New entries preserve source and review history.
        </p>
      )}
      <div className="mt-3 grid gap-2">
        <Link
          className="inline-flex min-h-9 items-center justify-center rounded-md border border-slate-200 bg-white px-3 text-sm font-black text-slate-600 transition hover:border-vault-red hover:text-vault-red"
          href={`/teams/${game.teamId}/games/${game.id}`}
        >
          Game Detail
        </Link>
        {isSubmitted ? (
          <form action={verifyLeagueSubmittedResult}>
            <input name="leagueId" type="hidden" value={leagueId} />
            <input name="teamId" type="hidden" value={game.teamId} />
            <input name="gameId" type="hidden" value={game.id} />
            <button
              className="min-h-9 w-full rounded-md bg-vault-night px-3 text-sm font-black text-white transition hover:bg-black"
              type="submit"
            >
              Verify Result
            </button>
          </form>
        ) : isVerified ? (
          <form action={lockLeagueVerifiedResult}>
            <input name="leagueId" type="hidden" value={leagueId} />
            <input name="teamId" type="hidden" value={game.teamId} />
            <input name="gameId" type="hidden" value={game.id} />
            <button
              className="min-h-9 w-full rounded-md bg-vault-red px-3 text-sm font-black text-white transition hover:bg-red-700"
              type="submit"
            >
              Lock Official Result
            </button>
          </form>
        ) : (
          <p className="rounded-md bg-white px-3 py-2 text-center text-xs font-black uppercase text-slate-500">
            Official result locked
          </p>
        )}
      </div>
    </div>
  );
}

function RosterWarningItem({
  leagueId,
  tone,
  warning
}: {
  leagueId: string;
  tone: RosterWarningTone;
  warning: LeagueOpsRosterWarning;
}) {
  return (
    <Link
      className={`block rounded-panel border p-3 transition hover:border-vault-red hover:bg-white ${rosterWarningCardToneClasses[tone]}`}
      href={`/leagues/${leagueId}/admin/privacy/roster-readiness/${warning.teamId}`}
    >
      <div className="flex flex-wrap items-center justify-between gap-2">
        <span className={`text-xs font-black uppercase ${rosterWarningLabelToneClasses[tone]}`}>
          {warning.warningType}
        </span>
        <span className={`rounded-full px-2 py-1 text-xs font-black ${rosterWarningCountToneClasses[tone]}`}>
          {warning.count}
        </span>
      </div>
      <p className="mt-2 text-sm font-black leading-6 text-vault-ink">{warning.teamName}</p>
    </Link>
  );
}

type RosterWarningTone = "guardian" | "consent" | "other";

const rosterWarningSectionToneClasses: Record<RosterWarningTone, string> = {
  guardian: "border-red-200 bg-red-50/60",
  consent: "border-amber-200 bg-amber-50/70",
  other: "border-slate-200 bg-slate-50"
};

const rosterWarningCardToneClasses: Record<RosterWarningTone, string> = {
  guardian: "border-red-200 bg-white shadow-[0_12px_26px_rgba(185,28,28,.08)]",
  consent: "border-amber-200 bg-white shadow-[0_12px_26px_rgba(180,83,9,.08)]",
  other: "border-slate-200 bg-white shadow-sm"
};

const rosterWarningLabelToneClasses: Record<RosterWarningTone, string> = {
  guardian: "text-vault-red",
  consent: "text-amber-800",
  other: "text-slate-500"
};

const rosterWarningCountToneClasses: Record<RosterWarningTone, string> = {
  guardian: "bg-red-100 text-vault-red",
  consent: "bg-amber-100 text-amber-800",
  other: "bg-white text-slate-600"
};

function RosterWarningGroup({
  collapsible = false,
  emptyText,
  leagueId,
  title,
  tone,
  warnings
}: {
  collapsible?: boolean;
  emptyText: string;
  leagueId: string;
  title: string;
  tone: RosterWarningTone;
  warnings: LeagueOpsRosterWarning[];
}) {
  const badgeText = formatRosterWarningGroupBadge(tone, warnings);
  const content = (
    <div className="mt-3 grid gap-3">
      {warnings.length ? (
        warnings.map((warning) => (
          <RosterWarningItem
            leagueId={leagueId}
            key={`${warning.teamId}-${warning.warningType}`}
            tone={tone}
            warning={warning}
          />
        ))
      ) : (
        <div className="rounded-md border border-dashed border-slate-300 bg-white/70 p-3 text-sm font-bold text-slate-500">
          {emptyText}
        </div>
      )}
    </div>
  );

  if (collapsible) {
    return (
      <details className={`group rounded-panel border p-4 ${rosterWarningSectionToneClasses[tone]}`}>
        <summary className="flex cursor-pointer list-none items-center justify-between gap-3 [&::-webkit-details-marker]:hidden">
          <h3 className="text-base font-black">{title}</h3>
          <span className="flex items-center gap-2">
            <span className={`rounded-full px-2 py-1 text-xs font-black ${rosterWarningCountToneClasses[tone]}`}>
              {badgeText}
            </span>
            <span className="text-lg font-black leading-none text-vault-ink transition group-open:rotate-90">
              ›
            </span>
          </span>
        </summary>
        {content}
      </details>
    );
  }

  return (
    <section className={`rounded-panel border p-4 ${rosterWarningSectionToneClasses[tone]}`}>
      <div className="flex items-center justify-between gap-3">
        <h3 className="text-base font-black">{title}</h3>
        <span className={`rounded-full px-2 py-1 text-xs font-black ${rosterWarningCountToneClasses[tone]}`}>
          {badgeText}
        </span>
      </div>
      {content}
    </section>
  );
}

function formatRosterWarningGroupBadge(
  tone: RosterWarningTone,
  warnings: LeagueOpsRosterWarning[]
) {
  if (tone === "other") {
    return `${warnings.length} ${warnings.length === 1 ? "team" : "teams"}`;
  }

  const playerCount = warnings.reduce((total, warning) => total + warning.count, 0);
  return `${playerCount} ${playerCount === 1 ? "player" : "players"}`;
}

function normalizeRosterWarningType(value: string) {
  return value.trim().toLowerCase();
}

function Metric({
  href,
  label,
  value
}: {
  href?: string;
  label: string;
  value: number;
}) {
  const className =
    "min-w-0 rounded-md bg-white px-2 py-2 text-vault-ink shadow-[0_12px_28px_rgba(17,19,24,.14)] transition sm:min-w-24 sm:px-3";
  const content = (
    <>
      <div className="text-xl font-black">{value}</div>
      <div className="mt-1 text-[10px] font-black uppercase text-slate-500">{label}</div>
    </>
  );

  if (href) {
    return (
      <Link
        className={`${className} hover:-translate-y-0.5 hover:shadow-[0_16px_34px_rgba(17,19,24,.22)] focus:outline-none focus:ring-2 focus:ring-vault-gold focus:ring-offset-2 focus:ring-offset-vault-night`}
        href={href}
      >
        {content}
      </Link>
    );
  }

  return (
    <div className={className}>{content}</div>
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

function StatusBadge({ status }: { status: string }) {
  const isFinal = status === "verified" || status === "locked" || status === "active";

  return (
    <span
      className={[
        "rounded-full px-2 py-1 text-xs font-black",
        isFinal ? "bg-emerald-50 text-emerald-700" : "bg-slate-100 text-slate-600"
      ].join(" ")}
    >
      {formatLabel(status)}
    </span>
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

function formatDateOnly(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: "UTC"
  }).format(new Date(`${value}T00:00:00Z`));
}

function formatLabel(value: string) {
  return value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function formatFileSize(bytes: number) {
  if (bytes < 1024) {
    return `${bytes} B`;
  }

  if (bytes < 1024 * 1024) {
    return `${Math.round(bytes / 1024)} KB`;
  }

  return `${(bytes / (1024 * 1024)).toFixed(1)} MB`;
}

function defaultLocalGameTime() {
  const value = new Date();
  value.setDate(value.getDate() + 7);
  value.setHours(18, 0, 0, 0);
  return toLocalInputValue(value);
}

function defaultLocalPracticeTime() {
  const value = new Date();
  value.setDate(value.getDate() + 3);
  value.setHours(17, 30, 0, 0);
  return toLocalInputValue(value);
}

function toLocalInputValue(value: Date) {
  const offsetMs = value.getTimezoneOffset() * 60_000;
  return new Date(value.getTime() - offsetMs).toISOString().slice(0, 16);
}
