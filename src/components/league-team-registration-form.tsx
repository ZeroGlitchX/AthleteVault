"use client";

import { useActionState, useMemo, useState } from "react";
import { useFormStatus } from "react-dom";
import {
  updateLeagueTeamRegistration,
  type LeagueTeamRegistrationState
} from "@/lib/actions/leagues";
import type { LeagueOpsDivision, LeagueOpsSeason, LeagueOpsTeam } from "@/lib/dashboard";

const initialState: LeagueTeamRegistrationState = {
  status: "idle",
  message: ""
};

export function LeagueTeamRegistrationForm({
  leagueId,
  divisions,
  seasons,
  team
}: {
  leagueId: string;
  divisions: LeagueOpsDivision[];
  seasons: LeagueOpsSeason[];
  team: LeagueOpsTeam;
}) {
  const [state, formAction] = useActionState(updateLeagueTeamRegistration, initialState);
  const [seasonId, setSeasonId] = useState(team.seasonId ?? "");
  const availableSeasons = seasons.filter(
    (season) =>
      season.status === "open" || season.id === team.seasonId
  );
  const availableDivisions = useMemo(
    () =>
      divisions.filter(
        (division) =>
          division.seasonId === seasonId &&
          (division.status === "active" || division.id === team.divisionId)
      ),
    [divisions, seasonId, team.divisionId]
  );

  return (
    <form action={formAction} className="grid gap-3 border-t border-slate-200 p-3">
      <input name="leagueId" type="hidden" value={leagueId} />
      <input name="teamId" type="hidden" value={team.id} />
      <label className="grid gap-1 text-xs font-black uppercase text-slate-500">
        Team name
        <input
          className="h-10 min-w-0 rounded-md border border-slate-200 bg-white px-3 text-sm font-bold normal-case text-vault-ink"
          defaultValue={team.name}
          maxLength={90}
          name="teamName"
          required
        />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <label className="grid min-w-0 gap-1 text-xs font-black uppercase text-slate-500">
          Season
          <select
            className="h-10 min-w-0 rounded-md border border-slate-200 bg-white px-3 text-sm font-bold normal-case text-vault-ink"
            name="seasonId"
            onChange={(event) => setSeasonId(event.target.value)}
            required
            value={seasonId}
          >
            {availableSeasons.map((season) => (
              <option key={season.id} value={season.id}>
                {season.name}
              </option>
            ))}
          </select>
        </label>
        <label className="grid min-w-0 gap-1 text-xs font-black uppercase text-slate-500">
          Division
          <select
            className="h-10 min-w-0 rounded-md border border-slate-200 bg-white px-3 text-sm font-bold normal-case text-vault-ink"
            defaultValue={
              availableDivisions.some((division) => division.id === team.divisionId)
                ? team.divisionId ?? ""
                : availableDivisions[0]?.id ?? ""
            }
            key={seasonId}
            name="divisionId"
            required
          >
            {availableDivisions.map((division) => (
              <option key={division.id} value={division.id}>
                {division.name}
              </option>
            ))}
          </select>
        </label>
      </div>
      <label className="grid gap-1 text-xs font-black uppercase text-slate-500">
        Status
        <select
          className="h-10 rounded-md border border-slate-200 bg-white px-3 text-sm font-bold normal-case text-vault-ink"
          defaultValue={team.status}
          name="status"
        >
          <option value="active">Active</option>
          <option value="archived">Archived</option>
        </select>
      </label>
      <label className="grid gap-1 text-xs font-black uppercase text-slate-500">
        Notes
        <textarea
          className="min-h-20 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium normal-case text-vault-ink"
          defaultValue={team.notes ?? ""}
          maxLength={500}
          name="notes"
        />
      </label>
      <p className="text-xs font-bold leading-5 text-slate-500">
        Archiving preserves roster and game history but removes the team from new event
        forms. Future games and practices must be cleared first.
      </p>
      {state.message ? (
        <p
          className={[
            "rounded-md border p-3 text-sm font-bold",
            state.status === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-red-200 bg-red-50 text-vault-red"
          ].join(" ")}
          role="status"
        >
          {state.message}
        </p>
      ) : null}
      <SaveRegistrationButton />
    </form>
  );
}

function SaveRegistrationButton() {
  const { pending } = useFormStatus();

  return (
    <button
      className="min-h-10 rounded-md bg-vault-night px-4 text-sm font-black text-white transition hover:bg-black disabled:cursor-wait disabled:opacity-60"
      disabled={pending}
      type="submit"
    >
      {pending ? "Saving..." : "Save Registration"}
    </button>
  );
}
