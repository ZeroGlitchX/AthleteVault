"use client";

import { useState } from "react";
import type { ScheduleAdminTeamOption } from "@/lib/dashboard";

export function GameOpponentFields({
  allowOfficial = true,
  opponentTeams
}: {
  allowOfficial?: boolean;
  opponentTeams: ScheduleAdminTeamOption[];
}) {
  const [gameType, setGameType] = useState(allowOfficial ? "official" : "scrimmage");
  const isOfficial = gameType === "official";

  return (
    <>
      <label className="grid gap-1 text-sm font-bold text-slate-600">
        Game type
        <select
          className="h-11 rounded-md border border-slate-200 bg-white px-3 font-bold text-vault-ink"
          name="gameType"
          onChange={(event) => setGameType(event.currentTarget.value)}
          value={gameType}
        >
          {allowOfficial ? <option value="official">Official</option> : null}
          <option value="scrimmage">Scrimmage</option>
          <option value="exhibition">Exhibition</option>
        </select>
      </label>

      <div className="grid gap-4 md:grid-cols-2">
        <label className="grid gap-1 text-sm font-bold text-slate-600">
          Registered opponent
          <select
            className="h-11 rounded-md border border-slate-200 bg-white px-3 font-bold text-vault-ink"
            name="opponentTeamId"
          >
            <option value="">Choose opponent</option>
            {opponentTeams.map((team) => (
              <option key={team.id} value={team.id}>
                {team.name}
              </option>
            ))}
          </select>
        </label>

        <label
          className={[
            "grid gap-1 text-sm font-bold",
            isOfficial ? "text-slate-400" : "text-slate-600"
          ].join(" ")}
        >
          Custom opponent
          <input
            className={[
              "h-11 rounded-md border px-3 font-bold",
              isOfficial
                ? "cursor-not-allowed border-slate-200 bg-slate-100 text-slate-400"
                : "border-slate-200 bg-white text-vault-ink"
            ].join(" ")}
            disabled={isOfficial}
            name="customOpponent"
            placeholder={isOfficial ? "Official games use registered teams" : "Scrimmage/exhibition only"}
          />
        </label>
      </div>
    </>
  );
}
