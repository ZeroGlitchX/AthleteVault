"use client";

import { useActionState, useState } from "react";
import { APP_TIME_ZONE } from "@/lib/datetime";
import { useFormStatus } from "react-dom";
import {
  updateOfficialGameSchedule,
  type OfficialGameScheduleState
} from "@/lib/actions/games";
import type { LeagueOpsEvent, LeagueOpsTeam } from "@/lib/dashboard";

const initialState: OfficialGameScheduleState = {
  status: "idle",
  message: ""
};

export function LeagueOfficialGameEditor({
  event,
  leagueId,
  teams
}: {
  event: LeagueOpsEvent;
  leagueId: string;
  teams: LeagueOpsTeam[];
}) {
  const [state, action] = useActionState(
    updateOfficialGameSchedule,
    initialState
  );
  const [competitionStage, setCompetitionStage] = useState(
    event.competitionStage ?? "regular_season"
  );
  const homeTeam = teams.find((team) => team.id === event.teamId) ?? null;
  const opponents = teams.filter(
    (team) =>
      team.id !== event.teamId &&
      team.seasonId === homeTeam?.seasonId &&
      team.status !== "archived" &&
      team.divisionStatus === "active" &&
      (team.seasonStatus ?? "") === "open"
  );

  return (
    <details className="rounded-md border border-slate-200 bg-slate-50">
      <summary className="cursor-pointer list-none px-4 py-3 text-sm font-black text-vault-red">
        Edit / Reschedule
      </summary>
      <form action={action} className="grid gap-4 border-t border-slate-200 p-4">
        <input name="leagueId" type="hidden" value={leagueId} />
        <input name="gameId" type="hidden" value={event.id} />

        <div className="grid gap-4 md:grid-cols-2">
          <label className="grid gap-1 text-xs font-black uppercase text-slate-500">
            Away team
            <select
              className="h-11 rounded-md border border-slate-200 bg-white px-3 text-sm font-bold normal-case text-vault-ink"
              defaultValue={event.opponentTeamId ?? ""}
              name="opponentTeamId"
              required
            >
              <option value="">Choose opponent</option>
              {opponents.map((team) => (
                <option key={team.id} value={team.id}>
                  {team.name} · {team.divisionName}
                </option>
              ))}
            </select>
          </label>
          <label className="grid gap-1 text-xs font-black uppercase text-slate-500">
            Date and time
            <input
              className="h-11 rounded-md border border-slate-200 bg-white px-3 text-sm font-bold normal-case text-vault-ink"
              defaultValue={toLocalDateTime(event.startsAt)}
              name="startsAt"
              required
              type="datetime-local"
            />
          </label>
        </div>

        <div className="grid gap-4 md:grid-cols-2">
          <label className="grid gap-1 text-xs font-black uppercase text-slate-500">
            Season stage
            <select
              className="h-11 rounded-md border border-slate-200 bg-white px-3 text-sm font-bold normal-case text-vault-ink"
              name="competitionStage"
              onChange={(event) =>
                setCompetitionStage(
                  event.target.value as
                    | "preseason"
                    | "regular_season"
                    | "postseason"
                )
              }
              value={competitionStage}
            >
              <option value="preseason">Preseason</option>
              <option value="regular_season">Regular Season</option>
              <option value="postseason">Postseason</option>
            </select>
          </label>
          <label className="grid gap-1 text-xs font-black uppercase text-slate-500">
            Location
            <input
              className="h-11 rounded-md border border-slate-200 bg-white px-3 text-sm font-bold normal-case text-vault-ink"
              defaultValue={event.location ?? ""}
              name="location"
              placeholder="Court or facility"
            />
          </label>
        </div>

        {competitionStage === "postseason" ? (
          <>
            <div className="grid gap-4 md:grid-cols-3">
              <label className="grid gap-1 text-xs font-black uppercase text-slate-500">
                Round
                <select
                  className="h-11 rounded-md border border-slate-200 bg-white px-3 text-sm font-bold normal-case text-vault-ink"
                  defaultValue={event.postseasonLabel ?? ""}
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
              <SeedInput
                defaultValue={event.homeSeed}
                label="Home seed"
                name="homeSeed"
              />
              <SeedInput
                defaultValue={event.awaySeed}
                label="Away seed"
                name="awaySeed"
              />
            </div>
          </>
        ) : (
          <>
            <input name="postseasonLabel" type="hidden" value="" />
            <input name="homeSeed" type="hidden" value="" />
            <input name="awaySeed" type="hidden" value="" />
          </>
        )}

        <label className="grid gap-1 text-xs font-black uppercase text-slate-500">
          Notes
          <textarea
            className="min-h-20 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium normal-case text-vault-ink"
            defaultValue={event.notes ?? ""}
            maxLength={1000}
            name="notes"
            placeholder="Court instructions, uniform notes, or schedule context"
          />
        </label>

        <p className="text-xs font-bold leading-5 text-slate-500">
          This edit records the previous and new schedule values. Editing closes
          once official score or stat activity begins.
        </p>
        {state.message ? (
          <div
            className={[
              "rounded-md border p-3 text-sm font-bold",
              state.status === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-red-200 bg-red-50 text-vault-red"
            ].join(" ")}
            role="status"
          >
            {state.message}
          </div>
        ) : null}
        <SaveButton />
      </form>
    </details>
  );
}

function SeedInput({
  defaultValue,
  label,
  name
}: {
  defaultValue: number | null;
  label: string;
  name: string;
}) {
  return (
    <label className="grid gap-1 text-xs font-black uppercase text-slate-500">
      {label}
      <input
        className="h-11 rounded-md border border-slate-200 bg-white px-3 text-sm font-bold normal-case text-vault-ink"
        defaultValue={defaultValue ?? ""}
        max="99"
        min="1"
        name={name}
        type="number"
      />
    </label>
  );
}

function SaveButton() {
  const { pending } = useFormStatus();

  return (
    <button
      className="min-h-11 rounded-md bg-vault-red px-5 text-sm font-black text-white shadow-[0_12px_24px_rgba(187,23,30,.20)] transition hover:bg-red-700 disabled:cursor-wait disabled:opacity-60"
      disabled={pending}
      type="submit"
    >
      {pending ? "Saving Schedule..." : "Save Schedule Changes"}
    </button>
  );
}

function toLocalDateTime(value: string) {
  const date = new Date(value);
  const parts = new Intl.DateTimeFormat("en-CA", {
    year: "numeric",
    month: "2-digit",
    day: "2-digit",
    hour: "2-digit",
    minute: "2-digit",
    hour12: false,
    timeZone: APP_TIME_ZONE
  }).formatToParts(date);
  const values = Object.fromEntries(parts.map((part) => [part.type, part.value]));

  return `${values.year}-${values.month}-${values.day}T${values.hour}:${values.minute}`;
}
