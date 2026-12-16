"use client";

import Link from "next/link";
import { useState } from "react";
import { ScorekeeperModeSelector } from "@/components/scorekeeper-mode-selector";
import { AppHeaderBrand } from "@/components/app-header-brand";
import {
  addStatEvent,
  lockVerifiedStats,
  reviewStatCorrectionRequest,
  setScorekeeperPeriod,
  submitCapturedStats,
  togglePlayerCourtTime,
  undoLastStatEvent,
  verifySubmittedStats
} from "@/app/teams/[teamId]/games/[gameId]/scorekeeper/actions";
import type { GameStatCaptureData, StatCapturePlayer, StatCorrectionRequest } from "@/lib/dashboard";

type ScorekeeperProps = Omit<GameStatCaptureData, "game"> & {
  game: NonNullable<GameStatCaptureData["game"]>;
  selectedPlayerId?: string | null;
  selectedSide?: "away" | "home";
};

const playerEvents = [
  { label: "FTM", type: "free_throw_made" },
  { label: "FTX", type: "free_throw_missed" },
  { label: "2M", type: "point_2" },
  { label: "2X", type: "point_2_missed" },
  { label: "3M", type: "point_3" },
  { label: "3X", type: "point_3_missed" },
  { label: "Reb", type: "rebound" },
  { label: "Ast", type: "assist" },
  { label: "Stl", type: "steal" },
  { label: "TO", type: "turnover" },
  { label: "Foul", type: "foul" }
];

const raisedActionClass =
  "shadow-[0_8px_18px_rgba(17,19,24,.16)] transition hover:-translate-y-0.5 hover:shadow-[0_12px_24px_rgba(17,19,24,.2)] active:translate-y-0 active:shadow-[0_5px_12px_rgba(17,19,24,.16)]";

