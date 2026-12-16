import { AutoRefresh } from "@/components/auto-refresh";
import { TeamWorkspaceNav } from "@/components/team-workspace-nav";
import { AppHeaderBrand } from "@/components/app-header-brand";
import type { GameStatCaptureData } from "@/lib/dashboard";

type LiveGameProps = Omit<GameStatCaptureData, "game"> & {
  game: NonNullable<GameStatCaptureData["game"]>;
};

export function LiveGameView({
  correctionRequests,
  dashboard,
  equalPlayMinutes,
  game,
  opponentScore,
  periodInfo,
  players,
  recentEvents,
  teamScore
}: LiveGameProps) {
  const activeTeam = dashboard.activeTeam;
  const pendingCorrectionCount = correctionRequests.filter(
    (request) => request.status === "pending"
  ).length;
  const showAdvancedStats = shouldShowAdvancedStats(activeTeam?.ageGroup);

  return (
    <main className="min-h-screen bg-[#eef2f7]">
      <AutoRefresh />
      <header className="border-b border-white/10 bg-vault-night px-6 py-4 text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <AppHeaderBrand leagueNames={[activeTeam?.leagueName]} workspace="Coach Workspace" />
          <div className="hidden text-sm font-bold text-slate-300 sm:block">
            Live Spectator View
          </div>
        </div>
      </header>

      <section className="mx-auto grid max-w-[1600px] gap-5 px-4 py-6 sm:px-6">
        {activeTeam ? (
          <TeamWorkspaceNav
            activeSection="live-game"
            canAccessCoachingWorkspace={dashboard.canAccessCoachingWorkspace}
            canManageLeagueOperations={dashboard.canManageLeagueOperations}
            canManageTeamOperations={dashboard.canManageTeamOperations}
            extraItems={[
              {
                key: "game",
                label: "Game",
                href: `/teams/${activeTeam.id}/games/${game.id}`,
                icon: "game"
              },
              {
                key: "live-game",
                label: "Live",
                href: `/teams/${activeTeam.id}/games/${game.id}/live`,
                icon: "overview",
                title: "Live Game"
              }
            ]}
            leagueId={activeTeam.leagueId}
            teamId={activeTeam.id}
          />
        ) : null}

        <section className="relative overflow-hidden rounded-panel bg-[linear-gradient(115deg,#111318_0%,#23191e_54%,#bb171e_100%)] p-6 text-white shadow-[0_22px_55px_rgba(17,19,24,.13)] sm:p-8">
          <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-1/2 border-l border-white/10 bg-[linear-gradient(90deg,rgba(255,255,255,.12)_1px,transparent_1px),linear-gradient(0deg,rgba(255,255,255,.08)_1px,transparent_1px)] bg-[length:42px_42px] md:block" />
          <div className="relative z-10">
            <div className="text-xs font-black uppercase text-vault-gold">
              Auto-refreshing every 5 seconds
            </div>
            <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_420px]">
              <div>
                <h1 className="text-3xl font-black uppercase leading-none sm:text-5xl">
                  {activeTeam?.name} vs. {game.opponent}
                </h1>
                <p className="mt-4 text-slate-300">
                  Read-only game feed for parents, coaches, players, and team staff.
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <StatusBadge status={game.statsStatus} />
                  {pendingCorrectionCount > 0 ? (
                    <span className="rounded-full bg-white px-3 py-1 text-xs font-black text-vault-red">
                      {pendingCorrectionCount} pending correction
                      {pendingCorrectionCount === 1 ? "" : "s"}
                    </span>
                  ) : null}
                  <span className="rounded-full bg-white px-3 py-1 text-xs font-black text-vault-ink">
                    {periodInfo.label}{periodInfo.currentPeriod}
                  </span>
                </div>
                {equalPlayMinutes ? (
                  <p className="mt-3 text-sm font-black uppercase text-vault-gold">
                    Equal-play target: {equalPlayMinutes} minutes
                  </p>
                ) : null}
              </div>
              <div className="grid grid-cols-2 gap-3 text-center">
                <ScoreBox label={activeTeam?.name ?? "Us"} value={teamScore} />
                <ScoreBox label={game.opponent} value={opponentScore} />
              </div>
            </div>
          </div>
        </section>

        <section className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_300px]">
          <article className="overflow-hidden rounded-panel border border-slate-200 bg-white shadow-sm">
            <div className="border-b border-slate-200 p-5">
              <h2 className="text-2xl font-black">Live Player Totals</h2>
            </div>
            <div className="divide-y divide-slate-100">
              {players.map((player) => (
                <div className="grid gap-4 p-4 md:grid-cols-[180px_minmax(0,1fr)]" key={player.playerId}>
                  <div>
                    <div className="font-black">#{player.jersey ?? "--"} {player.playerName}</div>
                    <div className="mt-1 text-xs font-bold text-slate-500">{player.position ?? "Position TBD"}</div>
                  </div>
                  <div
                    className={[
                      "grid gap-2 text-center text-sm",
                      showAdvancedStats
                        ? "grid-cols-3 sm:grid-cols-5 xl:grid-cols-[repeat(9,minmax(54px,1fr))]"
                        : "grid-cols-3 sm:grid-cols-[repeat(7,minmax(54px,1fr))]"
                    ].join(" ")}
                  >
                    <MiniStat label="Min" value={formatLiveMinutes(player.liveSeconds)} />
                    <MiniStat label="Pts" value={player.points} />
                    <MiniStat label="FT" value={`${player.freeThrowsMade}/${player.freeThrowsAttempted}`} />
                    {showAdvancedStats ? (
                      <>
                        <MiniStat label="2PT" value={`${player.twoPointersMade}/${player.twoPointersAttempted}`} />
                        <MiniStat label="3PT" value={`${player.threePointersMade}/${player.threePointersAttempted}`} />
                      </>
                    ) : null}
                    <MiniStat label="Reb" value={player.rebounds} />
                    <MiniStat label="Ast" value={player.assists} />
                    <MiniStat label="Stl" value={player.steals} />
                    {showAdvancedStats ? <MiniStat label="TO" value={player.turnovers} /> : null}
                    <MiniStat label="Fouls" value={player.fouls} />
                  </div>
                </div>
              ))}
            </div>
          </article>

          <article className="self-start rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
            <h2 className="text-2xl font-black">Recent Events</h2>
            <div className="mt-4 grid gap-2">
              {recentEvents.length ? (
                recentEvents.map((event) => (
                  <div className="rounded-md bg-slate-50 p-3 text-sm" key={event.id}>
                    {event.periodNumber ? (
                      <span className="mr-2 rounded bg-white px-2 py-1 text-xs font-black text-vault-red">
                        P{event.periodNumber}
                      </span>
                    ) : null}
                    <span className="font-black">{event.playerName ?? "Opponent"}</span>{" "}
                    <span className="font-bold text-slate-500">{event.eventType.replaceAll("_", " ")}</span>
                  </div>
                ))
              ) : (
                <p className="text-sm font-bold text-slate-500">No events captured yet.</p>
              )}
            </div>
          </article>
        </section>
      </section>
    </main>
  );
}

