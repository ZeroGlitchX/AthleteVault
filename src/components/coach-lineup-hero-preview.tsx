"use client";

import { useEffect, useMemo, useState } from "react";
import type { DashboardLineupOption, DashboardLineupPlayer } from "@/lib/dashboard";

export const lineupSelectionEvent = "athletevault:lineup-option-selected";

export function notifyLineupOptionSelected(optionId: string) {
  window.dispatchEvent(
    new CustomEvent(lineupSelectionEvent, {
      detail: { optionId }
    })
  );
}

export function CoachLineupHeroPreview({
  fallbackPlayers,
  initialSelectedId,
  options
}: {
  fallbackPlayers: DashboardLineupPlayer[];
  initialSelectedId: string;
  options: DashboardLineupOption[];
}) {
  const [selectedId, setSelectedId] = useState(initialSelectedId);
  const selected = useMemo(
    () => options.find((option) => option.id === selectedId) ?? options[0],
    [options, selectedId]
  );
  const players = selected?.players ?? fallbackPlayers;

  useEffect(() => {
    function handleLineupSelection(event: Event) {
      if (!(event instanceof CustomEvent)) {
        return;
      }

      const optionId =
        typeof event.detail?.optionId === "string" ? event.detail.optionId : "";

      if (options.some((option) => option.id === optionId)) {
        setSelectedId(optionId);
      }
    }

    window.addEventListener(lineupSelectionEvent, handleLineupSelection);

    return () => {
      window.removeEventListener(lineupSelectionEvent, handleLineupSelection);
    };
  }, [options]);

  return (
    <>
      {players.slice(0, 5).map((player, index) => (
        <CourtChip index={index} key={player.playerId} player={player} />
      ))}
      <div className="absolute bottom-6 left-7 right-7 rounded-panel bg-white/95 p-4 text-vault-ink shadow-[0_18px_40px_rgba(0,0,0,.22)]">
        <strong className="block text-sm font-black">
          {selected?.label ?? "Roster context ready"}
        </strong>
        <p className="mt-2 text-sm leading-6 text-slate-600">
          {selected?.focus ??
            "Recommendations are disabled for this team. Roster and schedule context remain available."}
        </p>
      </div>
    </>
  );
}

function CourtChip({ index, player }: { index: number; player: DashboardLineupPlayer }) {
  const positions = [
    "left-[18%] top-[25%]",
    "left-[28%] top-[58%]",
    "left-[48%] top-[36%]",
    "right-[22%] top-[18%]",
    "bottom-[18%] right-[16%]"
  ];

  return (
    <div
      className={[
        "absolute grid h-12 w-12 place-items-center rounded-full border-[3px] border-vault-gold bg-vault-night text-sm font-black text-white shadow-[0_12px_28px_rgba(0,0,0,.22)]",
        positions[index] ?? positions[0]
      ].join(" ")}
      title={player.name}
    >
      {player.jersey ?? "--"}
    </div>
  );
}
