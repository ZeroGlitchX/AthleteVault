"use client";

import { useMemo, useState } from "react";
import { createScheduledGame } from "@/lib/actions/games";
import type { LeagueOpsTeam } from "@/lib/dashboard";

export function LeagueOfficialGameForm({
  defaultStartsAt,
  leagueId,
  teams
}: {
  defaultStartsAt: string;
  leagueId: string;
  teams: LeagueOpsTeam[];
}) {
  const [homeTeamId, setHomeTeamId] = useState("");
  const [competitionStage, setCompetitionStage] = useState("regular_season");
  const homeTeam = teams.find((team) => team.id === homeTeamId) ?? null;
  const opponentTeams = useMemo(
    () =>
      homeTeam
        ? teams.filter(
            (team) => team.id !== homeTeam.id && team.seasonId === homeTeam.seasonId
          )
        : [],
    [homeTeam, teams]
  );

  return (
    <form action={createScheduledGame} className="mt-5 flex flex-1 flex-col gap-4">
      <input name="leagueId" type="hidden" value={leagueId} />
      <input name="gameType" type="hidden" value="official" />
      <div className="grid gap-4 md:grid-cols-2">
        <label className="grid min-w-0 gap-1 text-sm font-bold text-slate-600">
          Home team
          <select
            className="h-11 min-w-0 rounded-md border border-slate-200 bg-white px-3 font-bold text-vault-ink"
            name="teamId"
            onChange={(event) => {
              setHomeTeamId(event.target.value);
              setCompetitionStage("regular_season");
            }}
            required
            value={homeTeamId}
          >
            <option value="">Choose team</option>
            {teams.map((team) => (
              <option key={team.id} value={team.id}>
                {team.name} · {team.seasonName}
              </option>
            ))}
          </select>
        </label>

        <label className="grid min-w-0 gap-1 text-sm font-bold text-slate-600">
          Away team
          <select
            className="h-11 min-w-0 rounded-md border border-slate-200 bg-white px-3 font-bold text-vault-ink disabled:bg-slate-100 disabled:text-slate-400"
            disabled={!homeTeam || !opponentTeams.length}
            key={homeTeamId}
            name="opponentTeamId"
            required
          >
            <option value="">
              {homeTeam ? "Choose same-season opponent" : "Choose home team first"}
            </option>
            {opponentTeams.map((team) => (
              <option key={team.id} value={team.id}>
                {team.name} · {team.divisionName}
              </option>
            ))}
          </select>
        </label>
      </div>
      <p className="-mt-2 text-xs font-bold leading-5 text-slate-500">
        Official opponents must be active registrations in the same managed season.
      </p>

      <div className="grid gap-4 md:grid-cols-2">
        <label className="grid min-w-0 gap-1 text-sm font-bold text-slate-600">
          Season stage
          <select
            className="h-11 min-w-0 rounded-md border border-slate-200 bg-white px-3 font-bold text-vault-ink"
            name="competitionStage"
            onChange={(event) => setCompetitionStage(event.target.value)}
            value={competitionStage}
          >
            <option value="preseason">Preseason</option>
            <option value="regular_season">Regular Season</option>
            <option value="postseason">Postseason</option>
          </select>
        </label>

        <label className="grid min-w-0 gap-1 text-sm font-bold text-slate-600">
          Postseason round
          <select
            className="h-11 min-w-0 rounded-md border border-slate-200 bg-white px-3 font-bold text-vault-ink disabled:bg-slate-100 disabled:text-slate-400"
            disabled={competitionStage !== "postseason"}
            name="postseasonLabel"
          >
            <option value="">Postseason game</option>
            <option value="Play-In">Play-In</option>
            <option value="Round of 16">Round of 16</option>
            <option value="Quarterfinal">Quarterfinal</option>
            <option value="Semifinal">Semifinal</option>
            <option value="Championship">Championship</option>
            <option value="Consolation">Consolation</option>
          </select>
        </label>
      </div>

      {competitionStage === "postseason" ? (
        <div className="grid gap-4 md:grid-cols-2">
          <label className="grid min-w-0 gap-1 text-sm font-bold text-slate-600">
            Home seed
            <input
              className="h-11 min-w-0 rounded-md border border-slate-200 bg-white px-3 font-bold text-vault-ink"
              max="99"
              min="1"
              name="homeSeed"
              placeholder="Example: 1"
              type="number"
            />
          </label>
          <label className="grid min-w-0 gap-1 text-sm font-bold text-slate-600">
            Away seed
            <input
              className="h-11 min-w-0 rounded-md border border-slate-200 bg-white px-3 font-bold text-vault-ink"
              max="99"
              min="1"
              name="awaySeed"
              placeholder="Example: 8"
              type="number"
            />
          </label>
        </div>
      ) : null}

      {competitionStage === "postseason" ? (
        <p className="-mt-2 text-xs font-bold leading-5 text-slate-500">
          Seeds are entered by League Ops and displayed as published. AthleteVault
          does not choose or advance seeds automatically.
        </p>
      ) : null}

      <div className="grid gap-4 md:grid-cols-2">
        <label className="grid min-w-0 gap-1 text-sm font-bold text-slate-600">
          Game date and time
          <input
            className="h-11 min-w-0 rounded-md border border-slate-200 bg-white px-3 font-bold text-vault-ink"
            defaultValue={defaultStartsAt}
            name="startsAt"
            required
            type="datetime-local"
          />
        </label>

        <label className="grid min-w-0 gap-1 text-sm font-bold text-slate-600">
          Location
          <input
            className="h-11 min-w-0 rounded-md border border-slate-200 bg-white px-3 font-bold text-vault-ink"
            name="location"
            placeholder="Example: Tournament C - Court 2"
          />
        </label>
      </div>

      <label className="grid min-w-0 gap-1 text-sm font-bold text-slate-600">
        Notes
        <textarea
          className="min-h-20 min-w-0 rounded-md border border-slate-200 bg-white px-3 py-2 font-medium text-vault-ink"
          name="notes"
          placeholder="Optional: court notes, uniform color, or event instructions."
        />
      </label>

      <button
        className="mt-auto min-h-11 rounded-md bg-vault-red px-5 text-sm font-black text-white shadow-[0_14px_30px_rgba(187,23,30,.22)] transition hover:bg-red-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
        disabled={!homeTeam || !opponentTeams.length}
        type="submit"
      >
        Create Game
      </button>
    </form>
  );
}