export function ScorekeeperView({
  awayPlayers,
  dashboard,
  correctionRequests,
  equalPlayMinutes,
  game,
  opponentScore,
  periodInfo,
  players,
  recentEvents,
  selectedPlayerId: initialSelectedPlayerId,
  selectedSide = "home",
  teamScore
}: ScorekeeperProps) {
  const activeTeam = dashboard.activeTeam;
  const pendingCorrectionCount = correctionRequests.filter(
    (request) => request.status === "pending"
  ).length;
  const sourceAvailable =
    !game.officialStatSource || game.officialStatSource === "live_scorekeeper";
  const isCaptureEditable =
    sourceAvailable &&
    (game.statsStatus === "draft" || game.statsStatus === "capturing");
  const hasFullCaptureStarted = game.officialStatSource === "live_scorekeeper";
  const canUseDetailedControls = isCaptureEditable && hasFullCaptureStarted;
  const canVerifyStats =
    sourceAvailable &&
    game.statsStatus === "submitted" &&
    pendingCorrectionCount === 0;
  const canLockStats =
    sourceAvailable &&
    game.statsStatus === "verified" &&
    pendingCorrectionCount === 0;
  const showAdvancedStats = shouldShowAdvancedStats(activeTeam?.ageGroup);
  const activePlayers = selectedSide === "away" ? awayPlayers : players;
  const statTeamId =
    selectedSide === "away" ? game.opponentTeamId ?? "" : activeTeam?.id ?? "";
  const routedSelectedPlayerId = activePlayers.some((player) => player.playerId === initialSelectedPlayerId)
    ? initialSelectedPlayerId ?? null
    : null;
  const [selectedPlayerId, setSelectedPlayerId] = useState<string | null>(routedSelectedPlayerId);
  const selectedPlayer = activePlayers.find((player) => player.playerId === selectedPlayerId) ?? null;

  return (
    <main className="min-h-screen bg-[#eef2f7]">
      <header className="border-b border-white/10 bg-vault-night px-6 py-4 text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <AppHeaderBrand leagueNames={[activeTeam?.leagueName]} workspace="Coach Workspace" />
          <div className="flex items-center gap-3">
            <div className="hidden text-sm font-bold text-slate-300 sm:block">
              Scorekeeper Mode
            </div>
            <Link
              className="inline-flex min-h-9 items-center justify-center rounded-md border border-white/15 bg-white/5 px-3 text-xs font-black text-slate-200 transition hover:bg-white/10 hover:text-white"
              href="/login"
            >
              Account
            </Link>
          </div>
        </div>
      </header>

      <section className="mx-auto grid max-w-[1600px] gap-5 px-4 py-6 sm:px-6">
        <ScorekeeperModeSelector
          activeMode="full"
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
            Selecting players and periods is safe. Full Stats becomes locked only
            after the first stat-pad event.
          </p>
        ) : null}

        <nav
          aria-label="Team stat entry"
          className="grid grid-cols-2 gap-2 rounded-panel border border-slate-200 bg-white p-2 shadow-sm"
        >
          <TeamStatTab
            active={selectedSide === "home"}
            href={`/teams/${activeTeam?.id ?? ""}/games/${game.id}/scorekeeper?mode=full&side=home`}
            label="Home"
            name={activeTeam?.name ?? "Home"}
            score={teamScore}
          />
          <TeamStatTab
            active={selectedSide === "away"}
            disabled={!game.opponentTeamId}
            href={`/teams/${activeTeam?.id ?? ""}/games/${game.id}/scorekeeper?mode=full&side=away`}
            label="Away"
            name={game.opponent}
            score={opponentScore}
          />
        </nav>

        {!sourceAvailable ? (
          <div className="rounded-panel border border-amber-300 bg-amber-50 p-4 text-sm font-black text-amber-900">
            This game already uses the simple scoreboard or paper-import workflow.
            Score sources cannot be mixed after capture begins.
          </div>
        ) : null}

        <section className="relative overflow-hidden rounded-panel bg-[linear-gradient(115deg,#111318_0%,#23191e_54%,#bb171e_100%)] p-6 text-white shadow-[0_22px_55px_rgba(17,19,24,.13)] sm:p-8">
          <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-1/2 border-l border-white/10 bg-[linear-gradient(90deg,rgba(255,255,255,.12)_1px,transparent_1px),linear-gradient(0deg,rgba(255,255,255,.08)_1px,transparent_1px)] bg-[length:42px_42px] md:block" />
          <div className="relative z-10">
            <div className="text-xs font-black uppercase text-vault-gold">
              Neutral Scorekeeper
            </div>
            <div className="mt-4 grid gap-6 lg:grid-cols-[1fr_360px]">
              <div>
                <h1 className="text-3xl font-black uppercase leading-none sm:text-5xl">
                  {activeTeam?.name} vs. {game.opponent}
                </h1>
                <p className="mt-4 text-slate-300">
                  Tap official player events as they happen. Coaches use the live view
                  and submit corrections after review.
                </p>
                <div className="mt-4 flex flex-wrap gap-2">
                  <StatusBadge status={game.statsStatus} />
                  {!isCaptureEditable ? (
                    <span className="rounded-full bg-white px-3 py-1 text-xs font-black text-vault-ink">
                      Scorekeeper edits closed
                    </span>
                  ) : null}
                  {pendingCorrectionCount > 0 ? (
                    <span className="rounded-full bg-white px-3 py-1 text-xs font-black text-vault-red">
                      {pendingCorrectionCount} pending correction
                      {pendingCorrectionCount === 1 ? "" : "s"}
                    </span>
                  ) : null}
                  <span className="rounded-full bg-white px-3 py-1 text-xs font-black text-vault-ink">
                    {formatPeriod(periodInfo.label, periodInfo.currentPeriod)}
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

        <section className="grid gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
          <div className="grid content-start gap-3">
            <article className="overflow-hidden rounded-panel border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-200 p-5">
                <h2 className="text-2xl font-black">Players</h2>
                <p className="mt-1 text-sm font-bold text-slate-500">
                  Select a player, then use the stat pad.
                </p>
              </div>
              <div className="divide-y-2 divide-vault-red/60">
                {activePlayers.length ? activePlayers.map((player) => (
                  <PlayerRosterRow
                    disabled={!canUseDetailedControls}
                    gameId={game.id}
                    isSelected={selectedPlayerId === player.playerId}
                    key={player.playerId}
                    onSelect={() => setSelectedPlayerId(player.playerId)}
                    player={player}
                    side={selectedSide}
                    showAdvancedStats={showAdvancedStats}
                    statTeamId={statTeamId}
                    teamId={activeTeam?.id ?? ""}
                  />
                )) : (
                  <p className="p-5 text-sm font-bold text-slate-500">
                    {selectedSide === "away"
                      ? "The away roster is not registered or has no active players."
                      : "No active home players are available."}
                  </p>
                )}
              </div>
            </article>
          </div>

          <aside className="grid content-start gap-6">
            <StatActionPad
              disabled={!isCaptureEditable}
              gameId={game.id}
              selectedPlayer={selectedPlayer}
              side={selectedSide}
              statTeamId={statTeamId}
              teamId={activeTeam?.id ?? ""}
            />

            <article className="rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
              <div className="flex items-start justify-between gap-3">
                <div>
                  <h2 className="text-2xl font-black">Period</h2>
                  <p className="mt-1 text-sm font-bold text-slate-500">
                    Current: {formatPeriod(periodInfo.label, periodInfo.currentPeriod)}
                    {periodInfo.periodLengthMin ? ` · ${periodInfo.periodLengthMin} min` : ""}
                  </p>
                </div>
                <span className="rounded-full bg-vault-night px-3 py-1 text-xs font-black text-white">
                  Live
                </span>
              </div>
              <div className="mt-4 grid grid-cols-2 gap-2">
                {Array.from({ length: periodInfo.periodCount }, (_, index) => index + 1).map((period) => (
                  <form action={setScorekeeperPeriod} key={period}>
                    <input name="teamId" type="hidden" value={activeTeam?.id ?? ""} />
                    <input name="gameId" type="hidden" value={game.id} />
                    <input name="period" type="hidden" value={period} />
                    <input name="selectedPlayerId" type="hidden" value={selectedPlayerId ?? ""} />
                    <input name="side" type="hidden" value={selectedSide} />
                    <button
                      className={[
                        "min-h-10 w-full rounded-md border px-3 text-sm font-black",
                        !isCaptureEditable
                          ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400"
                          : period === periodInfo.currentPeriod
                            ? `border-vault-red bg-vault-red text-white ${raisedActionClass}`
                            : `border-slate-200 bg-white text-vault-ink ${raisedActionClass}`
                      ].join(" ")}
                      disabled={!isCaptureEditable}
                      type="submit"
                    >
                      {formatPeriod(periodInfo.label, period)}
                    </button>
                  </form>
                ))}
              </div>
            </article>

            <article className="rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-2xl font-black">Controls</h2>
              <div className="mt-4 grid gap-2">
                <form action={undoLastStatEvent}>
                  <input name="teamId" type="hidden" value={activeTeam?.id ?? ""} />
                  <input name="gameId" type="hidden" value={game.id} />
                  <input name="selectedPlayerId" type="hidden" value={selectedPlayerId ?? ""} />
                  <input name="statTeamId" type="hidden" value={statTeamId} />
                  <input name="side" type="hidden" value={selectedSide} />
                  <button
                    className={[
                      "w-full rounded-md border px-4 py-3 text-sm font-black",
                      canUseDetailedControls
                        ? `border-slate-200 bg-white text-vault-ink ${raisedActionClass}`
                        : "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400"
                    ].join(" ")}
                    disabled={!canUseDetailedControls}
                    type="submit"
                  >
                    Undo Last Event
                  </button>
                </form>
                <form action={submitCapturedStats}>
                  <input name="teamId" type="hidden" value={activeTeam?.id ?? ""} />
                  <input name="gameId" type="hidden" value={game.id} />
                  <button
                    className={[
                      "w-full rounded-md px-4 py-3 text-sm font-black",
                      canUseDetailedControls
                        ? `bg-vault-red text-white ${raisedActionClass}`
                        : "cursor-not-allowed bg-slate-100 text-slate-400"
                    ].join(" ")}
                    disabled={!canUseDetailedControls}
                    type="submit"
                  >
                    Submit Final Stats
                  </button>
                </form>
                <form action={verifySubmittedStats}>
                  <input name="teamId" type="hidden" value={activeTeam?.id ?? ""} />
                  <input name="gameId" type="hidden" value={game.id} />
                  <button
                    className={[
                      "w-full rounded-md px-4 py-3 text-sm font-black",
                      canVerifyStats
                        ? `bg-vault-night text-white ${raisedActionClass}`
                        : "cursor-not-allowed bg-slate-100 text-slate-400"
                    ].join(" ")}
                    disabled={!canVerifyStats}
                    type="submit"
                  >
                    Verify Official Stats
                  </button>
                </form>
                <form action={lockVerifiedStats}>
                  <input name="teamId" type="hidden" value={activeTeam?.id ?? ""} />
                  <input name="gameId" type="hidden" value={game.id} />
                  <button
                    className={[
                      "w-full rounded-md px-4 py-3 text-sm font-black",
                      canLockStats
                        ? `bg-vault-red text-white ${raisedActionClass}`
                        : "cursor-not-allowed bg-slate-100 text-slate-400"
                    ].join(" ")}
                    disabled={!canLockStats}
                    type="submit"
                  >
                    Lock Official Stats
                  </button>
                </form>
                {pendingCorrectionCount > 0 ? (
                  <p className="rounded-md bg-red-50 p-3 text-sm font-bold text-vault-red">
                    Resolve {pendingCorrectionCount} pending correction request
                    {pendingCorrectionCount === 1 ? "" : "s"} before verification.
                  </p>
                ) : null}
              </div>
            </article>

            <RecentEvents events={recentEvents} />

            <CorrectionReview
              gameId={game.id}
              requests={correctionRequests}
              teamId={activeTeam?.id ?? ""}
            />
          </aside>
        </section>
      </section>
    </main>
  );
}

