import { AccountActions } from "@/components/account-actions";
import { APP_TIME_ZONE } from "@/lib/datetime";
import { PrintButton } from "@/components/print-button";
import { TeamSwitcher } from "@/components/team-switcher";
import { TeamWorkspaceNav } from "@/components/team-workspace-nav";
import { AppHeaderBrand } from "@/components/app-header-brand";
import type {
  CoachTeam,
  DashboardAvailabilityPlayer,
  DashboardData,
  DashboardGamePlan,
  DashboardPracticeDrill
} from "@/lib/dashboard";

export function PregameSummary({ dashboard }: { dashboard: DashboardData }) {
  const team = dashboard.activeTeam;
  const spotlight = dashboard.spotlight;

  if (!team) {
    return null;
  }

  const savedLineup = spotlight.savedSelection.selectedPlayerIds.flatMap(
    (playerId) => {
      const player = spotlight.availabilityPlayers.find(
        (candidate) => candidate.playerId === playerId
      );
      return player ? [player] : [];
    }
  );
  const selectedOption = spotlight.lineupOptions.find(
    (option) => option.id === spotlight.savedSelection.selectedLineupId
  );
  const practicePlan = spotlight.savedSelection.savedPracticePlan.length
    ? spotlight.savedSelection.savedPracticePlan
    : spotlight.practicePlan;
  const unavailablePlayers = spotlight.availabilityPlayers.filter(
    (player) => player.status !== "available"
  );
  const allPlayersAvailable =
    spotlight.availabilityPlayers.length > 0 && unavailablePlayers.length === 0;

  return (
    <main className="min-h-screen bg-[#eef2f7] text-vault-ink print:bg-white">
      <header className="border-b border-white/10 bg-vault-night px-6 py-4 text-white print:hidden">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <AppHeaderBrand leagueNames={[team.leagueName]} workspace="Coach Workspace" />
          <AccountActions context="Pre-Game Summary" />
        </div>
      </header>

      <section className="mx-auto grid max-w-[1600px] gap-5 px-4 py-6 print:hidden sm:px-6">
        <TeamSwitcher
          activeTeamId={team.id}
          destination="pregame"
          teams={dashboard.teams}
        />

        <TeamWorkspaceNav
          activeSection="pregame"
          canAccessCoachingWorkspace={dashboard.canAccessCoachingWorkspace}
          canManageLeagueOperations={dashboard.canManageLeagueOperations}
          canManageTeamOperations={dashboard.canManageTeamOperations}
          gameId={spotlight.gameId}
          leagueId={team.leagueId}
          teamId={team.id}
        />

        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <div className="text-xs font-black uppercase text-slate-500">
              Coach game-day view
            </div>
            <h1 className="text-2xl font-black">Pre-Game Summary</h1>
          </div>
          <div className="flex flex-wrap gap-2">
            <PrintButton
              className="min-h-10 rounded-md border border-slate-200 bg-white px-4 text-sm font-black text-vault-ink transition hover:border-vault-red hover:text-vault-red"
            />
            <a
              className="inline-flex min-h-10 items-center rounded-md bg-vault-red px-4 text-sm font-black text-white transition hover:bg-[#a70f15]"
              href={`/teams/${team.id}/pregame/summary.pdf`}
            >
              Download PDF
            </a>
          </div>
        </div>
      </section>

      <article className="mx-auto max-w-[1100px] bg-white p-6 shadow-[0_18px_45px_rgba(17,19,24,.12)] print:max-w-none print:p-0 print:text-[15px] print:shadow-none">
        <SummaryHeader team={team} dashboard={dashboard} />

        {!spotlight.gameId ? (
          <div className="mt-6 rounded-md border border-amber-200 bg-amber-50 p-4 text-sm font-bold text-amber-800 print:text-[13px]">
            No upcoming unscored game is available for pre-game planning.
          </div>
        ) : (
          <>
            <section className="mt-5 grid gap-3 sm:grid-cols-2 lg:grid-cols-4 print:grid-cols-4">
              <Signal label="Opponent" value={spotlight.opponent} />
              <Signal
                label="Tipoff"
                value={
                  spotlight.startsAt
                    ? formatDateTime(spotlight.startsAt)
                    : "Time pending"
                }
              />
              <Signal
                label="Location"
                value={spotlight.location ?? "Location pending"}
              />
              <Signal
                label="Plan"
                value={`${formatGamePlanLabel(
                  spotlight.gamePlan.primaryEmphasis
                )} · ${formatGamePlanLabel(spotlight.gamePlan.pace)} pace`}
              />
            </section>

            <div className="mt-5 grid gap-5 lg:grid-cols-2 print:grid-cols-2">
              <SummarySection
                eyebrow={`${availabilityCount(
                  spotlight.availabilityPlayers,
                  "available"
                )} ready · ${unavailablePlayers.length} flagged`}
                tone={allPlayersAvailable ? "go" : "default"}
                title="Availability"
              >
                {unavailablePlayers.length ? (
                  <div className="grid gap-2">
                    {unavailablePlayers.map((player) => (
                      <AvailabilityRow key={player.playerId} player={player} />
                    ))}
                  </div>
                ) : (
                  <EmptyNote>All active players are marked available.</EmptyNote>
                )}
              </SummarySection>

              <SummarySection
                eyebrow={
                  spotlight.savedSelection.lineupSavedAt
                    ? `Saved ${formatDateTime(
                        spotlight.savedSelection.lineupSavedAt
                      )}`
                    : "Coach decision pending"
                }
                title="Selected Lineup"
              >
                {savedLineup.length === 5 ? (
                  <div className="grid grid-cols-5 gap-2">
                    {savedLineup.map((player) => (
                      <LineupPlayer key={player.playerId} player={player} />
                    ))}
                  </div>
                ) : (
                  <EmptyNote>
                    No five-player lineup has been saved for this game.
                  </EmptyNote>
                )}
              </SummarySection>

              <SummarySection
                eyebrow={
                  selectedOption?.label ??
                  formatGamePlanLabel(spotlight.gamePlan.preferredLineupId)
                }
                title="Rotation Notes"
              >
                <div className="grid gap-3">
                  {selectedOption?.focus ? (
                    <p className="text-sm font-bold leading-6 text-slate-700 print:text-[13px]">
                      {selectedOption.focus}
                    </p>
                  ) : null}
                  {(selectedOption?.reasons.length
                    ? selectedOption.reasons
                    : spotlight.reasons
                  )
                    .slice(0, 3)
                    .map((reason) => (
                      <div
                        className="border-l-4 border-vault-red pl-3"
                        key={reason.label}
                      >
                        <div className="text-xs font-black uppercase text-slate-500 print:text-[11px]">
                          {reason.label}
                        </div>
                        <div className="mt-1 text-sm leading-5 text-slate-700 print:text-[13px]">
                          {reason.body}
                        </div>
                      </div>
                    ))}
                  {spotlight.gamePlan.opponentNotes ? (
                    <div className="rounded-md bg-slate-100 p-3 text-sm leading-5 text-slate-700 print:text-[13px]">
                      <strong>Opponent note:</strong>{" "}
                      {spotlight.gamePlan.opponentNotes}
                    </div>
                  ) : null}
                </div>
              </SummarySection>

              <SummarySection
                eyebrow={
                  spotlight.savedSelection.practiceSavedAt
                    ? `Saved ${formatDateTime(
                        spotlight.savedSelection.practiceSavedAt
                      )}`
                    : "Generated plan · not saved"
                }
                title="Practice Priorities"
              >
                {practicePlan.length ? (
                  <div className="divide-y divide-slate-200">
                    {practicePlan.map((drill, index) => (
                      <PracticeRow
                        drill={drill}
                        key={`${index}-${drill.title}`}
                      />
                    ))}
                  </div>
                ) : (
                  <EmptyNote>No practice plan is available.</EmptyNote>
                )}
              </SummarySection>
            </div>
          </>
        )}

        <footer className="mt-6 flex flex-wrap justify-between gap-3 border-t border-slate-300 pt-4 text-xs font-bold text-slate-500 print:text-[11px]">
          <span>
            Coach decisions are snapshots and do not change when recommendations
            are regenerated.
          </span>
          <span>For coach and team staff use</span>
        </footer>
      </article>
    </main>
  );
}

