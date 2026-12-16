"use client";

import { useMemo, useState } from "react";
import { registerLeagueTeam } from "@/lib/actions/leagues";
import type { LeagueOpsDivision, LeagueOpsSeason } from "@/lib/dashboard";

export function LeagueTeamCreateForm({
  divisions,
  leagueId,
  seasons
}: {
  divisions: LeagueOpsDivision[];
  leagueId: string;
  seasons: LeagueOpsSeason[];
}) {
  const availableSeasons = seasons.filter((season) =>
    season.status === "open"
  );
  const [seasonId, setSeasonId] = useState(availableSeasons[0]?.id ?? "");
  const availableDivisions = useMemo(
    () =>
      divisions.filter(
        (division) => division.seasonId === seasonId && division.status === "active"
      ),
    [divisions, seasonId]
  );

  return (
    <form action={registerLeagueTeam} className="mt-4 grid gap-3">
      <input name="leagueId" type="hidden" value={leagueId} />
      <label className="grid gap-1 text-sm font-black text-slate-600">
        Team name
        <input
          className="h-11 rounded-md border border-slate-200 bg-white px-3 font-bold text-vault-ink"
          maxLength={90}
          name="teamName"
          placeholder="North Metro Sparks"
          required
        />
      </label>
      <label className="grid gap-1 text-sm font-black text-slate-600">
        Season
        <select
          className="h-11 rounded-md border border-slate-200 bg-white px-3 font-bold text-vault-ink"
          disabled={!availableSeasons.length}
          name="seasonId"
          onChange={(event) => setSeasonId(event.target.value)}
          required
          value={seasonId}
        >
          {availableSeasons.length ? null : <option value="">Create a season first</option>}
          {availableSeasons.map((season) => (
            <option key={season.id} value={season.id}>
              {season.name}
            </option>
          ))}
        </select>
      </label>
      <label className="grid gap-1 text-sm font-black text-slate-600">
        Division
        <select
          className="h-11 rounded-md border border-slate-200 bg-white px-3 font-bold text-vault-ink"
          disabled={!availableDivisions.length}
          name="divisionId"
          required
        >
          {availableDivisions.length ? (
            availableDivisions.map((division) => (
              <option key={division.id} value={division.id}>
                {division.name}
              </option>
            ))
          ) : (
            <option value="">Create an active division first</option>
          )}
        </select>
      </label>
      {/* New teams are simply active — preseason/in-season context lives on the
          season and each game's stage, not the team. */}
      <input name="status" type="hidden" value="active" />
      <label className="grid gap-1 text-sm font-black text-slate-600">
        Notes
        <textarea
          className="min-h-20 rounded-md border border-slate-200 bg-white px-3 py-2 font-bold text-vault-ink"
          maxLength={500}
          name="notes"
          placeholder="Coach contact, gym preference, or registration note"
        />
      </label>
      <button
        className="min-h-11 rounded-md bg-vault-red px-4 text-sm font-black text-white shadow-[0_14px_30px_rgba(187,23,30,.22)] transition hover:bg-red-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:shadow-none"
        disabled={!availableSeasons.length || !availableDivisions.length}
        type="submit"
      >
        Register Team
      </button>
    </form>
  );
}
