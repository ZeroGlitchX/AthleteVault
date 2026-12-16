import type {
  DashboardAvailabilityPlayer,
  DashboardCoachingHistoryEntry
} from "@/lib/dashboard";

export function CoachingDecisionHistory({
  entries,
  players
}: {
  entries: DashboardCoachingHistoryEntry[];
  players: DashboardAvailabilityPlayer[];
}) {
  if (!entries.length) {
    return null;
  }

  const playerNames = new Map(
    players.map((player) => [player.playerId, player.name])
  );

  return (
    <section className="rounded-panel border border-slate-200 bg-white shadow-[0_12px_28px_rgba(17,19,24,.06)]">
      <header className="p-5">
        <div className="flex flex-wrap items-center justify-between gap-3">
          <div>
            <h2 className="text-xl font-black">Decision History</h2>
            <div className="mt-1 text-sm font-bold text-slate-500">
              Append-only lineup and practice snapshots for this game
            </div>
          </div>
          <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-black uppercase text-slate-600">
            {entries.length} saved
          </span>
        </div>
      </header>

      <div className="divide-y divide-slate-200 border-t border-slate-200 px-5">
        {entries.map((entry) => (
          <HistoryEntry
            entry={entry}
            key={entry.id}
            playerNames={playerNames}
          />
        ))}
      </div>
    </section>
  );
}

function HistoryEntry({
  entry,
  playerNames
}: {
  entry: DashboardCoachingHistoryEntry;
  playerNames: Map<string, string>;
}) {
  const isLineup = entry.decisionType === "lineup";
  const summary = isLineup
    ? entry.selectedPlayerIds
        .map((playerId) => playerNames.get(playerId) ?? "Former player")
        .join(", ")
    : practiceSummary(entry);

  return (
    <div className="grid gap-2 py-4 sm:grid-cols-[150px_1fr_auto] sm:items-start">
      <div>
        <div className="text-xs font-black uppercase text-vault-red">
          {isLineup ? "Selected lineup" : "Practice plan"}
        </div>
        <div className="mt-1 text-xs font-bold text-slate-500">
          {formatDateTime(entry.savedAt)}
        </div>
      </div>
      <div>
        <div className="text-sm font-black">
          {isLineup
            ? formatLabel(entry.selectedLineupId ?? "lineup")
            : `${totalMinutes(entry)}-minute plan`}
        </div>
        <div className="mt-1 text-sm leading-5 text-slate-600">{summary}</div>
      </div>
      <div className="text-xs font-bold text-slate-500">
        {entry.savedByName}
      </div>
    </div>
  );
}

function practiceSummary(entry: DashboardCoachingHistoryEntry) {
  return entry.practicePlan.map((drill) => drill.title).join(" · ");
}

function totalMinutes(entry: DashboardCoachingHistoryEntry) {
  return entry.practicePlan.reduce(
    (total, drill) => total + drill.minutes,
    0
  );
}

function formatLabel(value: string) {
  return value
    .split(/[_-]/)
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit"
  }).format(new Date(value));
}