function SummaryHeader({
  dashboard,
  team
}: {
  dashboard: DashboardData;
  team: CoachTeam;
}) {
  return (
    <header className="border-b-4 border-vault-night pb-5">
      <div className="text-xs font-black uppercase tracking-[.12em] text-vault-red print:text-[11px]">
        AthleteVault · Pre-Game Summary
      </div>
      <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
        <div>
          <h2 className="text-4xl font-black uppercase leading-none print:text-[29px]">
            {team.name}
          </h2>
          <p className="mt-2 text-sm font-bold text-slate-600 print:text-[13px]">
            {team.organizationName}
            {team.leagueName ? ` · ${team.leagueName}` : ""}
            {team.seasonName ? ` · ${team.seasonName}` : ""}
          </p>
        </div>
        <div className="rounded-md border border-slate-300 px-3 py-2 text-right text-xs font-black uppercase text-slate-600 print:text-[11px]">
          Coach {dashboard.coachName}
        </div>
      </div>
    </header>
  );
}

function SummarySection({
  children,
  eyebrow,
  tone = "default",
  title
}: {
  children: React.ReactNode;
  eyebrow: string;
  tone?: "default" | "go";
  title: string;
}) {
  const styles =
    tone === "go"
      ? "border-emerald-200 bg-emerald-50/70 shadow-[0_10px_24px_rgba(5,150,105,.08)]"
      : "border-slate-300";

  return (
    <section className={`break-inside-avoid rounded-md border p-4 ${styles}`}>
      <div
        className={[
          "text-xs font-black uppercase print:text-[11px]",
          tone === "go" ? "text-emerald-700" : "text-vault-red"
        ].join(" ")}
      >
        {eyebrow}
      </div>
      <h3 className="mt-1 text-xl font-black print:text-[19px]">{title}</h3>
      <div className="mt-3">{children}</div>
    </section>
  );
}

