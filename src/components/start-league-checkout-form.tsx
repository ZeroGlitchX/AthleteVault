"use client";

import { useState } from "react";
import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import {
  startLeagueCheckout,
  type StartLeagueCheckoutState
} from "@/lib/actions/billing";

const initialState: StartLeagueCheckoutState = { status: "idle", message: "" };
const PLAYERS_PER_BLOCK = 100;

function formatUsd(cents: number) {
  return (cents / 100).toLocaleString("en-US", {
    style: "currency",
    currency: "USD",
    maximumFractionDigits: cents % 100 === 0 ? 0 : 2
  });
}

export function StartLeagueCheckoutForm({
  setupCents,
  blockCents
}: {
  setupCents: number;
  blockCents: number;
}) {
  const [state, action] = useActionState(startLeagueCheckout, initialState);
  const [playerCount, setPlayerCount] = useState(300);

  const validCount = Number.isFinite(playerCount) && playerCount >= 1;
  const blocks = validCount ? Math.max(1, Math.floor(playerCount / PLAYERS_PER_BLOCK)) : 1;
  const annualCents = blocks * blockCents;
  const totalCents = setupCents + annualCents;
  const perPlayer = validCount && playerCount > 0 ? annualCents / playerCount / 100 : 0;

  return (
    <form action={action} className="mt-5 grid gap-4">
      <div className="grid gap-4 sm:grid-cols-[minmax(0,1fr)_180px]">
        <label className="grid gap-1.5">
          <span className="text-xs font-black uppercase tracking-wide text-slate-500">
            League name <span className="text-vault-red">*</span>
          </span>
          <input
            className="h-11 w-full rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-vault-ink placeholder:text-slate-400 focus:border-vault-red focus:outline-none"
            maxLength={80}
            minLength={3}
            name="leagueName"
            placeholder="Northside Youth Basketball"
            required
          />
        </label>
        <label className="grid gap-1.5">
          <span className="text-xs font-black uppercase tracking-wide text-slate-500">
            Expected players <span className="text-vault-red">*</span>
          </span>
          <input
            className="h-11 w-full rounded-md border border-slate-200 bg-white px-3 text-sm font-medium text-vault-ink placeholder:text-slate-400 focus:border-vault-red focus:outline-none"
            max={10000}
            min={1}
            name="playerCount"
            onChange={(event) => setPlayerCount(event.currentTarget.valueAsNumber)}
            required
            type="number"
            value={Number.isFinite(playerCount) ? playerCount : ""}
          />
        </label>
      </div>

      <div className="grid gap-2 rounded-md border border-slate-200 bg-slate-50 p-4">
        <div className="flex items-center justify-between text-sm font-bold text-slate-700">
          <span>One-time league setup</span>
          <span className="font-black text-vault-ink">{formatUsd(setupCents)}</span>
        </div>
        <div className="flex items-center justify-between text-sm font-bold text-slate-700">
          <span>
            First year — {blocks} {blocks === 1 ? "block" : "blocks"} of {PLAYERS_PER_BLOCK}{" "}
            players
          </span>
          <span className="font-black text-vault-ink">{formatUsd(annualCents)}</span>
        </div>
        <div className="mt-1 flex items-center justify-between border-t border-slate-200 pt-2 text-sm font-black text-vault-ink">
          <span>Due today</span>
          <span>{formatUsd(totalCents)}</span>
        </div>
        {validCount && playerCount >= PLAYERS_PER_BLOCK ? (
          <p className="text-xs font-bold text-slate-500">
            That&rsquo;s about ${perPlayer.toFixed(2).replace(/\.00$/, "")} per player for the
            year — partial blocks ride free.
          </p>
        ) : null}
      </div>

      {state.status === "error" ? (
        <p className="rounded-md border border-red-200 bg-red-50 p-3 text-sm font-bold text-vault-red" role="status">
          {state.message}
        </p>
      ) : null}

      <SubmitButton />
    </form>
  );
}

function SubmitButton() {
  const { pending } = useFormStatus();
  return (
    <button
      className="inline-flex min-h-12 items-center justify-center rounded-md bg-vault-red px-6 text-sm font-black uppercase tracking-wide text-white shadow-[0_14px_30px_rgba(187,23,30,.28)] transition hover:bg-red-700 disabled:cursor-wait disabled:opacity-60"
      disabled={pending}
      type="submit"
    >
      {pending ? "Redirecting to Stripe..." : "Continue to Secure Checkout"}
    </button>
  );
}
