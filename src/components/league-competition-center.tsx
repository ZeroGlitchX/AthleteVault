"use client";

import Link from "next/link";
import { APP_TIME_ZONE } from "@/lib/datetime";
import { useMemo, useState } from "react";
import type {
  LeagueCompetitionGame,
  LeagueCompetitionTeam,
  LeagueOpsDivision,
  LeagueOpsSeason
} from "@/lib/dashboard";

type CompetitionTab = "standings" | "postseason";

type StandingRow = {
  teamId: string;
  teamName: string;
  gamesPlayed: number;
  wins: number;
  losses: number;
  ties: number;
  pointsFor: number;
  pointsAgainst: number;
};

const roundOrder = [
  "Play-In",
  "Round of 16",
  "Quarterfinal",
  "Semifinal",
  "Championship",
  "Consolation"
];

export function LeagueCompetitionCenter({
  divisions,
  games,
  leagueId,
  lockToPreferredTeam = false,
  preferredTeamId,
  readOnly = false,
  seasons,
  tieBreakPolicy,
  teams
}: {
  divisions: LeagueOpsDivision[];
  games: LeagueCompetitionGame[];
  leagueId: string;
  lockToPreferredTeam?: boolean;
  preferredTeamId?: string | null;
  readOnly?: boolean;
  seasons: LeagueOpsSeason[];
  tieBreakPolicy: string;
  teams: LeagueCompetitionTeam[];
}) {
  const preferredTeam =
    teams.find((team) => team.id === preferredTeamId) ?? null;
  const initialSeason =
    seasons.find((season) => season.id === preferredTeam?.seasonId) ??
    seasons.find((season) => season.status === "open") ??
    seasons[0] ??
    null;
  const initialDivision =
    divisions.find(
      (division) =>
        division.id === preferredTeam?.divisionId &&
        division.seasonId === initialSeason?.id
    ) ??
    divisions.find(
      (division) =>
        division.seasonId === initialSeason?.id && division.status === "active"
    ) ??
    divisions.find((division) => division.seasonId === initialSeason?.id) ??
    null;
  const [activeTab, setActiveTab] = useState<CompetitionTab>("standings");
  const [seasonId, setSeasonId] = useState(initialSeason?.id ?? "");
  const [divisionId, setDivisionId] = useState(initialDivision?.id ?? "");
  const availableDivisions = divisions.filter(
    (division) => division.seasonId === seasonId
  );
  const selectedSeason = seasons.find((season) => season.id === seasonId) ?? null;
  const selectedDivision =
    availableDivisions.find((division) => division.id === divisionId) ?? null;
  const divisionTeamIds = useMemo(
    () =>
      new Set(
        teams
          .filter(
            (team) =>
              team.seasonId === seasonId &&
              (!divisionId || team.divisionId === divisionId) &&
              team.status !== "archived"
          )
          .map((team) => team.id)
      ),
    [divisionId, seasonId, teams]
  );
  const standings = useMemo(
    () =>
      buildStandings({
        games,
        seasonId,
        teamIds: divisionTeamIds,
        teams
      }),
    [divisionTeamIds, games, seasonId, teams]
  );
  const postseasonGames = useMemo(
    () =>
      games.filter(
        (game) =>
          game.seasonId === seasonId &&
          game.competitionStage === "postseason" &&
          (divisionTeamIds.has(game.homeTeamId) ||
            divisionTeamIds.has(game.awayTeamId))
      ),
    [divisionTeamIds, games, seasonId]
  );
  const postseasonTeamIds = new Set(
    postseasonGames.flatMap((game) => [game.homeTeamId, game.awayTeamId])
  );
  const postseasonRounds = groupPostseasonGames(postseasonGames);
  const lockedGameCount = games.filter(
    (game) =>
      game.seasonId === seasonId &&
      game.competitionStage === "regular_season" &&
      game.statsStatus === "locked" &&
      (divisionTeamIds.has(game.homeTeamId) || divisionTeamIds.has(game.awayTeamId))
  ).length;

  function changeSeason(nextSeasonId: string) {
    setSeasonId(nextSeasonId);
    const nextDivision =
      divisions.find(
        (division) =>
          division.seasonId === nextSeasonId && division.status === "active"
      ) ?? divisions.find((division) => division.seasonId === nextSeasonId);
    setDivisionId(nextDivision?.id ?? "");
  }

  return (
    <section className="rounded-panel border border-slate-200 bg-white shadow-[0_18px_42px_rgba(17,19,24,.10)]">
      <div className="flex gap-2 rounded-t-panel border-b border-slate-200 bg-slate-50 p-3">
        <TabButton
          active={activeTab === "standings"}
          label="Standings"
          onClick={() => setActiveTab("standings")}
        />
        <TabButton
          active={activeTab === "postseason"}
          label="Postseason"
          onClick={() => setActiveTab("postseason")}
        />
      </div>

      <div className="grid gap-5 p-4 sm:p-6">
        {lockToPreferredTeam ? (
          <div className="grid min-w-0 gap-3 sm:grid-cols-3">
            <CompetitionContext
              label="Season"
              value={selectedSeason?.name ?? "Not assigned"}
            />
            <CompetitionContext
              label="Division"
              value={selectedDivision?.name ?? "Not assigned"}
            />
            <CompetitionContext
              label="Team"
              value={preferredTeam?.name ?? "Not assigned"}
            />
          </div>
        ) : (
          <div className="grid min-w-0 gap-4 md:grid-cols-2">
            <label className="grid min-w-0 gap-1 text-xs font-black uppercase tracking-wide text-slate-500">
              Season
              <select
                className="h-11 w-full min-w-0 max-w-full rounded-md border border-slate-200 bg-white px-3 text-sm font-bold normal-case tracking-normal text-vault-ink"
                onChange={(event) => changeSeason(event.target.value)}
                value={seasonId}
              >
                {seasons.map((season) => (
                  <option key={season.id} value={season.id}>
                    {season.name}
                  </option>
                ))}
              </select>
            </label>
            <label className="grid min-w-0 gap-1 text-xs font-black uppercase tracking-wide text-slate-500">
              Division
              <select
                className="h-11 w-full min-w-0 max-w-full rounded-md border border-slate-200 bg-white px-3 text-sm font-bold normal-case tracking-normal text-vault-ink"
                disabled={!availableDivisions.length}
                onChange={(event) => setDivisionId(event.target.value)}
                value={divisionId}
              >
                {!availableDivisions.length ? (
                  <option value="">No divisions</option>
                ) : null}
                {availableDivisions.map((division) => (
                  <option key={division.id} value={division.id}>
                    {division.name}
                  </option>
                ))}
              </select>
            </label>
          </div>
        )}

        {activeTab === "standings" ? (
          <StandingsPanel
            divisionName={selectedDivision?.name ?? "All teams"}
            lockedGameCount={lockedGameCount}
            postseasonTeamIds={postseasonTeamIds}
            preferredTeamId={preferredTeamId}
            rows={standings}
            tieBreakPolicy={tieBreakPolicy}
          />
        ) : (
          <PostseasonPanel
            divisionName={selectedDivision?.name ?? "All teams"}
            leagueId={leagueId}
            readOnly={readOnly}
            rounds={postseasonRounds}
            seasonName={selectedSeason?.name ?? "Season"}
          />
        )}
      </div>
    </section>
  );
}

