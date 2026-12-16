"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import {
  transferLeaguePlayer,
  type PlayerTransferState
} from "@/lib/actions/league-roster";

export type TransferTeamOption = {
  id: string;
  name: string;
};

const initialState: PlayerTransferState = {
  status: "idle",
  message: ""
};

export function LeaguePlayerTransfer({
  fromTeamId,
  leagueId,
  playerId,
  transferTeams
}: {
  fromTeamId: string;
  leagueId: string;
  playerId: string;
  transferTeams: TransferTeamOption[];
}) {
  const [state, action] = useActionState(transferLeaguePlayer, initialState);
  const hasTeams = transferTeams.length > 0;

  return (
    <form action={action} className="grid gap-2">
      <input name="leagueId" type="hidden" value={leagueId} />
      <input name="fromTeamId" type="hidden" value={fromTeamId} />
      <input name="playerId" type="hidden" value={playerId} />
      <label className="grid gap-1 text-[10px] font-black uppercase text-slate-400">
        Transfer to team
        <select
          className="h-10 min-w-0 rounded-md border border-slate-200 bg-white px-3 text-sm font-bold text-vault-ink disabled:bg-slate-100 disabled:text-slate-400"
          defaultValue=""
          disabled={!hasTeams}
          name="toTeamId"
          required
        >
          <option value="">Choose team</option>
          {transferTeams.map((team) => (
            <option key={team.id} value={team.id}>
              {team.name}
            </option>
          ))}
        </select>
      </label>
      <TransferButton disabled={!hasTeams} />
      {!hasTeams ? (
        <p className="text-[11px] font-bold text-slate-500">
          No other eligible teams in this season and division.
        </p>
      ) : null}
      {state.message ? (
        <p
          className={[
            "rounded-md border p-2 text-xs font-bold",
            state.status === "success"
              ? "border-emerald-200 bg-emerald-50 text-emerald-700"
              : "border-red-200 bg-red-50 text-vault-red"
          ].join(" ")}
          role="status"
        >
          {state.message}
        </p>
      ) : null}
    </form>
  );
}

function TransferButton({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();

  return (
    <button
      className="min-h-10 rounded-md bg-vault-night px-4 text-sm font-black text-white transition hover:bg-black disabled:cursor-not-allowed disabled:bg-slate-300"
      disabled={disabled || pending}
      type="submit"
    >
      {pending ? "Transferring..." : "Transfer Player"}
    </button>
  );
}
