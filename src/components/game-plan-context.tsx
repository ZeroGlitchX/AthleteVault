"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { notifyLineupOptionSelected } from "@/components/coach-lineup-hero-preview";
import {
  saveGamePlan,
  type GamePlanState
} from "@/lib/actions/game-plan";
import type { DashboardGamePlan } from "@/lib/dashboard";

const initialState: GamePlanState = {
  status: "idle",
  message: ""
};

export function GamePlanContext({
  canManage,
  gameId,
  gamePlan,
  teamId
}: {
  canManage: boolean;
  gameId: string | null;
  gamePlan: DashboardGamePlan;
  teamId: string;
}) {
  const [state, action] = useActionState(saveGamePlan, initialState);

  if (!gameId) {
    return null;
  }

  return (
    <details className="group mt-4 overflow-hidden rounded-panel border border-slate-200 bg-white shadow-sm transition open:border-vault-red/40 open:shadow-md">
      <summary className="cursor-pointer list-none p-4 transition hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
        <div className="flex items-center justify-between gap-3">
          <div className="flex min-w-0 items-center gap-3">
            <div className="grid h-6 w-6 shrink-0 place-items-center rounded-md bg-vault-night text-xs font-black text-white">
              1
            </div>
            <div className="font-black">Set Game Plan</div>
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
            Choose approach, emphasis, pace, and opponent notes before generating
            Bench Notes.
          </div>
          <div className="mt-3 flex flex-wrap gap-2">
            <span className="inline-flex min-h-9 items-center rounded-md bg-vault-night px-3 text-xs font-black uppercase text-white shadow-sm">
              {formatLabel(gamePlan.primaryEmphasis)}
            </span>
          </div>
        </div>
      </summary>

      <form action={action} className="grid gap-4 border-t border-slate-200 p-4">
        <input name="teamId" type="hidden" value={teamId} />
        <input name="gameId" type="hidden" value={gameId} />

        <div className="grid gap-4">
          <ChoiceGroup
            disabled={!canManage}
            label="Preferred approach"
            name="preferredLineupId"
            options={[
              { label: "Balanced Start", value: "balanced" },
              { label: "Equal-Play Reset", value: "equal-play" },
              { label: "Pressure & Pace", value: "pressure" }
            ]}
            value={gamePlan.preferredLineupId}
          />

          <ChoiceGroup
            disabled={!canManage}
            label="Primary emphasis"
            name="primaryEmphasis"
            options={[
              { label: "Balanced preparation", value: "balanced" },
              { label: "Ball security", value: "ball_security" },
              { label: "Rebounding", value: "rebounding" },
              { label: "Defend without fouling", value: "defend_without_fouling" },
              { label: "Equal-play planning", value: "equal_play" },
              { label: "Transition pace", value: "transition" }
            ]}
            value={gamePlan.primaryEmphasis}
          />

          <ChoiceGroup
            disabled={!canManage}
            label="Intended pace"
            name="pace"
            options={[
              { label: "Controlled", value: "controlled" },
              { label: "Balanced", value: "balanced" },
              { label: "Fast", value: "fast" }
            ]}
            value={gamePlan.pace}
          />
        </div>

        <label className="grid gap-1 text-xs font-black uppercase text-slate-500">
          Opponent note
          <textarea
            className="min-h-20 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium normal-case text-vault-ink placeholder:text-slate-400 disabled:bg-slate-100"
            defaultValue={gamePlan.opponentNotes ?? ""}
            disabled={!canManage}
            maxLength={500}
            name="opponentNotes"
            placeholder="Example: Aggressive sideline traps; weak-side rebounder crashes early."
          />
        </label>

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

        {canManage ? (
          <div className="flex justify-end">
            <SaveButton />
          </div>
        ) : (
          <p className="text-sm font-bold text-slate-500">
            Game plan context is read-only for this account.
          </p>
        )}
      </form>
    </details>
  );
}

function ChoiceGroup({
  disabled,
  label,
  name,
  options,
  value
}: {
  disabled: boolean;
  label: string;
  name: string;
  options: { label: string; value: string }[];
  value: string;
}) {
  return (
    <fieldset className="grid gap-2">
      <legend className="text-xs font-black uppercase text-slate-500">{label}</legend>
      <div className="grid gap-2 sm:grid-cols-3">
        {options.map((option) => (
          <label
            className={[
              "block",
              disabled ? "cursor-not-allowed" : "cursor-pointer"
            ].join(" ")}
            key={option.value}
          >
            <input
              className="peer sr-only"
              defaultChecked={option.value === value}
              disabled={disabled}
              name={name}
              onChange={() => {
                if (name === "preferredLineupId") {
                  notifyLineupOptionSelected(option.value);
                }
              }}
              type="radio"
              value={option.value}
            />
            <span className="flex min-h-11 items-center justify-center rounded-md border border-slate-200 bg-white px-3 text-center text-sm font-black normal-case text-vault-ink shadow-sm transition peer-checked:border-vault-night peer-checked:bg-vault-night peer-checked:text-white peer-focus-visible:outline peer-focus-visible:outline-2 peer-focus-visible:outline-offset-2 peer-focus-visible:outline-vault-red peer-disabled:bg-slate-100 peer-disabled:text-slate-500">
              {option.label}
            </span>
          </label>
        ))}
      </div>
    </fieldset>
  );
}

function SaveButton() {
  const { pending } = useFormStatus();

  return (
    <button
      className="min-h-10 rounded-md bg-vault-red px-4 text-sm font-black text-white transition hover:bg-red-700 disabled:cursor-wait disabled:opacity-60"
      disabled={pending}
      type="submit"
    >
      {pending ? "Saving..." : "Save Game Plan"}
    </button>
  );
}

function formatLabel(value: string) {
  return value
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}