function Signal({ label, value }: { label: string; value: string }) {
  return (
    <div className="rounded-md border border-slate-300 p-3">
      <div className="text-[11px] font-black uppercase text-slate-500 print:text-[10px]">
        {label}
      </div>
      <div className="mt-1 text-sm font-black leading-5 print:text-[13px]">
        {value}
      </div>
    </div>
  );
}

function AvailabilityRow({ player }: { player: DashboardAvailabilityPlayer }) {
  return (
    <div className="flex items-start justify-between gap-3 rounded-md bg-slate-50 p-3">
      <div>
        <div className="text-sm font-black print:text-[13px]">
          #{player.jersey ?? "--"} {player.name}
        </div>
        {player.notes ? (
          <div className="mt-1 text-xs font-medium leading-5 text-slate-600 print:text-[11px]">
            {player.notes}
          </div>
        ) : null}
      </div>
      <span className="rounded-full border border-slate-300 bg-white px-2 py-1 text-[10px] font-black uppercase print:text-[9px]">
        {player.status}
      </span>
    </div>
  );
}

function LineupPlayer({ player }: { player: DashboardAvailabilityPlayer }) {
  return (
    <div className="min-w-0 text-center">
      <div className="mx-auto grid h-10 w-10 place-items-center rounded-full bg-vault-night text-sm font-black text-white print:text-[13px]">
        {player.jersey ?? "--"}
      </div>
      <div className="mt-2 truncate text-xs font-black print:text-[11px]">
        {player.name}
      </div>
      <div className="mt-1 text-[10px] font-bold uppercase text-slate-500 print:text-[9px]">
        {player.position ?? "Flex"}
      </div>
    </div>
  );
}

function PracticeRow({ drill }: { drill: DashboardPracticeDrill }) {
  return (
    <div className="grid grid-cols-[42px_1fr] gap-3 py-2 first:pt-0 last:pb-0">
      <div className="font-black text-vault-red">{drill.minutes}m</div>
      <div>
        <div className="text-sm font-black print:text-[13px]">{drill.title}</div>
        <div className="mt-1 text-xs leading-5 text-slate-600 print:text-[11px]">
          {drill.body}
        </div>
      </div>
    </div>
  );
}

function EmptyNote({ children }: { children: React.ReactNode }) {
  return (
    <p className="rounded-md bg-slate-100 p-3 text-sm font-bold text-slate-500 print:text-[13px]">
      {children}
    </p>
  );
}

function availabilityCount(
  players: DashboardAvailabilityPlayer[],
  status: DashboardAvailabilityPlayer["status"]
) {
  return players.filter((player) => player.status === status).length;
}

function formatGamePlanLabel(
  value:
    | DashboardGamePlan["primaryEmphasis"]
    | DashboardGamePlan["pace"]
    | DashboardGamePlan["preferredLineupId"]
) {
  return value
    .split(/[_-]/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function formatDateTime(value: string) {
  const parts = new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: APP_TIME_ZONE
  })
    .formatToParts(new Date(value))
    .reduce<Record<string, string>>((accumulator, part) => {
      accumulator[part.type] = part.value;
      return accumulator;
    }, {});

  return `${parts.month} ${parts.day}, ${parts.year}, ${parts.hour}:${parts.minute} ${parts.dayPeriod ?? ""}`.trim();
}
