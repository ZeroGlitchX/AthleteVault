"use client";

import { useActionState, useEffect, useState } from "react";
import { APP_TIME_ZONE } from "@/lib/datetime";
import { useFormStatus } from "react-dom";
import { lineupSelectionEvent } from "@/components/coach-lineup-hero-preview";
import {
  saveSelectedLineup,
  type CoachingSelectionState
} from "@/lib/actions/coaching-selections";
import type {
  BenchNote,
  DashboardCoachingSelection,
  DashboardLineupOption,
  DashboardLineupPlayer
} from "@/lib/dashboard";

const initialState: CoachingSelectionState = {
  status: "idle",
  message: ""
};

export function LineupOptions({
  canManage,
  gameId,
  initialSelectedId,
  options,
  savedSelection,
  teamId
}: {
  canManage: boolean;
  gameId: string | null;
  initialSelectedId: string;
  options: DashboardLineupOption[];
  savedSelection: DashboardCoachingSelection;
  teamId: string;
}) {
  const [selectedId, setSelectedId] = useState(initialSelectedId);
  const [state, action] = useActionState(saveSelectedLineup, initialState);
  const selected = options.find((option) => option.id === selectedId) ?? options[0];

  useEffect(() => {
    function handleLineupSelection(event: Event) {
      if (!(event instanceof CustomEvent)) {
        return;
      }

      const optionId =
        typeof event.detail?.optionId === "string" ? event.detail.optionId : "";

      if (options.some((option) => option.id === optionId)) {
        setSelectedId(optionId);
      }
    }

    window.addEventListener(lineupSelectionEvent, handleLineupSelection);

    return () => {
      window.removeEventListener(lineupSelectionEvent, handleLineupSelection);
    };
  }, [options]);

  if (!selected) {
    return (
      <div className="mt-4 rounded-panel border border-slate-200 bg-slate-50 p-4 text-sm font-bold text-slate-500">
        Add recent game data to build lineup options.
      </div>
    );
  }

  return (
    <>
      <div className="mt-4 rounded-panel border border-slate-200 bg-slate-50 p-4">
        <div className="text-xs font-black uppercase text-vault-red">{selected.label}</div>
        <div className="mt-1 text-sm font-bold text-slate-600">{selected.focus}</div>
        <div className="mt-2 text-xs font-bold text-slate-500">
          Chosen in Set Game Plan Context.
        </div>
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-5">
        {selected.players.map((player) => (
          <LineupCard key={player.playerId} player={player} />
        ))}
      </div>

      <div className="mt-4 grid gap-3 md:grid-cols-2">
        {selected.reasons.map((reason) => (
          <ReasonCard key={reason.label} reason={reason} />
        ))}
      </div>

      {gameId ? (
        <form
          action={action}
          className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-panel border border-slate-200 bg-slate-50 p-4"
        >
          <input name="teamId" type="hidden" value={teamId} />
          <input name="gameId" type="hidden" value={gameId} />
          <input name="lineupId" type="hidden" value={selected.id} />
          {selected.players.map((player) => (
            <input
              key={player.playerId}
              name="playerId"
              type="hidden"
              value={player.playerId}
            />
          ))}
          <div>
            <div className="text-sm font-black">
              {isSavedLineup(selected, savedSelection)
                ? "This lineup is saved"
                : "Save the coach's selected five"}
            </div>
            <div className="mt-1 text-xs font-bold text-slate-500">
              {savedSelection.lineupSavedAt
                ? `Last saved ${formatDateTime(savedSelection.lineupSavedAt)}`
                : "No lineup decision has been saved for this game."}
            </div>
            {state.message ? (
              <div
                className={[
                  "mt-2 text-sm font-bold",
                  state.status === "success" ? "text-emerald-700" : "text-vault-red"
                ].join(" ")}
                role="status"
              >
                {state.message}
              </div>
            ) : null}
          </div>
          {canManage ? <SaveLineupButton saved={isSavedLineup(selected, savedSelection)} /> : null}
        </form>
      ) : null}
    </>
  );
}

function LineupCard({ player }: { player: DashboardLineupPlayer }) {
  return (
    <div className="min-h-28 rounded-panel border border-slate-200 border-t-4 border-t-vault-red bg-vault-field p-3">
      <div className="flex items-start gap-2">
        <span className="grid h-8 w-8 shrink-0 place-items-center rounded-full bg-vault-night text-xs font-black text-white">
          {player.jersey ?? "--"}
        </span>
        <div className="min-w-0">
          <strong className="block text-sm font-black leading-tight">{player.name}</strong>
          <span className="mt-1 block text-xs font-bold text-slate-500">
            {player.position ?? "Flex"} · {player.tag}
          </span>
        </div>
      </div>
    </div>
  );
}

function ReasonCard({ reason }: { reason: BenchNote }) {
  return (
    <div className="rounded-panel border border-slate-200 bg-white p-4">
      <b className="block text-sm font-black">{reason.label}</b>
      <p className="mt-2 text-sm leading-6 text-slate-600">{reason.body}</p>
    </div>
  );
}

function SaveLineupButton({ saved }: { saved: boolean }) {
  const { pending } = useFormStatus();

  return (
    <button
      className="min-h-10 rounded-md bg-vault-red px-4 text-sm font-black text-white transition hover:bg-red-700 disabled:cursor-wait disabled:opacity-60"
      disabled={pending}
      type="submit"
    >
      {pending ? "Saving..." : saved ? "Save Again" : "Save This Lineup"}
    </button>
  );
}

function isSavedLineup(
  option: DashboardLineupOption,
  selection: DashboardCoachingSelection
) {
  if (selection.selectedLineupId !== option.id) {
    return false;
  }

  const savedIds = [...selection.selectedPlayerIds].sort();
  const optionIds = option.players.map((player) => player.playerId).sort();

  return (
    savedIds.length === optionIds.length &&
    savedIds.every((playerId, index) => playerId === optionIds[index])
  );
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
