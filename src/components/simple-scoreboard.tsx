import Link from "next/link";
import {
  adjustSimpleScore,
  setSimpleScoreboardPeriod,
  submitSimpleScoreboard,
  undoSimpleScore
} from "@/app/teams/[teamId]/games/[gameId]/scorekeeper/actions";
import { ScorekeeperModeSelector } from "@/components/scorekeeper-mode-selector";
import { AppHeaderBrand } from "@/components/app-header-brand";
import type { SimpleScoreboardData } from "@/lib/dashboard";

const raisedButton =
  "shadow-[0_10px_22px_rgba(17,19,24,.16)] transition active:translate-y-0.5 active:shadow-[0_5px_12px_rgba(17,19,24,.14)]";

export function SimpleScoreboardView({
  data
}: {
  data: SimpleScoreboardData & { game: NonNullable<SimpleScoreboardData["game"]> };
}) {
  const activeTeam = data.dashboard.activeTeam;
  const game = data.game;
  const sourceAvailable =
    !game.officialStatSource || game.officialStatSource === "simple_scoreboard";
  const editable =
    sourceAvailable &&
    (game.statsStatus === "draft" || game.statsStatus === "capturing");
  const hasScoreboardStarted = game.officialStatSource === "simple_scoreboard";

  return (
    <main className="min-h-screen bg-[#eef2f7] text-vault-ink">
      <header className="border-b border-white/10 bg-vault-night px-4 py-4 text-white sm:px-6">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <AppHeaderBrand leagueNames={[activeTeam?.leagueName]} workspace="Scorekeeper" />
          <Link
            className="inline-flex min-h-9 items-center rounded-md border border-white/15 bg-white/5 px-3 text-xs font-black"
            href="/login"
          >
            Account
          </Link>
        </div>
      </header>

      <section className="mx-auto grid max-w-5xl gap-4 px-3 py-4 sm:px-6 sm:py-6">
        <ScorekeeperModeSelector
          activeMode="simple"
          gameId={game.id}
          lockedMode={
            game.officialStatSource === "simple_scoreboard"
              ? "simple"
              : game.officialStatSource === "live_scorekeeper"
                ? "full"
                : null
          }
          teamId={activeTeam?.id ?? ""}
        />

        {!game.officialStatSource ? (
          <p className="rounded-md border border-slate-200 bg-white p-3 text-center text-xs font-bold text-slate-500">
            This mode becomes locked only after the first score is recorded.
          </p>
        ) : null}

        <section className="relative overflow-hidden rounded-panel bg-[linear-gradient(115deg,#111318_0%,#23191e_54%,#bb171e_100%)] p-4 text-white shadow-[0_22px_55px_rgba(17,19,24,.13)] sm:p-7">
          <div className="text-xs font-black uppercase text-vault-gold">
            Phone Scoreboard
          </div>
          <h1 className="mt-2 text-2xl font-black uppercase leading-none sm:text-4xl">
            {activeTeam?.name} vs. {game.opponent}
          </h1>
          <div className="mt-4 flex flex-wrap gap-2">
            <span className="rounded-full bg-white px-3 py-1 text-xs font-black uppercase text-vault-ink">
              {formatPeriod(data.periodInfo.label, data.periodInfo.currentPeriod)}
            </span>
            <span className="rounded-full bg-white px-3 py-1 text-xs font-black uppercase text-vault-ink">
              {formatStatus(game.statsStatus)}
            </span>
          </div>
        </section>

        {!sourceAvailable ? (
          <div className="rounded-panel border border-amber-300 bg-amber-50 p-4 text-sm font-black text-amber-900">
            This game already uses the full digital stats or paper-import workflow.
            Score sources cannot be mixed after capture begins.
          </div>
        ) : null}

        <section className="grid gap-4 sm:grid-cols-2">
          <TeamScoreCard
            editable={editable}
            gameId={game.id}
            label="Home"
            name={activeTeam?.name ?? "Home"}
            score={data.teamScore}
            side="home"
            teamId={activeTeam?.id ?? ""}
          />
          <TeamScoreCard
            editable={editable}
            gameId={game.id}
            label="Away"
            name={game.opponent}
            score={data.opponentScore}
            side="away"
            teamId={activeTeam?.id ?? ""}
          />
        </section>

        <section className="grid gap-4 lg:grid-cols-[minmax(0,1fr)_320px]">
          <article className="rounded-panel border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <div className="flex items-start justify-between gap-3">
              <div>
                <h2 className="text-xl font-black">Period</h2>
                <p className="text-sm font-bold text-slate-500">
                  Tap the active quarter or half.
                </p>
              </div>
              <span className="rounded-full bg-vault-night px-3 py-1 text-xs font-black text-white">
                {formatPeriod(data.periodInfo.label, data.periodInfo.currentPeriod)}
              </span>
            </div>
            <div className="mt-4 grid grid-cols-2 gap-2 sm:grid-cols-4">
              {Array.from(
                { length: data.periodInfo.periodCount },
                (_, index) => index + 1
              ).map((period) => (
                <form action={setSimpleScoreboardPeriod} key={period}>
                  <input name="teamId" type="hidden" value={activeTeam?.id ?? ""} />
                  <input name="gameId" type="hidden" value={game.id} />
                  <input name="period" type="hidden" value={period} />
                  <button
                    className={[
                      "min-h-12 w-full rounded-md px-3 text-sm font-black",
                      period === data.periodInfo.currentPeriod
                        ? `bg-vault-red text-white ${raisedButton}`
                        : `border border-slate-200 bg-white ${raisedButton}`,
                      !editable ? "cursor-not-allowed opacity-50" : ""
                    ].join(" ")}
                    disabled={!editable}
                    type="submit"
                  >
                    {formatPeriod(data.periodInfo.label, period)}
                  </button>
                </form>
              ))}
            </div>
          </article>

          <article className="rounded-panel border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
            <h2 className="text-xl font-black">Game Controls</h2>
            <div className="mt-4 grid gap-3">
              <form action={undoSimpleScore}>
                <input name="teamId" type="hidden" value={activeTeam?.id ?? ""} />
                <input name="gameId" type="hidden" value={game.id} />
                <button
                  className={`min-h-12 w-full rounded-md border border-slate-200 bg-white px-4 text-sm font-black ${raisedButton} disabled:cursor-not-allowed disabled:opacity-50`}
                  disabled={!editable || !data.canUndoScore}
                  type="submit"
                >
                  Undo Last Score
                </button>
              </form>
              <form action={submitSimpleScoreboard}>
                <input name="teamId" type="hidden" value={activeTeam?.id ?? ""} />
                <input name="gameId" type="hidden" value={game.id} />
                <button
                  className={`min-h-12 w-full rounded-md bg-vault-red px-4 text-sm font-black text-white ${raisedButton} disabled:cursor-not-allowed disabled:bg-slate-300`}
                  disabled={!editable || !hasScoreboardStarted}
                  type="submit"
                >
                  Submit Final Score
                </button>
              </form>
            </div>
            <p className="mt-3 text-xs font-bold leading-5 text-slate-500">
              Submission sends the score to League Ops for review. It does not lock
              the official result.
            </p>
          </article>
        </section>

        <RecentScoreChanges
          events={data.scoreboardEvents}
          homeName={activeTeam?.name ?? "Home"}
          awayName={game.opponent}
        />
      </section>
    </main>
  );
}

