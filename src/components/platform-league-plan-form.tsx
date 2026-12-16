"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import { changeLeaguePlan, type PlanChangeState } from "@/lib/actions/platform-admin";
import type { PlatformLeague, PlatformPlan } from "@/lib/platform-admin";

const initialState: PlanChangeState = { status: "idle", message: "" };

// Platform-admin control to move an operator org between plans (e.g. off
// Design Partner Beta when a comped league graduates to paying).
export function PlatformLeaguePlanForm({
  league,
  plans
}: {
  league: PlatformLeague;
  plans: PlatformPlan[];
}) {
  const [state, action] = useActionState(changeLeaguePlan, initialState);

  return (
    <form action={action} className="mt-3 grid gap-2">
      <input name="leagueId" type="hidden" value={league.id} />
      <div className="flex flex-wrap items-center gap-2">
        <label className="sr-only" htmlFor={`plan-${league.id}`}>
          Plan for {league.name}
        </label>
        <select
          className="h-9 min-w-40 flex-1 rounded-md border border-slate-200 bg-white px-2 text-xs font-black text-vault-ink focus:border-vault-red focus:outline-none"
          defaultValue={league.planId ?? ""}
          id={`plan-${league.id}`}
          name="planId"
          required
        >
          <option disabled value="">
            Choose a plan
          </option>
          {plans.map((plan) => (
            <option key={plan.id} value={plan.id}>
              {plan.name}
            </option>
          ))}
        </select>
        <SubmitButton />
      </div>
      {state.status !== "idle" ? (
        <p
          className={`text-xs font-bold ${
            state.status === "success" ? "text-emerald-700" : "text-vault-red"
          }`}
          role="status"
        >
          {state.message}
        </p>
      ) : null}
      {league.subscriptionStatus ? (
        <p className="text-[11px] font-bold uppercase text-slate-400">
          Subscription status: {league.subscriptionStatus}
        </p>
      ) : null}
    </form>
  );
}

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button
      className="inline-flex min-h-9 items-center justify-center rounded-md border border-slate-200 bg-white px-3 text-xs font-black uppercase text-vault-ink transition hover:border-vault-red hover:text-vault-red disabled:cursor-wait disabled:opacity-60"
      disabled={pending}
      type="submit"
    >
      {pending ? "Saving..." : "Change Plan"}
    </button>
  );
}