function CompetitionContext({
  label,
  value
}: {
  label: string;
  value: string;
}) {
  return (
    <div className="min-w-0 rounded-md border border-slate-200 bg-slate-50 p-3">
      <div className="text-[10px] font-black uppercase tracking-wide text-slate-500">
        {label}
      </div>
      <div className="mt-1 break-words text-sm font-black text-vault-ink">
        {value}
      </div>
    </div>
  );
}

function StandingsPanel({
  divisionName,
  lockedGameCount,
  postseasonTeamIds,
  preferredTeamId,
  rows,
  tieBreakPolicy
}: {
  divisionName: string;
  lockedGameCount: number;
  postseasonTeamIds: Set<string>;
  preferredTeamId?: string | null;
  rows: StandingRow[];
  tieBreakPolicy: string;
}) {
  return (
    <div className="grid gap-4">
      <div className="flex flex-wrap items-end justify-between gap-3">
        <div>
          <h2 className="text-2xl font-black">{divisionName}</h2>
          <p className="mt-1 text-sm font-bold text-slate-500">
            Calculated from locked regular-season official results only.
          </p>
        </div>
        <div className="text-xs font-black uppercase text-slate-500">
          {rows.length} teams · {lockedGameCount} games recorded
        </div>
      </div>

      {rows.length ? (
        <div className="overflow-x-auto rounded-md border border-slate-200">
          <table className="min-w-[820px] w-full border-collapse text-sm">
            <thead className="bg-vault-night text-white">
              <tr>
                {["#", "Team", "GP", "W", "L", "T", "PCT", "PF", "PA", "DIFF", "Status"].map(
                  (label) => (
                    <th
                      className={[
                        "px-3 py-3 text-[10px] font-black uppercase tracking-wide",
                        label === "Team"
                          ? "text-left"
                          : label === "#"
                            ? "text-center"
                            : "text-right"
                      ].join(" ")}
                      key={label}
                    >
                      {label}
                    </th>
                  )
                )}
              </tr>
            </thead>
            <tbody>
              {rows.map((row, index) => {
                const differential = row.pointsFor - row.pointsAgainst;
                const percentage = row.gamesPlayed
                  ? (row.wins + row.ties * 0.5) / row.gamesPlayed
                  : 0;

                return (
                  <tr
                    className={[
                      "border-b border-slate-200 last:border-0",
                      row.teamId === preferredTeamId
                        ? "bg-red-50"
                        : "even:bg-slate-50"
                    ].join(" ")}
                    key={row.teamId}
                  >
                    <td className="px-3 py-3 text-center font-black">{index + 1}</td>
                    <td className="px-3 py-3 text-left font-black">{row.teamName}</td>
                    <td className="px-3 py-3 text-right">{row.gamesPlayed}</td>
                    <td className="px-3 py-3 text-right">{row.wins}</td>
                    <td className="px-3 py-3 text-right">{row.losses}</td>
                    <td className="px-3 py-3 text-right">{row.ties}</td>
                    <td className="px-3 py-3 text-right font-black">
                      {percentage.toFixed(3).replace(/^0/, "")}
                    </td>
                    <td className="px-3 py-3 text-right">{row.pointsFor}</td>
                    <td className="px-3 py-3 text-right">{row.pointsAgainst}</td>
                    <td
                      className={[
                        "px-3 py-3 text-right font-black",
                        differential > 0
                          ? "text-emerald-700"
                          : differential < 0
                            ? "text-vault-red"
                            : ""
                      ].join(" ")}
                    >
                      {differential > 0 ? "+" : ""}
                      {differential}
                    </td>
                    <td className="px-3 py-3 text-right">
                      <span
                        className={[
                          "inline-flex rounded-full px-2 py-1 text-[10px] font-black uppercase",
                          postseasonTeamIds.has(row.teamId)
                            ? "bg-emerald-50 text-emerald-700"
                            : "bg-slate-100 text-slate-600"
                        ].join(" ")}
                      >
                        {postseasonTeamIds.has(row.teamId)
                          ? "Postseason"
                          : "Regular Season"}
                      </span>
                    </td>
                  </tr>
                );
              })}
            </tbody>
          </table>
        </div>
      ) : (
        <EmptyState text="No registered teams are available for this season and division." />
      )}

      <p className="rounded-md border-l-4 border-vault-gold bg-amber-50 p-3 text-xs font-bold leading-5 text-amber-900">
        Tie-break policy: {tieBreakPolicy} League Ops confirms the official
        postseason seeds.
      </p>
    </div>
  );
}