function PlayerRosterRow({
  disabled,
  gameId,
  isSelected,
  onSelect,
  player,
  side,
  showAdvancedStats,
  statTeamId,
  teamId
}: {
  disabled: boolean;
  gameId: string;
  isSelected: boolean;
  onSelect: () => void;
  player: StatCapturePlayer;
  side: "away" | "home";
  showAdvancedStats: boolean;
  statTeamId: string;
  teamId: string;
}) {
  return (
    <article
      className={[
        "grid gap-3 p-4 transition sm:grid-cols-[minmax(0,1fr)_130px]",
        isSelected ? "bg-red-50/60 ring-2 ring-vault-red/70" : "bg-white hover:bg-slate-50"
      ].join(" ")}
    >
      <button
        className="min-w-0 text-left"
        onClick={onSelect}
        type="button"
      >
        <div className="grid gap-3 lg:grid-cols-[190px_minmax(0,1fr)]">
          <div className="flex flex-wrap items-center gap-2">
            <div className="text-lg font-black">#{player.jersey ?? "--"} {player.playerName}</div>
            {player.onCourt ? (
              <span className="rounded-full bg-emerald-50 px-2 py-1 text-xs font-black text-emerald-700">
                On court
              </span>
            ) : null}
            {isSelected ? (
              <span className="rounded-full bg-vault-red px-2 py-1 text-xs font-black text-white">
                Selected
              </span>
            ) : null}
            <div className="w-full text-sm font-bold text-slate-500">{player.position ?? "Position TBD"}</div>
          </div>
          <div
            className={[
              "grid gap-2 text-center text-sm",
              showAdvancedStats
                ? "grid-cols-[repeat(auto-fit,minmax(58px,1fr))]"
                : "grid-cols-[repeat(auto-fit,minmax(56px,1fr))]"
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
      </button>
      <form action={togglePlayerCourtTime} className="self-start">
        <input name="teamId" type="hidden" value={teamId} />
        <input name="statTeamId" type="hidden" value={statTeamId} />
        <input name="gameId" type="hidden" value={gameId} />
        <input name="playerId" type="hidden" value={player.playerId} />
        <input name="side" type="hidden" value={side} />
        <button
          className={[
            "min-h-10 w-full rounded-md px-3 text-sm font-black",
            disabled
              ? "cursor-not-allowed bg-slate-100 text-slate-400"
              : player.onCourt
                ? `bg-vault-red text-white ${raisedActionClass}`
                : `bg-vault-night text-white ${raisedActionClass}`
          ].join(" ")}
          disabled={disabled}
          type="submit"
        >
          {player.onCourt ? "Stop Min" : "Start Min"}
        </button>
      </form>
    </article>
  );
}

function StatActionPad({
  disabled,
  gameId,
  selectedPlayer,
  side,
  statTeamId,
  teamId
}: {
  disabled: boolean;
  gameId: string;
  selectedPlayer: StatCapturePlayer | null;
  side: "away" | "home";
  statTeamId: string;
  teamId: string;
}) {
  const actionDisabled = disabled || !selectedPlayer;

  return (
    <article className="rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl font-black">Stat Pad</h2>
          <p className="mt-1 text-sm font-bold text-slate-500">
            {selectedPlayer
              ? `Logging for #${selectedPlayer.jersey ?? "--"} ${selectedPlayer.playerName}`
              : "Select a player to enable stat buttons"}
          </p>
        </div>
        <span
          className={[
            "rounded-full px-3 py-1 text-xs font-black uppercase",
            selectedPlayer ? "bg-vault-red text-white" : "bg-slate-100 text-slate-500"
          ].join(" ")}
        >
          {selectedPlayer ? "Ready" : "No player"}
        </span>
      </div>
      <div className="mt-4 grid grid-cols-3 gap-2">
        {playerEvents.map((event) => (
          <EventButton
            eventType={event.type}
            disabled={actionDisabled}
            gameId={gameId}
            key={event.type}
            label={event.label}
            playerId={selectedPlayer?.playerId ?? null}
            side={side}
            statTeamId={statTeamId}
            teamId={teamId}
          />
        ))}
      </div>
    </article>
  );
}

function EventButton({
  eventType,
  disabled,
  gameId,
  label,
  playerId,
  side,
  statTeamId,
  teamId
}: {
  eventType: string;
  disabled: boolean;
  gameId: string;
  label: string;
  playerId: string | null;
  side: "away" | "home";
  statTeamId: string;
  teamId: string;
}) {
  return (
    <form action={addStatEvent}>
      <input name="teamId" type="hidden" value={teamId} />
      <input name="statTeamId" type="hidden" value={statTeamId} />
      <input name="gameId" type="hidden" value={gameId} />
      <input name="eventType" type="hidden" value={eventType} />
      <input name="side" type="hidden" value={side} />
      {playerId ? <input name="playerId" type="hidden" value={playerId} /> : null}
      <button
        className={[
          "h-12 w-full rounded-md border px-1.5 text-sm font-black",
          disabled
            ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400"
            : `border-slate-200 bg-white text-vault-ink ${raisedActionClass} hover:bg-vault-red hover:text-white`
        ].join(" ")}
        disabled={disabled}
        type="submit"
      >
        {label}
      </button>
    </form>
  );
}

function TeamStatTab({
  active,
  disabled = false,
  href,
  label,
  name,
  score
}: {
  active: boolean;
  disabled?: boolean;
  href: string;
  label: string;
  name: string;
  score: number;
}) {
  const content = (
    <>
      <span className="text-xs font-black uppercase opacity-70">{label}</span>
      <span className="truncate text-sm font-black">{name}</span>
      <span className="text-2xl font-black tabular-nums">{score}</span>
    </>
  );

  if (disabled) {
    return (
      <div className="grid min-h-20 cursor-not-allowed content-center rounded-md bg-slate-100 px-3 text-center text-slate-400">
        {content}
      </div>
    );
  }

  return (
    <Link
      aria-current={active ? "page" : undefined}
      className={[
        "grid min-h-20 content-center rounded-md px-3 text-center transition",
        active
          ? "bg-vault-red text-white shadow-[0_10px_22px_rgba(187,23,30,.22)]"
          : "bg-slate-50 text-vault-ink hover:bg-slate-100"
      ].join(" ")}
      href={href}
    >
      {content}
    </Link>
  );
}

function ScoreBox({ label, value }: { label: string; value: number }) {
  return (
    <div className="rounded-panel bg-white p-4 text-vault-ink shadow-[0_12px_28px_rgba(17,19,24,.14)]">
      <div className="text-4xl font-black">{value}</div>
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

function StatusBadge({ status }: { status: string }) {
  const isFinal = status === "verified" || status === "locked";

  return (
    <span
      className={[
        "rounded-full px-3 py-1 text-xs font-black uppercase",
        isFinal ? "bg-emerald-50 text-emerald-700" : "bg-white text-vault-ink"
      ].join(" ")}
    >
      {formatLabel(status)}
    </span>
  );
}

function RecentEvents({ events }: { events: ScorekeeperProps["recentEvents"] }) {
  return (
    <article className="rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-2xl font-black">Recent Events</h2>
      <div className="mt-4 grid gap-2">
        {events.length ? (
          events.map((event) => (
            <div className="rounded-md bg-slate-50 p-3 text-sm" key={event.id}>
              {event.periodNumber ? (
                <span className="mr-2 rounded bg-white px-2 py-1 text-xs font-black text-vault-red">
                  P{event.periodNumber}
                </span>
              ) : null}
              <span className="font-black">{event.playerName ?? "Opponent"}</span>{" "}
              <span className="font-bold text-slate-500">{labelEvent(event.eventType)}</span>
            </div>
          ))
        ) : (
          <p className="text-sm font-bold text-slate-500">No events captured yet.</p>
        )}
      </div>
    </article>
  );
}

function CorrectionReview({
  gameId,
  requests,
  teamId
}: {
  gameId: string;
  requests: StatCorrectionRequest[];
  teamId: string;
}) {
  return (
    <article className="rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
      <h2 className="text-2xl font-black">Player Stat Correction Review</h2>
      <p className="mt-2 text-sm leading-6 text-slate-600">
        Review coach-submitted non-scoring player stat requests here. Approval cannot change
        official score, winner, standings, or player point attribution.
      </p>

      <div className="mt-4 grid gap-3">
        {requests.length ? (
          requests.map((request) => (
            <div className="rounded-panel border border-slate-200 bg-slate-50 p-3" key={request.id}>
              <div className="flex flex-wrap items-center justify-between gap-2">
                <span className="text-xs font-black uppercase text-slate-500">
                  {formatLabel(request.correctionType)}
                  {request.playerName ? ` · ${request.playerName}` : ""}
                </span>
                <span className="rounded-full bg-white px-2 py-1 text-xs font-black text-vault-red">
                  {formatLabel(request.status)}
                </span>
              </div>
              <p className="mt-2 text-sm font-bold leading-6 text-vault-ink">
                {request.requestedChange}
              </p>
              {request.rationale ? (
                <p className="mt-2 text-sm leading-6 text-slate-600">{request.rationale}</p>
              ) : null}
              {request.status === "pending" ? (
                <form action={reviewStatCorrectionRequest} className="mt-3 grid gap-2">
                  <input name="teamId" type="hidden" value={teamId} />
                  <input name="gameId" type="hidden" value={gameId} />
                  <input name="requestId" type="hidden" value={request.id} />
                  <textarea
                    className="min-h-20 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-vault-ink"
                    name="resolutionNote"
                    placeholder="Resolution note"
                  />
                  <div className="grid grid-cols-2 gap-2">
                    <button
                      className={`rounded-md bg-vault-night px-3 py-2 text-sm font-black text-white ${raisedActionClass}`}
                      name="status"
                      type="submit"
                      value="approved"
                    >
                      Approve
                    </button>
                    <button
                      className={`rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-black text-slate-600 ${raisedActionClass}`}
                      name="status"
                      type="submit"
                      value="rejected"
                    >
                      Reject
                    </button>
                  </div>
                </form>
              ) : (
                <p className="mt-3 text-xs font-bold text-slate-500">
                  {request.reviewedByName ?? "Reviewed"} ·{" "}
                  {request.resolutionNote ?? "No resolution note."}
                </p>
              )}
            </div>
          ))
        ) : (
          <p className="text-sm font-bold text-slate-500">No player stat correction requests.</p>
        )}
      </div>
    </article>
  );
}

function labelEvent(eventType: string) {
  if (eventType === "player_in") {
    return "entered game";
  }

  if (eventType === "player_out") {
    return "left game";
  }

  return eventType.replaceAll("_", " ");
}

function formatLabel(value: string) {
  return value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function formatPeriod(label: string, period: number) {
  return `${label}${period}`;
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

function formatLiveMinutes(seconds: number) {
  const minutes = Math.floor(seconds / 60);
  const remainingSeconds = seconds % 60;

  return `${minutes}:${String(remainingSeconds).padStart(2, "0")}`;
}