function ScoreBox({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-panel bg-white p-4 text-vault-ink shadow-[0_12px_28px_rgba(17,19,24,.14)]">
      <div className="text-5xl font-black">{value}</div>
      <div className="mt-2 text-xs font-black uppercase text-slate-500">{label}</div>
    </div>
  );
}

function MiniStat({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="min-h-12 rounded-md bg-slate-50 px-1.5 py-2">
      <div className="font-black">{value}</div>
      <div className="text-xs font-black uppercase text-slate-500">{label}</div>
    </div>
  );
}

function formatLiveMinutes(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;

  return `${minutes}:${String(remainingSeconds).padStart(2, "0")}`;
}

function StatusBadge({ status }: { status: string }) {
  const isFinal = status === "verified" || status === "locked";

  return (
    <span
      className={[
        "rounded-full px-3 py-1 text-xs font-black uppercase",
        isFinal ? "bg-emerald-50 text-emerald-700" : "bg-white text-vault-ink"
      ].join(" ")}
    >
      {status.replaceAll("_", " ")}
    </span>
  );
}

function shouldShowAdvancedStats(ageGroup: string | null | undefined) {
  if (!ageGroup) {
    return true;
  }

  const normalized = ageGroup.toLowerCase();

  if (normalized.includes("hs") || normalized.includes("varsity") || normalized.includes("jv")) {
    return true;
  }

  const ageMatch = normalized.match(/(\d+)\s*u/);
  if (ageMatch) {
    return Number(ageMatch[1]) >= 12;
  }

  const gradeMatch = normalized.match(/(\d+)\s*[gb]/);
  if (gradeMatch) {
    return Number(gradeMatch[1]) >= 7;
  }

  const firstNumber = normalized.match(/\d+/);
  return firstNumber ? Number(firstNumber[0]) >= 12 : true;
}
