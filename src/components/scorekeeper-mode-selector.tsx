import Link from "next/link";

export function ScorekeeperModeSelector({
  activeMode,
  gameId,
  lockedMode = null,
  teamId
}: {
  activeMode: "full" | "simple";
  gameId: string;
  lockedMode?: "full" | "simple" | null;
  teamId: string;
}) {
  const basePath = `/teams/${teamId}/games/${gameId}/scorekeeper`;

  return (
    <nav
      aria-label="Scorekeeper mode"
      className="grid grid-cols-2 gap-2 rounded-panel border border-slate-200 bg-white p-2 shadow-sm"
    >
      <ModeLink
        active={activeMode === "simple"}
        description="Home, away, and period"
        disabled={lockedMode === "full"}
        href={`${basePath}?mode=simple`}
        label="Simple Scoreboard"
      />
      <ModeLink
        active={activeMode === "full"}
        description="Player events and minutes"
        disabled={lockedMode === "simple"}
        href={`${basePath}?mode=full`}
        label="Full Stats"
      />
    </nav>
  );
}

function ModeLink({
  active,
  description,
  disabled = false,
  href,
  label
}: {
  active: boolean;
  description: string;
  disabled?: boolean;
  href: string;
  label: string;
}) {
  const content = (
    <>
      <span className="text-sm font-black">{label}</span>
      <span className={active ? "text-xs font-bold text-slate-300" : "text-xs font-bold text-slate-500"}>
        {disabled ? "Unavailable after capture begins" : description}
      </span>
    </>
  );

  if (disabled) {
    return (
      <div className="grid min-h-16 cursor-not-allowed content-center rounded-md bg-slate-100 px-3 py-2 text-center text-slate-400">
        {content}
      </div>
    );
  }

  return (
    <Link
      aria-current={active ? "page" : undefined}
      className={[
        "grid min-h-16 content-center rounded-md px-3 py-2 text-center transition",
        active
          ? "bg-vault-night text-white shadow-[0_10px_22px_rgba(17,19,24,.18)]"
          : "bg-slate-50 text-vault-ink hover:bg-slate-100"
      ].join(" ")}
      href={href}
    >
      {content}
    </Link>
  );
}