function TeamScoreCard({
  editable,
  gameId,
  label,
  name,
  score,
  side,
  teamId
}: {
  editable: boolean;
  gameId: string;
  label: string;
  name: string;
  score: number;
  side: "home" | "away";
  teamId: string;
}) {
  return (
    <article className="rounded-panel border border-slate-200 bg-white p-4 text-center shadow-[0_16px_38px_rgba(17,19,24,.12)] sm:p-5">
      <div className="text-xs font-black uppercase text-vault-red">{label}</div>
      <h2 className="mt-1 truncate text-xl font-black">{name}</h2>
      <div className="my-4 text-7xl font-black leading-none tabular-nums sm:text-8xl">
        {score}
      </div>
      <div className="grid grid-cols-3 gap-2">
        {[1, 2, 3].map((delta) => (
          <ScoreButton
            delta={delta}
            disabled={!editable}
            gameId={gameId}
            key={delta}
            side={side}
            teamId={teamId}
          />
        ))}
      </div>
      <ScoreButton
        delta={-1}
        disabled={!editable || score === 0}
        gameId={gameId}
        side={side}
        teamId={teamId}
        wide
      />
    </article>
  );
}

function ScoreButton({
  delta,
  disabled,
  gameId,
  side,
  teamId,
  wide = false
}: {
  delta: number;
  disabled: boolean;
  gameId: string;
  side: "home" | "away";
  teamId: string;
  wide?: boolean;
}) {
  return (
    <form action={adjustSimpleScore} className={wide ? "mt-2" : ""}>
      <input name="teamId" type="hidden" value={teamId} />
      <input name="gameId" type="hidden" value={gameId} />
      <input name="side" type="hidden" value={side} />
      <input name="delta" type="hidden" value={delta} />
      <button
        className={[
          "min-h-14 w-full rounded-md text-lg font-black",
          delta > 0
            ? `bg-vault-night text-white ${raisedButton}`
            : `border border-slate-200 bg-slate-50 text-slate-600 ${raisedButton}`,
          disabled ? "cursor-not-allowed opacity-40" : ""
        ].join(" ")}
        disabled={disabled}
        type="submit"
      >
        {delta > 0 ? `+${delta}` : delta}
      </button>
    </form>
  );
}

function RecentScoreChanges({
  awayName,
  events,
  homeName
}: {
  awayName: string;
  events: SimpleScoreboardData["scoreboardEvents"];
  homeName: string;
}) {
  return (
    <article className="rounded-panel border border-slate-200 bg-white p-4 shadow-sm sm:p-5">
      <h2 className="text-xl font-black">Recent Score Changes</h2>
      <div className="mt-4 grid gap-2">
        {events.length ? (
          events.map((event) => (
            <div
              className="flex items-center justify-between gap-3 rounded-md bg-slate-50 p-3"
              key={event.id}
            >
              <div>
                <div className="text-sm font-black">
                  {event.side === "home" ? homeName : awayName}{" "}
                  {event.delta > 0 ? `+${event.delta}` : event.delta}
                </div>
                <div className="text-xs font-bold text-slate-500">
                  {formatPeriod("P", event.periodNumber)}
                </div>
              </div>
              <div className="text-lg font-black tabular-nums">
                {event.newHomeScore}–{event.newAwayScore}
              </div>
            </div>
          ))
        ) : (
          <p className="text-sm font-bold text-slate-500">
            No score changes recorded yet.
          </p>
        )}
      </div>
    </article>
  );
}

function formatPeriod(label: string, period: number) {
  return `${label}${period}`;
}

function formatStatus(value: string) {
  return value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}
