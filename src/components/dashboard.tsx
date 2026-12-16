import Link from "next/link";
import { AccountActions } from "@/components/account-actions";
import { CoachLineupHeroPreview } from "@/components/coach-lineup-hero-preview";
import { CoachingDecisionHistory } from "@/components/coaching-decision-history";
import { CoachingGeneration } from "@/components/coaching-generation";
import { GameAvailability } from "@/components/game-availability";
import { GamePlanContext } from "@/components/game-plan-context";
import { LineupOptions } from "@/components/lineup-options";
import { PracticePlan } from "@/components/practice-plan";
import { TeamSwitcher } from "@/components/team-switcher";
import { TeamWorkspaceNav } from "@/components/team-workspace-nav";
import { AppHeaderBrand } from "@/components/app-header-brand";
import { APP_TIME_ZONE } from "@/lib/datetime";
import type { DashboardData } from "@/lib/dashboard";

export function CoachDashboard({
  dashboard,
  staffInviteAccepted = false
}: {
  dashboard: DashboardData;
  staffInviteAccepted?: boolean;
}) {
  const activeTeam = dashboard.activeTeam;
  const spotlight = dashboard.spotlight;

  return (
    <main className="min-h-screen bg-[#eef2f7]">
      <header className="border-b border-white/10 bg-vault-night px-6 py-4 text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <AppHeaderBrand leagueNames={[activeTeam?.leagueName]} workspace="Coach Workspace" />
          <AccountActions context="Coach Workspace" />
        </div>
      </header>

      <section className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6">
        <div className="flex flex-col gap-5">
          {staffInviteAccepted ? (
            <div className="rounded-md border border-emerald-200 bg-emerald-50 p-4 text-sm font-black text-emerald-800">
              Coaching invitation accepted. Your team access is now active.
            </div>
          ) : null}

          {activeTeam ? (
            <TeamSwitcher
              activeTeamId={activeTeam.id}
              destination="coach"
              teams={dashboard.teams}
            />
          ) : null}

          {activeTeam ? (
            <TeamWorkspaceNav
              activeSection="overview"
              canAccessCoachingWorkspace={dashboard.canAccessCoachingWorkspace}
              canManageLeagueOperations={dashboard.canManageLeagueOperations}
              canManageTeamOperations={dashboard.canManageTeamOperations}
              gameId={spotlight.gameId}
              leagueId={activeTeam.leagueId}
              teamId={activeTeam.id}
            />
          ) : null}

          <section className="grid min-h-[330px] overflow-hidden rounded-panel border border-white/10 bg-[linear-gradient(115deg,#111318_0%,#23191e_54%,#bb171e_100%)] text-white shadow-[0_22px_55px_rgba(17,19,24,.13)] lg:grid-cols-[minmax(0,1.05fr)_minmax(310px,.95fr)]">
            <div className="self-center p-7 sm:p-10 lg:p-12">
              <div className="mb-4 text-xs font-black uppercase text-vault-gold">
                See what your bench is telling you
              </div>
              <h1 className="max-w-3xl text-3xl font-black uppercase leading-none sm:text-5xl">
                {activeTeam?.name ?? "Coach Workspace"}
              </h1>
              <p className="mt-5 max-w-2xl text-lg leading-8 text-slate-200">
                Roster context, game state, equal-play pressure, and practice priorities
                live in one coaching workspace.
              </p>
              <div className="mt-6 flex flex-wrap gap-3">
                {activeTeam ? (
                  <Link
                    className="inline-flex min-h-10 items-center justify-center rounded-md border border-white/30 bg-white/10 px-4 text-sm font-black text-white transition hover:bg-white/20"
                    href={`/teams/${activeTeam.id}/pregame`}
                  >
                    Pre-Game Summary
                  </Link>
                ) : null}
              </div>
            </div>

            <div className="relative min-h-[330px] border-t border-white/10 bg-[linear-gradient(90deg,rgba(255,255,255,.12)_1px,transparent_1px),linear-gradient(0deg,rgba(255,255,255,.08)_1px,transparent_1px)] bg-[length:42px_42px] lg:border-l lg:border-t-0">
              <div className="absolute right-[12%] top-[16%] h-[260px] w-[260px] rounded-full border-8 border-white/20" />
              <div className="absolute bottom-[-110px] right-[-80px] h-[320px] w-[320px] rounded-full border-2 border-white/20" />
              <CoachLineupHeroPreview
                fallbackPlayers={spotlight.lineupPlayers}
                initialSelectedId={spotlight.gamePlan.preferredLineupId}
                options={spotlight.lineupOptions}
              />
            </div>
          </section>

          <section className="grid gap-5 lg:grid-cols-[minmax(0,1.22fr)_minmax(300px,.78fr)] xl:grid-cols-[minmax(0,1.28fr)_minmax(320px,.72fr)]">
            <div className="grid min-w-0 content-start gap-5">
              <article className="overflow-hidden rounded-panel border border-slate-200 bg-white shadow-[0_12px_28px_rgba(17,19,24,.06)]">
                <div className="grid sm:grid-cols-2 xl:grid-cols-4">
                  <ScoreBox label="Opponent" value={spotlight.opponent} />
                  <ScoreBox label="Game State" value={spotlight.gameState} />
                  <ScoreBox
                    good={spotlight.equalPlayPercent !== null && spotlight.equalPlayPercent >= 90}
                    label="Equal Play"
                    value={
                      spotlight.equalPlayPercent === null
                        ? "Pending"
                        : `${spotlight.equalPlayPercent}%`
                    }
                  />
                  <ScoreBox
                    label="Data Window"
                    value={`${spotlight.recentGameCount} game${
                      spotlight.recentGameCount === 1 ? "" : "s"
                    }`}
                  />
                </div>
              </article>

              <article className="rounded-panel border border-slate-200 bg-white p-5 shadow-[0_12px_28px_rgba(17,19,24,.06)]">
                <div className="flex flex-wrap items-center justify-between gap-3">
                  <div>
                    <h2 className="text-xl font-black">Game Setup</h2>
                    <div className="mt-1 text-sm font-bold text-slate-500">
                      Set plan context and availability before reviewing recommendations
                    </div>
                  </div>
                </div>

                <GamePlanContext
                  canManage={dashboard.canManageAvailability}
                  gameId={spotlight.gameId}
                  gamePlan={spotlight.gamePlan}
                  teamId={activeTeam?.id ?? ""}
                />
                <GameAvailability
                  canManage={dashboard.canManageAvailability}
                  gameId={spotlight.gameId}
                  players={spotlight.availabilityPlayers}
                  teamId={activeTeam?.id ?? ""}
                />
              </article>

              <details className="group overflow-hidden rounded-panel border border-slate-200 bg-white shadow-[0_12px_28px_rgba(17,19,24,.06)] transition open:border-vault-red/40 open:shadow-md">
                <summary className="cursor-pointer list-none p-5 transition hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
                  <div className="flex items-start justify-between gap-3">
                    <div className="min-w-0">
                      <h2 className="text-xl font-black">Lineup Options</h2>
                      <div className="mt-1 text-sm font-bold text-slate-500">
                        Generated from the selected game plan and availability
                      </div>
                      <div className="mt-3">
                        <span
                          className={[
                            "inline-flex rounded-full px-3 py-1 text-xs font-black uppercase",
                            spotlight.recommendationsEnabled
                              ? "bg-emerald-50 text-emerald-700"
                              : "bg-slate-100 text-slate-500"
                          ].join(" ")}
                        >
                          {spotlight.recommendationMode}
                        </span>
                      </div>
                    </div>
                    <span
                      aria-hidden="true"
                      className="mt-0.5 shrink-0 text-xl font-black leading-none text-vault-red transition group-open:rotate-90"
                    >
                      ›
                    </span>
                  </div>
                </summary>
                <div className="border-t border-slate-200 p-5">
                  <LineupOptions
                    canManage={dashboard.canManageAvailability}
                    gameId={spotlight.gameId}
                    initialSelectedId={spotlight.gamePlan.preferredLineupId}
                    options={spotlight.lineupOptions}
                    savedSelection={spotlight.savedSelection}
                    teamId={activeTeam?.id ?? ""}
                  />
                </div>
              </details>

              <details className="group overflow-hidden rounded-panel border border-slate-200 bg-white shadow-[0_12px_28px_rgba(17,19,24,.06)] transition open:border-vault-red/40 open:shadow-md">
                <summary className="cursor-pointer list-none p-5 transition hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
                  <div className="flex items-start justify-between gap-3">
                    <div>
                      <h2 className="text-xl font-black">Practice Plan</h2>
                      <div className="mt-1 text-sm font-bold text-slate-500">
                        Generated from recent team context and the selected game plan
                      </div>
                    </div>
                    <span
                      aria-hidden="true"
                      className="mt-0.5 shrink-0 text-xl font-black leading-none text-vault-red transition group-open:rotate-90"
                    >
                      ›
                    </span>
                  </div>
                </summary>
                <div className="border-t border-slate-200 p-5">
                  <PracticePlan
                    canManage={dashboard.canManageAvailability}
                    drills={spotlight.practicePlan}
                    gameId={spotlight.gameId}
                    savedSelection={spotlight.savedSelection}
                    teamId={activeTeam?.id ?? ""}
                  />
                </div>
              </details>
            </div>

            <div className="grid h-fit self-start gap-5">
              <article className="h-fit rounded-panel border border-[#292d37] bg-vault-night p-5 text-white shadow-[0_12px_28px_rgba(17,19,24,.08)]">
                <div>
                  <h2 className="text-xl font-black text-white">Bench Notes</h2>
                  <div className="mt-1 text-sm font-bold text-slate-400">
                    Explainable signals before provider-generated advice
                  </div>
                  {spotlight.recommendationGeneratedBy ? (
                    <div className="mt-2 text-xs font-bold text-slate-400">
                      Generated by{" "}
                      <span className="text-slate-200">
                        {spotlight.recommendationGeneratedBy}
                      </span>
                      {spotlight.recommendationGeneratedRole
                        ? ` · ${roleLabel(spotlight.recommendationGeneratedRole)}`
                        : ""}
                      {spotlight.recommendationGeneratedAt
                        ? ` · ${formatStamp(spotlight.recommendationGeneratedAt)}`
                        : ""}
                    </div>
                  ) : null}
                  {spotlight.gameId && spotlight.recommendationRunCount > 0 ? (
                    <Link
                      className="mt-2 inline-flex items-center gap-1 text-xs font-black uppercase tracking-wide text-vault-gold transition hover:text-white"
                      href={`/teams/${activeTeam?.id ?? ""}/games/${spotlight.gameId}/bench-notes`}
                    >
                      View Bench Notes history
                      {spotlight.recommendationRunCount > 1
                        ? ` (${spotlight.recommendationRunCount})`
                        : ""}
                      <span aria-hidden="true">→</span>
                    </Link>
                  ) : null}
                </div>
                <div className="mt-4 grid gap-3">
                  <div className="border-l-4 border-vault-gold bg-white/10 p-3">
                    <div className="text-[10px] font-black uppercase text-vault-gold">
                      Latest generated question
                    </div>
                    <div className="mt-1 text-sm leading-6 text-slate-100">
                      {spotlight.askBench.question}
                    </div>
                  </div>
                  <div className="rounded-panel bg-white p-3">
                    <div className="text-[10px] font-black uppercase text-slate-500">
                      Bench response
                    </div>
                    <div className="mt-1 space-y-4 text-sm leading-6 text-vault-ink">
                      {spotlight.askBench.answer
                        .split(/\n+/)
                        .map((paragraph) => paragraph.trim())
                        .filter(Boolean)
                        .map((paragraph, index) => (
                          <p key={index}>{paragraph}</p>
                        ))}
                    </div>
                  </div>
                  {spotlight.reasons.length ? (
                    <details className="group/signals">
                      <summary className="flex cursor-pointer list-none items-center gap-3 pt-1 [&::-webkit-details-marker]:hidden">
                        <div className="h-px flex-1 bg-white/15" />
                        <div className="flex items-center gap-1.5 text-[10px] font-black uppercase tracking-wide text-vault-gold">
                          Signals Considered
                          <span
                            aria-hidden="true"
                            className="text-sm font-black leading-none transition group-open/signals:rotate-90"
                          >
                            ›
                          </span>
                        </div>
                        <div className="h-px flex-1 bg-white/15" />
                      </summary>
                      <div className="mt-3 grid gap-3">
                        {spotlight.reasons.map((reason) => (
                          <div
                            className="rounded-panel border border-white/10 bg-white/5 p-3"
                            key={reason.label}
                          >
                            <div className="text-xs font-black uppercase text-vault-gold">
                              {reason.label}
                            </div>
                            <div className="mt-1 text-sm leading-6 text-slate-200">
                              {reason.body}
                            </div>
                          </div>
                        ))}
                      </div>
                    </details>
                  ) : null}
                  <CoachingGeneration
                    canManage={dashboard.canManageAvailability}
                    gameId={spotlight.gameId}
                    teamId={activeTeam?.id ?? ""}
                  />
                </div>
              </article>
            </div>
          </section>

          <CoachingDecisionHistory
            entries={spotlight.savedSelection.history}
            players={spotlight.availabilityPlayers}
          />

          <section className="grid gap-5 lg:grid-cols-2">
            <MiniPanel
              body={`${dashboard.counts.teams} teams, ${dashboard.counts.players} players, and scoped roles are loaded from the seeded database.`}
              tags={["Multi-team", "Role access", "Postgres"]}
              title="Roster Foundation"
            />
            <MiniPanel
              body="Printable scoresheets and league-admin final result review keep official records accountable without adding game-day friction."
              tags={["Scoresheets", "Results", "Audit trail"]}
              title="Official Records"
            />
          </section>
        </div>
      </section>
    </main>
  );
}