function PostseasonPanel({
  divisionName,
  leagueId,
  readOnly,
  rounds,
  seasonName
}: {
  divisionName: string;
  leagueId: string;
  readOnly: boolean;
  rounds: Array<{ label: string; games: LeagueCompetitionGame[] }>;
  seasonName: string;
}) {
  return (
    <div className="grid gap-5">
      <div className="flex flex-wrap items-center justify-between gap-3 rounded-md bg-vault-night p-4 text-white">
        <div>
          <h2 className="text-xl font-black">
            {divisionName} · {seasonName}
          </h2>
          <p className="mt-1 text-xs font-bold text-slate-300">
            Automatically grouped from scheduled official postseason games.
          </p>
        </div>
        <span className="rounded-full bg-vault-red px-3 py-1 text-[10px] font-black uppercase">
          Manual bracket
        </span>
      </div>

      {rounds.length ? (
        <div className="grid items-start gap-4 xl:grid-cols-3">
          {rounds.map((round) => (
            <section className="grid gap-3" key={round.label}>
              <div className="flex items-center justify-between border-b-4 border-vault-red pb-2">
                <h3 className="text-sm font-black uppercase">
                  {formatRoundHeading(round.label)}
                </h3>
                <span className="text-[10px] font-black uppercase text-slate-500">
                  {round.games.length} {round.games.length === 1 ? "game" : "games"}
                </span>
              </div>
              {round.games.map((game) => (
                <PostseasonGameCard game={game} key={game.id} />
              ))}
            </section>
          ))}
        </div>
      ) : (
        <EmptyState text="No postseason games have been scheduled for this season and division." />
      )}

      <div className="rounded-md border border-dashed border-slate-300 bg-slate-50 p-4 text-xs font-bold leading-5 text-slate-600">
        League Ops creates each matchup and enters optional seeds. Recording a
        result does not create or populate the next round automatically.
        {!readOnly ? (
          <>
            {" "}
            <Link
              className="font-black text-vault-red hover:underline"
              href={`/leagues/${leagueId}/admin/schedule`}
            >
              Schedule postseason game
            </Link>
          </>
        ) : null}
      </div>
    </div>
  );
}

