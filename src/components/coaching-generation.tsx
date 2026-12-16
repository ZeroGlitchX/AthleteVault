"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import {
  generateCoachingRecommendations,
  type CoachingGenerationState
} from "@/lib/actions/coaching-generation";

const initialState: CoachingGenerationState = {
  status: "idle",
  message: ""
};

export function CoachingGeneration({
  canManage,
  gameId,
  teamId
}: {
  canManage: boolean;
  gameId: string | null;
  teamId: string;
}) {
  const [state, action] = useActionState(
    generateCoachingRecommendations,
    initialState
  );

  if (!canManage || !gameId) {
    return null;
  }

  return (
    <form action={action} className="mt-4 grid gap-3">
      <input name="teamId" type="hidden" value={teamId} />
      <input name="gameId" type="hidden" value={gameId} />
      <label className="grid gap-2 text-xs font-black uppercase tracking-wide text-vault-gold">
        Ask the Bench
        <textarea
          className="min-h-24 resize-y rounded-md border border-white/20 bg-white px-3 py-2 text-sm font-medium normal-case leading-6 tracking-normal text-vault-ink outline-none placeholder:text-slate-400 focus:border-vault-gold focus:ring-2 focus:ring-vault-gold/20"
          maxLength={300}
          name="coachQuery"
          placeholder="Optional: How should we prepare for their full-court press?"
        />
      </label>
      <p className="text-xs font-bold leading-5 text-slate-400">
        Leave blank for a complete pre-game analysis. Saved practice-plan edits are
        included; save new edits before generating.
      </p>
      <GenerateButton />
      {state.message ? (
        <div
          className={[
            "mt-3 rounded-md border p-3 text-sm font-bold",
            state.status === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-red-200 bg-red-50 text-vault-red"
          ].join(" ")}
          role="status"
        >
          {state.message}
        </div>
      ) : null}
    </form>
  );
}

function GenerateButton() {
  const { pending } = useFormStatus();

  return (
    <div className="grid gap-2">
      <button
        className="min-h-10 w-full rounded-md bg-vault-red px-4 text-sm font-black text-white transition hover:bg-red-700 disabled:cursor-wait disabled:opacity-60"
        disabled={pending}
        type="submit"
      >
        {pending ? "Generating Bench Notes..." : "Generate Bench Notes"}
      </button>
      {pending ? (
        <p className="text-center text-xs font-bold leading-5 text-slate-400">
          A new response format can take up to three minutes on its first run.
        </p>
      ) : null}
    </div>
  );
}
