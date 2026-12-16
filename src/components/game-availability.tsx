"use client";

import { useActionState, useMemo, useState } from "react";
import { useFormStatus } from "react-dom";
import {
  saveGameAvailability,
  type GameAvailabilityState
} from "@/lib/actions/game-availability";
import { ParentRsvpBadge } from "@/components/parent-rsvp-badge";
import { RsvpCountPills } from "@/components/rsvp-count-pills";
import type { DashboardAvailabilityPlayer } from "@/lib/dashboard";

type AvailabilityStatus = DashboardAvailabilityPlayer["status"];

const initialState: GameAvailabilityState = {
  status: "idle",
  message: ""
};

export function GameAvailability({
  canManage,
  gameId,
  players,
  teamId
}: {
  canManage: boolean;
  gameId: string | null;
  players: DashboardAvailabilityPlayer[];
  teamId: string;
}) {
  const [state, action] = useActionState(saveGameAvailability, initialState);
  const [statuses, setStatuses] = useState<Record<string, AvailabilityStatus>>(
    Object.fromEntries(players.map((player) => [player.playerId, player.status]))
  );
  const summary = useMemo(
    () => ({
      available: Object.values(statuses).filter((status) => status === "available")
        .length,
      limited: Object.values(statuses).filter((status) => status === "limited").length,
      uncertain: Object.values(statuses).filter((status) => status === "uncertain")
        .length,
      out: Object.values(statuses).filter((status) => status === "out").length
    }),
    [statuses]
  );
  const parentTally = useMemo(
    () => ({
      going: players.filter((player) => player.rsvpStatus === "going").length,
      maybe: players.filter((player) => player.rsvpStatus === "maybe").length,
      notGoing: players.filter((player) => player.rsvpStatus === "not_going").length,
      noReply: players.filter((player) => !player.rsvpStatus).length
    }),
    [players]
  );

  if (!gameId || !players.length) {
    return null;
  }

  function markAllAvailable() {
    setStatuses(
      Object.fromEntries(players.map((player) => [player.playerId, "available"]))
    );
  }

  return (
    <details className="group mt-4 overflow-hidden rounded-panel border border-slate-200 bg-white shadow-sm transition open:border-vault-red/40 open:shadow-md">
      <summary className="cursor-pointer list-none p-4 transition hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-vault-night text-xs font-black text-white">
              2
            </div>
            <div className="font-black">Confirm Game Availability</div>
          </div>
          <span
            aria-hidden="true"
            className="shrink-0 text-xl font-black leading-none text-vault-red transition group-open:rotate-90"
          >
            ›
          </span>
        </div>
        <div className="mt-2">
          <div className="text-sm font-bold text-slate-500">
            Mark players available, limited, uncertain, or out before reviewing
            lineup options.
          </div>
          <div className="mt-3 text-[10px] font-black uppercase tracking-wide text-slate-400">
            Coach availability
          </div>
          <div className="mt-1.5 grid grid-cols-2 gap-2 text-xs font-black uppercase sm:inline-grid sm:grid-flow-col sm:auto-cols-max">
            <StatusCount label="Ready" value={summary.available} />
            <StatusCount label="Limited" value={summary.limited} tone="amber" />
            <StatusCount label="Uncertain" value={summary.uncertain} tone="sky" />
            <StatusCount label="Out" value={summary.out} tone="red" />
          </div>
          <div className="mt-3 text-[10px] font-black uppercase tracking-wide text-slate-400">
            Player RSVPs <span className="font-bold normal-case text-slate-400">· from families</span>
          </div>
          <RsvpCountPills
            className="mt-1.5 flex flex-wrap gap-2"
            going={parentTally.going}
            maybe={parentTally.maybe}
            notGoing={parentTally.notGoing}
            noReply={parentTally.noReply}
          />
        </div>
      </summary>

      <form action={action} className="border-t border-slate-200 p-4">
        <input name="teamId" type="hidden" value={teamId} />
        <input name="gameId" type="hidden" value={gameId} />
        <div className="grid gap-3 lg:grid-cols-2">
          {players.map((player) => (
            <div
              className="grid min-w-0 gap-3 rounded-md border border-slate-200 bg-slate-50 p-3 sm:grid-cols-[minmax(0,1fr)_140px]"
              key={player.playerId}
            >
              <input name="playerId" type="hidden" value={player.playerId} />
              <div className="min-w-0">
                <div className="font-black">
                  <span className="mr-2 text-slate-400">#{player.jersey ?? "--"}</span>
                  {player.name}
                  <span className="ml-2 text-xs font-bold text-slate-500">
                    {player.position ?? "Flex"}
                  </span>
                </div>
                <div className="mt-1.5">
                  <ParentRsvpBadge status={player.rsvpStatus} />
                </div>
                <input
                  className="mt-2 h-9 w-full min-w-0 rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-vault-ink placeholder:text-slate-400 disabled:bg-slate-100"
                  defaultValue={player.notes ?? ""}
                  disabled={!canManage}
                  maxLength={120}
                  name={`notes_${player.playerId}`}
                  placeholder="Optional limit or timing note"
                />
              </div>
              <label className="grid content-start gap-1 text-xs font-black uppercase text-slate-500">
                Status
                <select
                  className="h-10 rounded-md border border-slate-200 bg-white px-3 text-sm font-bold normal-case text-vault-ink disabled:bg-slate-100"
                  disabled={!canManage}
                  name={`status_${player.playerId}`}
                  onChange={(event) =>
                    setStatuses((current) => ({
                      ...current,
                      [player.playerId]: event.target.value as AvailabilityStatus
                    }))
                  }
                  value={statuses[player.playerId]}
                >
                  <option value="available">Available</option>
                  <option value="limited">Limited</option>
                  <option value="uncertain">Uncertain</option>
                  <option value="out">Out</option>
                </select>
              </label>
            </div>
          ))}
        </div>

        {state.message ? (
          <p
            className={[
              "mt-3 rounded-md border p-3 text-sm font-bold",
              state.status === "success"
                ? "border-emerald-200 bg-emerald-50 text-emerald-700"
                : "border-red-200 bg-red-50 text-vault-red"
            ].join(" ")}
            role="status"
          >
            {state.message}
          </p>
        ) : null}

        {canManage ? (
          <div className="mt-4 grid grid-cols-2 gap-2 sm:ml-auto sm:w-auto">
            <button
              className="min-h-10 whitespace-nowrap rounded-md border border-slate-200 bg-white px-2 text-sm font-black text-slate-600 transition hover:border-vault-red hover:text-vault-red"
              onClick={markAllAvailable}
              type="button"
            >
              Mark All Available
            </button>
            <SaveButton />
          </div>
        ) : (
          <p className="mt-4 text-sm font-bold text-slate-500">
            Availability is read-only for this account.
          </p>
        )}
      </form>
    </details>
  );
}

function StatusCount({
  label,
  tone = "slate",
  value
}: {
  label: string;
  tone?: "slate" | "amber" | "sky" | "red";
  value: number;
}) {
  const styles = {
    slate: "border-slate-200 bg-slate-100 text-slate-600",
    amber: "border-amber-200 bg-amber-50 text-amber-700",
    sky: "border-sky-200 bg-sky-50 text-sky-700",
    red: "border-red-200 bg-red-50 text-vault-red"
  };

  return (
    <span className={`flex min-h-9 min-w-24 items-center justify-center rounded-md border px-2 py-1 text-center shadow-sm ${styles[tone]}`}>
      {label} {value}
    </span>
  );
}

function SaveButton() {
  const { pending } = useFormStatus();

  return (
    <button
      className="min-h-10 whitespace-nowrap rounded-md bg-vault-red px-2 text-sm font-black text-white transition hover:bg-red-700 disabled:cursor-wait disabled:opacity-60"
      disabled={pending}
      type="submit"
    >
      {pending ? "Saving..." : "Save Availability"}
    </button>
  );
}
