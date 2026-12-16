"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import {
  updateLeagueRules,
  type LeagueRulesState
} from "@/lib/actions/league-rules";
import type { LeagueOpsRules } from "@/lib/dashboard";

const initialState: LeagueRulesState = {
  status: "idle",
  message: ""
};

export function LeagueRuleManagement({
  leagueId,
  rules
}: {
  leagueId: string;
  rules: LeagueOpsRules;
}) {
  const [state, action] = useActionState(updateLeagueRules, initialState);

  return (
    <article className="min-w-0 rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl font-black">League Rules</h2>
          <p className="mt-1 text-sm font-bold text-slate-500">
            Control game format, foul limits, and equal-play expectations
          </p>
        </div>
        <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-black uppercase text-slate-600">
          Audited
        </span>
      </div>

      <form action={action} className="mt-5 grid gap-4">
        <input name="leagueId" type="hidden" value={leagueId} />
        <div className="grid gap-4 md:grid-cols-4">
          <label className="grid min-w-0 gap-1 text-sm font-black text-slate-600">
            Format
            <select
              className="h-11 min-w-0 rounded-md border border-slate-200 bg-white px-3 font-bold text-vault-ink"
              defaultValue={rules.periodType}
              name="periodType"
            >
              <option value="quarters">Quarters</option>
              <option value="halves">Halves</option>
            </select>
          </label>
          <NumberInput
            defaultValue={rules.periodCount}
            label="Periods"
            max={8}
            min={1}
            name="periodCount"
          />
          <NumberInput
            defaultValue={rules.periodLengthMin ?? 8}
            label="Minutes"
            max={60}
            min={1}
            name="periodLengthMin"
          />
          <NumberInput
            defaultValue={rules.maxFouls}
            label="Max fouls"
            max={10}
            min={1}
            name="maxFouls"
          />
        </div>

        <div className="grid gap-4 md:grid-cols-3">
          <label className="grid min-w-0 gap-1 text-sm font-black text-slate-600">
            Equal play
            <select
              className="h-11 min-w-0 rounded-md border border-slate-200 bg-white px-3 font-bold text-vault-ink"
              defaultValue={rules.equalPlayMode}
              name="equalPlayMode"
            >
              <option value="none">No equal-play rule</option>
              <option value="minutes">Minimum minutes</option>
              <option value="halves">Equal halves</option>
            </select>
          </label>
          <NumberInput
            defaultValue={rules.equalPlayMinutes ?? ""}
            label="Equal-play minutes"
            max={60}
            min={1}
            name="equalPlayMinutes"
            required={false}
          />
          <NumberInput
            defaultValue={rules.shotClock ?? ""}
            label="Shot clock"
            max={60}
            min={1}
            name="shotClock"
            required={false}
          />
        </div>

        <label className="grid gap-1 text-sm font-black text-slate-600">
          Standings tie-break policy
          <textarea
            className="min-h-20 rounded-md border border-slate-200 bg-white px-3 py-2 font-bold text-vault-ink"
            defaultValue={rules.tieBreakPolicy}
            maxLength={300}
            name="tieBreakPolicy"
            required
          />
        </label>

        <label className="grid gap-1 text-sm font-black text-slate-600">
          Rule notes
          <textarea
            className="min-h-20 rounded-md border border-slate-200 bg-white px-3 py-2 font-bold text-vault-ink"
            defaultValue={rules.notes}
            maxLength={500}
            name="notes"
            placeholder="Equal-play details, substitution notes, or local exceptions"
          />
        </label>

        <ActionMessage state={state} />
        <SubmitButton />
      </form>
    </article>
  );
}

function NumberInput({
  defaultValue,
  label,
  max,
  min,
  name,
  required = true
}: {
  defaultValue: number | string;
  label: string;
  max: number;
  min: number;
  name: string;
  required?: boolean;
}) {
  return (
    <label className="grid min-w-0 gap-1 text-sm font-black text-slate-600">
      {label}
      <input
        className="h-11 min-w-0 rounded-md border border-slate-200 bg-white px-3 font-bold text-vault-ink"
        defaultValue={defaultValue}
        max={max}
        min={min}
        name={name}
        required={required}
        type="number"
      />
    </label>
  );
}

function ActionMessage({ state }: { state: LeagueRulesState }) {
  if (!state.message) {
    return null;
  }

  return (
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
  );
}

function SubmitButton() {
  const { pending } = useFormStatus();

  return (
    <button
      className="min-h-11 rounded-md bg-vault-night px-5 text-sm font-black text-white transition hover:bg-black disabled:cursor-wait disabled:opacity-60"
      disabled={pending}
      type="submit"
    >
      {pending ? "Saving..." : "Save League Rules"}
    </button>
  );
}
