"use client";

import { useState } from "react";

const PLAYERS_PER_BLOCK = 100;
const BLOCK_DOLLARS = 300;

export function PricingScoreboard() {
  const [players, setPlayers] = useState(300);
  const blocks = Math.max(1, Math.floor(players / PLAYERS_PER_BLOCK));
  const total = blocks * BLOCK_DOLLARS;
  const perPlayer = total / players;

  return (
    <div className="mt-8 overflow-hidden rounded-2xl border border-white/10 bg-vault-night text-white shadow-[0_26px_60px_rgba(17,19,24,.35)]">
      <div className="flex items-center justify-between gap-3 bg-vault-red px-5 py-2.5 text-xs font-black uppercase tracking-[0.1em]">
        <span>AthleteVault — Annual</span>
        <span>
          <span className="text-vault-gold">●</span> Live
        </span>
      </div>
      <div className="grid gap-4 px-6 pt-7 sm:grid-cols-[1fr_1fr_1.4fr]">
        <ScoreCell label="Players" sub="your whole league">
          {players.toLocaleString("en-US")}
        </ScoreCell>
        <ScoreCell label="Blocks of 100" sub="$300 each">
          {blocks}
        </ScoreCell>
        <ScoreCell hot label="Your year" sub="+ $100 setup, first year only">
          ${total.toLocaleString("en-US")}
        </ScoreCell>
      </div>
      <div className="px-6 pb-2 pt-5">
        <label className="sr-only" htmlFor="pricing-players">
          Expected players
        </label>
        <input
          className="h-8 w-full cursor-pointer accent-vault-red"
          id="pricing-players"
          max={1000}
          min={50}
          onChange={(event) => setPlayers(event.currentTarget.valueAsNumber)}
          step={10}
          type="range"
          value={players}
        />
        <div className="flex justify-between text-[11px] font-extrabold uppercase tracking-wide text-slate-500">
          <span>50</span>
          <span>250</span>
          <span>500</span>
          <span>750</span>
          <span>1,000</span>
        </div>
      </div>
      <p className="px-6 pb-7 pt-3 text-center text-sm font-extrabold text-slate-300">
        That&rsquo;s{" "}
        <span className="text-base font-black text-vault-gold">
          ${perPlayer.toFixed(2)}
        </span>{" "}
        per player for the year — partial blocks ride free.
      </p>
    </div>
  );
}

function ScoreCell({
  label,
  sub,
  hot,
  children
}: {
  label: string;
  sub: string;
  hot?: boolean;
  children: React.ReactNode;
}) {
  return (
    <div className="text-center">
      <div className="text-[11px] font-black uppercase tracking-[0.14em] text-slate-400">
        {label}
      </div>
      <div
        className={`mt-2.5 rounded-xl border border-white/10 bg-[#0a0c10] px-2 py-3.5 font-mono text-4xl font-bold leading-none tabular-nums sm:text-5xl ${
          hot
            ? "text-white [text-shadow:0_0_18px_rgba(215,25,32,.55)]"
            : "text-vault-gold [text-shadow:0_0_18px_rgba(242,182,50,.35)]"
        }`}
      >
        {children}
      </div>
      <div className="mt-2 text-xs font-bold text-slate-400">{sub}</div>
    </div>
  );
}