function roleLabel(role: "head_coach" | "assistant_coach") {
  return role === "head_coach" ? "Head coach" : "Assistant coach";
}

function formatStamp(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: APP_TIME_ZONE
  }).format(new Date(value));
}

function ScoreBox({
  good = false,
  label,
  value
}: {
  good?: boolean;
  label: string;
  value: string;
}) {
  return (
    <div className="min-w-0 border-b border-r border-slate-200 p-4 last:border-r-0 xl:border-b-0">
      <span className="block text-xs font-black uppercase text-slate-500">{label}</span>
      <span
        className={[
          "mt-2 block min-h-14 text-xl font-black leading-tight [overflow-wrap:anywhere] xl:text-[1.35rem]",
          good ? "text-[#168a52]" : "text-vault-ink"
        ].join(" ")}
      >
        {value}
      </span>
    </div>
  );
}

function MiniPanel({
  body,
  tags,
  title
}: {
  body: string;
  tags: string[];
  title: string;
}) {
  return (
    <article className="rounded-panel border border-slate-200 bg-white p-5 shadow-[0_12px_28px_rgba(17,19,24,.06)]">
      <h3 className="text-base font-black">{title}</h3>
      <p className="mt-3 text-sm leading-6 text-slate-600">{body}</p>
      <div className="mt-4 flex flex-wrap gap-2">
        {tags.map((tag) => (
          <span
            className="rounded-full border border-slate-200 bg-vault-field px-3 py-1 text-xs font-black text-slate-600"
            key={tag}
          >
            {tag}
          </span>
        ))}
      </div>
    </article>
  );
}