function PostseasonGameCard({ game }: { game: LeagueCompetitionGame }) {
  const isFinal = game.statsStatus === "locked";
  const homeWon =
    isFinal &&
    game.homeScore !== null &&
    game.awayScore !== null &&
    game.homeScore > game.awayScore;
  const awayWon =
    isFinal &&
    game.homeScore !== null &&
    game.awayScore !== null &&
    game.awayScore > game.homeScore;

  return (
    <Link
      className="overflow-hidden rounded-md border border-slate-200 bg-white shadow-[0_10px_24px_rgba(17,19,24,.08)] transition hover:-translate-y-0.5 hover:border-vault-red hover:shadow-[0_16px_30px_rgba(17,19,24,.12)]"
      href={`/teams/${game.homeTeamId}/games/${game.id}`}
    >
      <div className="flex items-center justify-between gap-3 bg-slate-50 px-3 py-2 text-[10px] font-black uppercase text-slate-500">
        <span>{game.postseasonLabel ?? "Postseason"}</span>
        <span>{isFinal ? "Final" : formatDateTime(game.startsAt)}</span>
      </div>
      <TeamLine
        name={game.homeTeamName}
        score={game.homeScore}
        seed={game.homeSeed}
        winner={homeWon}
      />
      <TeamLine
        name={game.awayTeamName}
        score={game.awayScore}
        seed={game.awaySeed}
        winner={awayWon}
      />
      <div className="border-t border-slate-200 px-3 py-2 text-xs font-bold text-slate-500">
        {game.location ?? "Location TBD"}
      </div>
    </Link>
  );
}

function TeamLine({
  name,
  score,
  seed,
  winner
}: {
  name: string;
  score: number | null;
  seed: number | null;
  winner: boolean;
}) {
  return (
    <div
      className={[
        "grid grid-cols-[28px_minmax(0,1fr)_auto] items-center gap-2 border-t border-slate-200 px-3 py-3 text-sm",
        winner ? "bg-emerald-50" : ""
      ].join(" ")}
    >
      <span className="text-center text-xs font-black text-slate-500">
        {seed ?? "—"}
      </span>
      <span className="truncate font-black">{name}</span>
      <span className="text-lg font-black">{score ?? "—"}</span>
    </div>
  );
}

