"use client";

import { useActionState } from "react";
import {
  createPlatformLeague,
  type PlatformLeagueCreateState
} from "@/lib/actions/platform-admin";
import type { PlatformPlan, PlatformUser } from "@/lib/platform-admin";

const initialState: PlatformLeagueCreateState = {
  status: "idle",
  message: ""
};

export function PlatformLeagueCreateForm({
  currentUserId,
  plans,
  users
}: {
  currentUserId: string;
  plans: PlatformPlan[];
  users: PlatformUser[];
}) {
  const [state, action, pending] = useActionState(
    createPlatformLeague,
    initialState
  );

  return (
    <form action={action} className="mt-5 grid gap-4">
      <div className="grid gap-4 md:grid-cols-2">
        <Field label="League name">
          <input
            className={inputClass}
            maxLength={100}
            name="leagueName"
            placeholder="North Metro Youth Basketball"
            required
          />
        </Field>
        <Field label="Operator organization">
          <input
            className={inputClass}
            maxLength={120}
            name="operatorName"
            placeholder="Defaults to league name + Operator"
          />
        </Field>
        <Field label="Initial season">
          <input
            className={inputClass}
            maxLength={100}
            name="seasonName"
            placeholder="Winter 2027"
            required
          />
        </Field>
        <Field label="Initial league administrator">
          <select
            className={inputClass}
            defaultValue={currentUserId}
            name="adminUserId"
            required
          >
            {users.map((user) => (
              <option key={user.id} value={user.id}>
                {user.name} · {user.email}
              </option>
            ))}
          </select>
        </Field>
        <Field label="Season starts (optional)">
          <input className={inputClass} name="startsOn" type="date" />
        </Field>
        <Field label="Season ends (optional)">
          <input className={inputClass} name="endsOn" type="date" />
        </Field>
        <Field label="Plan">
          <select className={inputClass} defaultValue="beta" name="planId" required>
            {plans.map((plan) => (
              <option key={plan.id} value={plan.id}>
                {plan.name}
              </option>
            ))}
          </select>
        </Field>
      </div>

      {state.status === "error" ? (
        <div className="rounded-md border border-red-100 bg-red-50 p-3 text-sm font-black text-vault-red">
          {state.message}
        </div>
      ) : null}

      <div className="flex flex-wrap items-center justify-between gap-3">
        <p className="max-w-2xl text-xs font-bold leading-5 text-slate-500">
          Creates the operator organization, league, planning season, plan assignment,
          and first league-admin membership as one audited transaction.
        </p>
        <button
          className="min-h-11 rounded-md bg-vault-red px-5 text-sm font-black text-white shadow-[0_12px_28px_rgba(187,23,30,.2)] hover:bg-red-700 disabled:cursor-wait disabled:opacity-60"
          disabled={pending}
          type="submit"
        >
          {pending ? "Creating League…" : "Create League"}
        </button>
      </div>
    </form>
  );
}

function Field({
  children,
  label
}: {
  children: React.ReactNode;
  label: string;
}) {
  return (
    <label className="grid gap-1.5 text-sm font-black text-slate-700">
      {label}
      {children}
    </label>
  );
}

const inputClass =
  "min-h-11 min-w-0 rounded-md border border-slate-300 bg-white px-3 text-sm font-bold outline-none transition focus:border-vault-red";
