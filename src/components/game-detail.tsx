import Link from "next/link";
import { APP_TIME_ZONE } from "@/lib/datetime";
import { AccountActions } from "@/components/account-actions";
import { TeamSwitcher } from "@/components/team-switcher";
import { TeamWorkspaceNav } from "@/components/team-workspace-nav";
import { AppHeaderBrand } from "@/components/app-header-brand";
import { updateNonOfficialGameScore } from "@/lib/actions/games";
import type { GameDetailData } from "@/lib/dashboard";

type GameDetailViewProps = Omit<GameDetailData, "game"> & {
  game: NonNullable<GameDetailData["game"]>;
  readOnly: boolean;
};

export function GameDetailView({
  dashboard,
  game,
  boxScore,
  scoreAuditEvents,
  summary,
  readOnly
}: GameDetailViewProps) {
  const activeTeam = dashboard.activeTeam;
  const score =
    game.ourScore === null || game.opponentScore === null
      ? "Pending"
      : `${game.ourScore}-${game.opponentScore}`;
  const showAdvancedStats = shouldShowAdvancedStats(activeTeam?.ageGroup);
  const isOfficialGame = game.gameType === "official";
  const hasBoxScore = boxScore.length > 0;

  return (
    <main className="min-h-screen bg-[#eef2f7]">
      <header className="border-b border-white/10 bg-vault-night px-6 py-4 text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <AppHeaderBrand leagueNames={[activeTeam?.leagueName]} workspace={readOnly ? "Game" : "Coach Workspace"} />
          <AccountActions context="Game Detail" />
        </div>
      </header>

      <section className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6">
        <div className="flex flex-col gap-5">
          {!readOnly && activeTeam ? (
            <TeamSwitcher
              activeTeamId={activeTeam.id}
              destination="schedule"
              teams={dashboard.teams}
            />
          ) : null}

          {!readOnly && activeTeam ? (
            <TeamWorkspaceNav
              activeSection="game"
              canAccessCoachingWorkspace={dashboard.canAccessCoachingWorkspace}
              canManageLeagueOperations={dashboard.canManageLeagueOperations}
              canManageTeamOperations={dashboard.canManageTeamOperations}
              gameId={game.id}
              leagueId={activeTeam.leagueId}
              teamId={activeTeam.id}
            />
          ) : null}

          <section className="relative overflow-hidden rounded-panel bg-[linear-gradient(115deg,#111318_0%,#23191e_54%,#bb171e_100%)] p-6 text-white shadow-[0_22px_55px_rgba(17,19,24,.13)] sm:p-8">
            <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-1/2 border-l border-white/10 bg-[linear-gradient(90deg,rgba(255,255,255,.12)_1px,transparent_1px),linear-gradient(0deg,rgba(255,255,255,.08)_1px,transparent_1px)] bg-[length:42px_42px] md:block" />
            <div className="relative z-10">
              <div className="text-xs font-black uppercase text-vault-gold">
                Game detail
              </div>
              <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h1 className="text-3xl font-black uppercase leading-none sm:text-5xl">
                    {game.homeSeed ? `(${game.homeSeed}) ` : ""}
                    {activeTeam?.name} vs.{" "}
                    {game.awaySeed ? `(${game.awaySeed}) ` : ""}
                    {game.opponent}
                  </h1>
                  <p className="mt-4 max-w-2xl text-slate-300">
                    {formatDateTime(game.startsAt)} · {game.location ?? "Location TBD"}
                  </p>
                  <div className="mt-4 flex flex-wrap gap-2">
                    <span className="rounded-full bg-white px-3 py-1 text-xs font-black uppercase text-vault-ink">
                      {formatStatus(game.gameType)}
                    </span>
                    <span
                      className={[
                        "rounded-full px-3 py-1 text-xs font-black uppercase",
                        game.competitionStage === "postseason"
                          ? "bg-vault-gold text-vault-ink"
                          : "bg-white/15 text-white"
                      ].join(" ")}
                    >
                      {game.postseasonLabel ?? formatStatus(game.competitionStage)}
                    </span>
                  </div>
                </div>
                <div className="grid grid-cols-2 gap-3 text-center">
                  <Metric label="Result" value={game.outcome ?? "TBD"} />
                  <Metric label="Score" value={score} />
                </div>
              </div>
            </div>
          </section>

          <section className={["grid items-start gap-6", isOfficialGame ? "lg:grid-cols-[1fr_340px]" : ""].join(" ")}>
            {isOfficialGame ? (
              <article className="self-start overflow-hidden rounded-panel border border-slate-200 bg-white shadow-sm">
                <div className="flex flex-wrap items-start justify-between gap-3 border-b border-slate-200 p-5">
                  <div>
                    <h2 className="text-2xl font-black">{hasBoxScore ? "Box Score" : "Official Result"}</h2>
                    <p className="mt-1 text-sm font-bold text-slate-500">
                      {hasBoxScore
                        ? "Historical detail from recorded game data"
                        : "League-admin final score record"}
                    </p>
                  </div>
                  {!readOnly ? (
                    <div className="flex flex-wrap gap-2">
                      <Link
                        className="inline-flex min-h-10 items-center justify-center rounded-md border border-slate-200 bg-white px-4 text-sm font-black text-vault-ink transition hover:border-vault-red hover:text-vault-red"
                        href={`/teams/${activeTeam?.id ?? ""}/games/${game.id}/scoresheet`}
                      >
                        Print Scoresheet
                      </Link>
                    </div>
                  ) : null}
                </div>
                {hasBoxScore ? (
                  <div className="overflow-x-auto">
                    <table className="w-full min-w-[760px] border-collapse text-sm">
                      <thead>
                        <tr className="border-b border-slate-200 bg-slate-50 text-left text-xs font-black uppercase text-slate-500">
                          <th className="px-5 py-3">Player</th>
                          <th className="px-3 py-3 text-right">Min</th>
                          <th className="px-3 py-3 text-right">Pts</th>
                          <th className="px-3 py-3 text-right">FT</th>
                          {showAdvancedStats ? (
                            <>
                              <th className="px-3 py-3 text-right">2PT</th>
                              <th className="px-3 py-3 text-right">3PT</th>
                            </>
                          ) : null}
                          <th className="px-3 py-3 text-right">Reb</th>
                          <th className="px-3 py-3 text-right">Ast</th>
                          <th className="px-3 py-3 text-right">Stl</th>
                          {showAdvancedStats ? <th className="px-3 py-3 text-right">TO</th> : null}
                          <th className="px-3 py-3 text-right">Fouls</th>
                          <th className="px-3 py-3 text-right">+/-</th>
                        </tr>
                      </thead>
                      <tbody className="divide-y divide-slate-100">
                        {boxScore.map((row) => (
                          <tr className={row.playTimeViolation ? "bg-red-50/45" : ""} key={row.playerId}>
                            <td className="px-5 py-4">
                              <Link className="font-black hover:text-vault-red" href={`/teams/${activeTeam?.id}/roster/${row.playerId}`}>
                                #{row.jersey ?? "--"} {row.playerName}
                              </Link>
                              <div className="mt-1 flex flex-wrap gap-2 text-xs font-bold text-slate-500">
                                <span>{row.position ?? "Position TBD"}</span>
                                {row.playTimeViolation ? (
                                  <span className="font-black text-vault-red">Minute flag</span>
                                ) : null}
                              </div>
                            </td>
                            <StatCell value={row.minutes} />
                            <StatCell value={row.points} />
                            <StatCell value={`${row.freeThrowsMade}/${row.freeThrowsAttempted}`} />
                            {showAdvancedStats ? (
                              <>
                                <StatCell value={`${row.twoPointersMade}/${row.twoPointersAttempted}`} />
                                <StatCell value={`${row.threePointersMade}/${row.threePointersAttempted}`} />
                              </>
                            ) : null}
                            <StatCell value={row.rebounds} />
                            <StatCell value={row.assists} />
                            <StatCell value={row.steals} />
                            {showAdvancedStats ? <StatCell value={row.turnovers} /> : null}
                            <StatCell value={row.fouls} />
                            <StatCell value={row.plusMinus ?? "--"} />
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </div>
                ) : (
                  <div className="grid gap-4 p-5">
                    <div className="grid gap-3 sm:grid-cols-2">
                      <ScoreTile
                        label="Home"
                        name={activeTeam?.name ?? "Home Team"}
                        value={game.ourScore ?? "Pending"}
                      />
                      <ScoreTile
                        label="Away"
                        name={game.opponent}
                        value={game.opponentScore ?? "Pending"}
                      />
                    </div>
                    <p className="text-sm font-bold leading-6 text-slate-500">
                      {game.ourScore === null || game.opponentScore === null
                        ? "The final score can be recorded in League Ops after this official game is complete."
                        : "Final score recorded through League Ops. This MVP does not require a player-by-player digital box score."}
                    </p>
                  </div>
                )}
              </article>
            ) : (
              <article className="self-start overflow-hidden rounded-panel border border-slate-200 bg-white shadow-sm">
                <div className="border-b border-slate-200 p-5">
                  <h2 className="text-2xl font-black">Game Summary</h2>
                  <p className="mt-1 text-sm font-bold text-slate-500">
                    Lightweight record for non-official games
                  </p>
                </div>
                <div className="grid gap-5 p-5">
                  <div className="grid gap-3 md:grid-cols-2">
                    <ScoreTile
                      label="Team"
                      name={activeTeam?.name ?? "Team"}
                      value={game.ourScore ?? "Pending"}
                    />
                    <ScoreTile
                      label="Opponent"
                      name={game.opponent}
                      value={game.opponentScore ?? "Pending"}
                    />
                  </div>
                  <SimpleScoreCounter
                    canEdit={game.canEditNonOfficialScore && !readOnly}
                    gameId={game.id}
                    opponentName={game.opponent}
                    opponentScore={game.opponentScore ?? 0}
                    teamId={activeTeam?.id ?? ""}
                    teamName={activeTeam?.name ?? "Team"}
                    teamScore={game.ourScore ?? 0}
                  />
                  <div className="grid gap-3 text-sm md:grid-cols-2">
                    <Signal label="Result" value={game.outcome ?? "TBD"} />
                    <Signal label="Type" value={formatStatus(game.gameType)} />
                    <Signal label="Date" value={formatDateTime(game.startsAt)} />
                    <Signal label="Location" value={game.location ?? "Location TBD"} />
                  </div>
                  <ScoreAuditList events={scoreAuditEvents} />
                  <div className="rounded-panel border border-slate-200 bg-slate-50 p-4">
                    <h3 className="text-lg font-black">Game Notes</h3>
                    <p className="mt-2 text-sm leading-6 text-slate-600">
                      {game.notes ?? "No game notes yet."}
                    </p>
                  </div>
                </div>
              </article>
            )}

            {isOfficialGame ? (
              <aside className="grid gap-6">
              {hasBoxScore ? (
                <article className="rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
                  <h2 className="text-2xl font-black">Team Totals</h2>
                  <div className="mt-5 grid gap-3 text-sm">
                    <Signal label="Players logged" value={summary.playersLogged} />
                    <Signal label="Points" value={summary.totalPoints} />
                    <Signal label="Free throws" value={`${summary.totalFreeThrowsMade}/${summary.totalFreeThrowsAttempted}`} />
                    {showAdvancedStats ? (
                      <>
                        <Signal label="2PT" value={`${summary.totalTwoPointersMade}/${summary.totalTwoPointersAttempted}`} />
                        <Signal label="3PT" value={`${summary.totalThreePointersMade}/${summary.totalThreePointersAttempted}`} />
                      </>
                    ) : null}
                    <Signal label="Rebounds" value={summary.totalRebounds} />
                    <Signal label="Assists" value={summary.totalAssists} />
                    {showAdvancedStats ? <Signal label="Turnovers" value={summary.totalTurnovers} /> : null}
                    <Signal label="Fouls" value={summary.totalFouls} />
                  </div>
                </article>
              ) : null}

              <article className="rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-2xl font-black">Game Notes</h2>
                <p className="mt-4 text-sm leading-6 text-slate-600">
                  {game.notes ?? "No game notes yet."}
                </p>
              </article>
              </aside>
            ) : null}
          </section>
        </div>
      </section>
    </main>
  );
}

function Metric({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="min-w-24 rounded-md bg-white px-3 py-2 text-vault-ink shadow-[0_12px_28px_rgba(17,19,24,.14)]">
      <div className="text-xl font-black">{value}</div>
      <div className="mt-1 text-[10px] font-black uppercase text-slate-500">{label}</div>
    </div>
  );
}

function ScoreTile({
  label,
  name,
  value
}: {
  label: string;
  name: string;
  value: string | number;
}) {
  return (
    <div className="rounded-panel border border-slate-200 bg-slate-50 p-4 shadow-inner">
      <div className="text-xs font-black uppercase text-slate-500">{label}</div>
      <div className="mt-2 min-h-12 text-5xl font-black leading-none text-vault-ink">
        {value}
      </div>
      <div className="mt-3 text-sm font-black leading-5 text-slate-600">{name}</div>
    </div>
  );
}

function SimpleScoreCounter({
  canEdit,
  gameId,
  opponentName,
  opponentScore,
  teamId,
  teamName,
  teamScore
}: {
  canEdit: boolean;
  gameId: string;
  opponentName: string;
  opponentScore: number;
  teamId: string;
  teamName: string;
  teamScore: number;
}) {
  return (
    <div className="rounded-panel border border-slate-200 bg-slate-50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <div>
          <h3 className="text-lg font-black">Score Counter</h3>
          <p className="mt-1 text-sm font-bold text-slate-500">
            Simple score tracking for scrimmages and exhibitions
          </p>
        </div>
        <span className="rounded-full bg-white px-3 py-1 text-xs font-black uppercase text-slate-500">
          {canEdit ? "Open" : "Closed"}
        </span>
      </div>
      <div className="mt-4 grid gap-3 md:grid-cols-2">
        <CounterRow
          canEdit={canEdit}
          gameId={gameId}
          label={teamName}
          score={teamScore}
          teamDeltaName="teamDelta"
          teamId={teamId}
        />
        <CounterRow
          canEdit={canEdit}
          gameId={gameId}
          label={opponentName}
          score={opponentScore}
          teamDeltaName="opponentDelta"
          teamId={teamId}
        />
      </div>
      {!canEdit ? (
        <p className="mt-4 rounded-md border border-slate-200 bg-white p-3 text-sm font-bold text-slate-500">
          Score counter edits close one day after game time.
        </p>
      ) : null}
    </div>
  );
}

function CounterRow({
  canEdit,
  gameId,
  label,
  score,
  teamDeltaName,
  teamId
}: {
  canEdit: boolean;
  gameId: string;
  label: string;
  score: number;
  teamDeltaName: "teamDelta" | "opponentDelta";
  teamId: string;
}) {
  return (
    <div className="rounded-panel border border-slate-200 bg-white p-4 shadow-[0_12px_28px_rgba(17,19,24,.06)]">
      <div className="flex items-center justify-between gap-3">
        <span className="min-w-0 truncate text-sm font-black text-slate-600">{label}</span>
        <span className="text-3xl font-black text-vault-ink">{score}</span>
      </div>
      {canEdit ? (
        <div className="mt-4 grid grid-cols-2 gap-3">
          <ScoreAdjustButton
            delta={-1}
            gameId={gameId}
            label="-"
            teamDeltaName={teamDeltaName}
            teamId={teamId}
          />
          <ScoreAdjustButton
            delta={1}
            gameId={gameId}
            label="+"
            teamDeltaName={teamDeltaName}
            teamId={teamId}
          />
        </div>
      ) : null}
    </div>
  );
}

function ScoreAdjustButton({
  delta,
  gameId,
  label,
  teamDeltaName,
  teamId
}: {
  delta: -1 | 1;
  gameId: string;
  label: string;
  teamDeltaName: "teamDelta" | "opponentDelta";
  teamId: string;
}) {
  const otherDeltaName = teamDeltaName === "teamDelta" ? "opponentDelta" : "teamDelta";
  const isIncrease = delta > 0;

  return (
    <form action={updateNonOfficialGameScore}>
      <input name="teamId" type="hidden" value={teamId} />
      <input name="gameId" type="hidden" value={gameId} />
      <input name="returnTo" type="hidden" value="game" />
      <input name={teamDeltaName} type="hidden" value={delta} />
      <input name={otherDeltaName} type="hidden" value={0} />
      <button
        className={[
          "min-h-12 w-full rounded-md px-3 text-2xl font-black leading-none shadow-[0_12px_24px_rgba(17,19,24,.12)] transition active:translate-y-px",
          isIncrease
            ? "bg-vault-red text-white hover:bg-[#a70f15]"
            : "border border-slate-200 bg-white text-vault-ink hover:border-vault-red hover:text-vault-red"
        ].join(" ")}
        type="submit"
      >
        {label}
      </button>
    </form>
  );
}

function ScoreAuditList({ events }: { events: GameDetailData["scoreAuditEvents"] }) {
  return (
    <div className="rounded-panel border border-slate-200 bg-slate-50 p-4">
      <div className="flex flex-wrap items-center justify-between gap-3">
        <h3 className="text-lg font-black">Score Changes</h3>
        <span className="rounded-full bg-white px-3 py-1 text-xs font-black uppercase text-slate-500">
          Audit trail
        </span>
      </div>
      <div className="mt-3 grid gap-2">
        {events.length ? (
          events.map((event) => (
            <div
              className="rounded-md border border-slate-200 bg-white p-3 text-sm"
              key={event.id}
            >
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="font-black text-vault-ink">
                  {formatAuditScore(event.previousOurScore, event.previousOpponentScore)} to{" "}
                  {event.newOurScore}-{event.newOpponentScore}
                </span>
                <span className="text-xs font-black uppercase text-slate-500">
                  {formatScoreDelta(event.teamDelta, event.opponentDelta)}
                </span>
              </div>
              <div className="mt-2 text-xs font-bold text-slate-500">
                {event.changedByName ?? "Unknown user"} · {formatDateTime(event.createdAt)}
              </div>
            </div>
          ))
        ) : (
          <p className="rounded-md border border-slate-200 bg-white p-3 text-sm font-bold text-slate-500">
            No score changes recorded yet.
          </p>
        )}
      </div>
    </div>
  );
}

function StatCell({ value }: { value: string | number }) {
  return <td className="px-3 py-4 text-right font-black">{value}</td>;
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
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: APP_TIME_ZONE
  }).format(new Date(value));
}

function formatAuditScore(ourScore: number | null, opponentScore: number | null) {
  if (ourScore === null || opponentScore === null) {
    return "Pending";
  }

  return `${ourScore}-${opponentScore}`;
}

function formatScoreDelta(teamDelta: number, opponentDelta: number) {
  if (teamDelta !== 0) {
    return `Team ${formatSignedNumber(teamDelta)}`;
  }

  return `Opponent ${formatSignedNumber(opponentDelta)}`;
}

function formatSignedNumber(value: number) {
  return value > 0 ? `+${value}` : String(value);
}

function formatStatus(status: string) {
  return status
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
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