function TabButton({
  active,
  label,
  onClick
}: {
  active: boolean;
  label: string;
  onClick: () => void;
}) {
  return (
    <button
      aria-pressed={active}
      className={[
        "min-h-11 rounded-md border px-5 text-xs font-black uppercase transition",
        active
          ? "border-vault-night bg-vault-night text-white"
          : "border-slate-200 bg-white text-slate-600 hover:border-vault-red hover:text-vault-red"
      ].join(" ")}
      onClick={onClick}
      type="button"
    >
      {label}
    </button>
  );
}

function EmptyState({ text }: { text: string }) {
  return (
    <p className="rounded-md border border-slate-200 bg-slate-50 p-5 text-sm font-bold text-slate-500">
      {text}
    </p>
  );
}

function buildStandings({
  games,
  seasonId,
  teamIds,
  teams
}: {
  games: LeagueCompetitionGame[];
  seasonId: string;
  teamIds: Set<string>;
  teams: LeagueCompetitionTeam[];
}) {
  const rows = new Map<string, StandingRow>();

  for (const team of teams) {
    if (team.seasonId === seasonId && teamIds.has(team.id)) {
      rows.set(team.id, {
        teamId: team.id,
        teamName: team.name,
        gamesPlayed: 0,
        wins: 0,
        losses: 0,
        ties: 0,
        pointsFor: 0,
        pointsAgainst: 0
      });
    }
  }

  for (const game of games) {
    if (
      game.seasonId !== seasonId ||
      game.competitionStage !== "regular_season" ||
      game.statsStatus !== "locked" ||
      game.homeScore === null ||
      game.awayScore === null
    ) {
      continue;
    }

    applyResult(rows.get(game.homeTeamId), game.homeScore, game.awayScore);
    applyResult(rows.get(game.awayTeamId), game.awayScore, game.homeScore);
  }

  return [...rows.values()].sort((a, b) => {
    const aPct = a.gamesPlayed ? (a.wins + a.ties * 0.5) / a.gamesPlayed : 0;
    const bPct = b.gamesPlayed ? (b.wins + b.ties * 0.5) / b.gamesPlayed : 0;
    return (
      bPct - aPct ||
      b.pointsFor - b.pointsAgainst - (a.pointsFor - a.pointsAgainst) ||
      b.pointsFor - a.pointsFor ||
      a.teamName.localeCompare(b.teamName)
    );
  });
}

function applyResult(
  row: StandingRow | undefined,
  pointsFor: number,
  pointsAgainst: number
) {
  if (!row) {
    return;
  }

  row.gamesPlayed += 1;
  row.pointsFor += pointsFor;
  row.pointsAgainst += pointsAgainst;

  if (pointsFor > pointsAgainst) {
    row.wins += 1;
  } else if (pointsFor < pointsAgainst) {
    row.losses += 1;
  } else {
    row.ties += 1;
  }
}

function groupPostseasonGames(games: LeagueCompetitionGame[]) {
  const groups = new Map<string, LeagueCompetitionGame[]>();

  for (const game of games) {
    const label = game.postseasonLabel ?? "Postseason";
    groups.set(label, [...(groups.get(label) ?? []), game]);
  }

  return [...groups.entries()]
    .sort(([a], [b]) => roundRank(a) - roundRank(b) || a.localeCompare(b))
    .map(([label, roundGames]) => ({
      label,
      games: [...roundGames].sort(
        (a, b) =>
          (a.homeSeed ?? Number.MAX_SAFE_INTEGER) -
            (b.homeSeed ?? Number.MAX_SAFE_INTEGER) ||
          new Date(a.startsAt).getTime() - new Date(b.startsAt).getTime()
      )
    }));
}

function roundRank(label: string) {
  const rank = roundOrder.indexOf(label);
  return rank === -1 ? roundOrder.length : rank;
}

function formatRoundHeading(label: string) {
  if (label === "Quarterfinal") {
    return "Quarterfinals";
  }

  if (label === "Semifinal") {
    return "Semifinals";
  }

  return label;
}

function formatLabel(value: string) {
  return value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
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
