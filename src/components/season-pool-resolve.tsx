"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import {
  resolveSeasonRegistrations,
  type LeagueStructureState
} from "@/lib/actions/league-structure";

const initialState: LeagueStructureState = { status: "idle", message: "" };

// Inline wind-down control for the Registrations pool: a closed season's
// leftover open registrations can be resolved right where the operator sees
// them, instead of hunting for the Structure page's archive-readiness panel.
// Season-scoped: resolves every open registration in the season, not just the
// division group it's rendered under.
export function SeasonPoolResolve({
  leagueId,
  seasonId,
  seasonName
}: {
  leagueId: string;
  seasonId: string;
  seasonName: string;
}) {
  const [state, action] = useActionState(resolveSeasonRegistrations, initialState);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-200 bg-amber-50/60 px-4 py-3 sm:px-5">
      <p className="text-xs font-bold leading-5 text-slate-600">
        {`${seasonName} is closed — remaining open registrations can’t be placed unless the season is reopened.`}
      </p>
      <form action={action}>
        <input name="leagueId" type="hidden" value={leagueId} />
        <input name="seasonId" type="hidden" value={seasonId} />
        <ResolveButton />
      </form>
      {state.message ? (
        <p
          className={[
            "w-full text-xs font-bold",
            state.status === "success" ? "text-emerald-700" : "text-vault-red"
          ].join(" ")}
          role="status"
        >
          {state.message}
        </p>
      ) : null}
    </div>
  );
}

function ResolveButton() {
  const { pending } = useFormStatus();

  return (
    <button
      className="min-h-9 shrink-0 rounded-md bg-vault-night px-3 text-xs font-black text-white transition hover:bg-black disabled:cursor-wait disabled:opacity-60"
      disabled={pending}
      type="submit"
    >
      {pending ? "Resolving..." : "Mark Not Placed"}
    </button>
  );
}
