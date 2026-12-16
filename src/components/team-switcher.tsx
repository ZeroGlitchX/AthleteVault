import Link from "next/link";
import type { CoachTeam } from "@/lib/dashboard";

export function TeamSwitcher({
  activeTeamId,
  destination,
  teams
}: {
  activeTeamId: string;
  destination:
    | "coach"
    | "admin"
    | "news"
    | "new-event"
    | "pregame"
    | "roster"
    | "schedule"
    | "standings"
    | "game";
  teams: CoachTeam[];
}) {
  const activeTeam = teams.find((team) => team.id === activeTeamId);

  if (!activeTeam) {
    return null;
  }

  // Only surface the "Coach" pill when it differentiates — i.e. the list mixes
  // teams the viewer coaches with teams they only oversee (the league-admin +
  // coach multi-hat case). For a pure coach every team is coached, so the pill
  // would be noise and is suppressed.
  const showCoachPills =
    teams.some((team) => team.viewerIsCoach) &&
    teams.some((team) => !team.viewerIsCoach);

  return (
    <section className="rounded-panel border border-slate-200 bg-white p-3 shadow-[0_12px_28px_rgba(17,19,24,.06)] sm:flex sm:items-center sm:justify-between sm:gap-4">
      <div className="min-w-0">
        <div className="text-[11px] font-black uppercase tracking-wide text-slate-500">
          {destination === "admin"
            ? "Managed team"
            : destination === "news"
              ? "News team"
              : destination === "new-event"
                ? "Event team"
            : destination === "roster"
              ? "Roster team"
              : destination === "pregame"
                ? "Pre-game team"
              : destination === "schedule"
                ? "Schedule team"
                : destination === "standings"
                  ? "Standings team"
                : destination === "game"
                  ? "Game team"
                : "Coaching team"}
        </div>
        <div className="mt-1 flex items-center gap-2">
          <span className="truncate text-lg font-black text-vault-ink">
            {activeTeam.name}
          </span>
          {showCoachPills && activeTeam.viewerIsCoach ? <CoachPill /> : null}
        </div>
        <div className="mt-1 truncate text-xs font-bold text-slate-500">
          {activeTeam.organizationName}
          {activeTeam.leagueName ? ` · ${activeTeam.leagueName}` : ""}
        </div>
      </div>

      {teams.length > 1 ? (
        <details className="group relative mt-3 shrink-0 sm:mt-0">
          <summary className="flex min-h-11 cursor-pointer list-none items-center justify-between gap-3 rounded-md border border-slate-200 bg-slate-50 px-4 text-sm font-black text-slate-700 transition hover:border-vault-red hover:bg-white [&::-webkit-details-marker]:hidden">
            Switch team
            <span aria-hidden="true" className="text-lg leading-none text-vault-red transition group-open:rotate-90">
              ›
            </span>
          </summary>
          <div className="mt-2 grid max-h-72 gap-2 overflow-y-auto rounded-panel border border-slate-200 bg-white p-2 shadow-[0_18px_45px_rgba(17,19,24,.14)] sm:absolute sm:right-0 sm:z-30 sm:w-[360px]">
            {teams.map((team) => {
              const isActive = team.id === activeTeamId;
              const href =
                destination === "admin"
                  ? `/teams/${team.id}/admin`
                  : destination === "news"
                    ? `/teams/${team.id}/announcements`
                    : destination === "new-event"
                      ? `/teams/${team.id}/schedule/new`
                  : destination === "roster"
                    ? `/teams/${team.id}/roster`
                    : destination === "pregame"
                      ? `/teams/${team.id}/pregame`
                    : destination === "schedule"
                      ? `/teams/${team.id}/schedule`
                      : destination === "standings" && team.leagueId
                        ? `/leagues/${team.leagueId}/standings?team=${encodeURIComponent(team.id)}`
                      : destination === "game"
                        ? `/teams/${team.id}/games`
                      : `/teams/${team.id}`;

              return (
                <Link
                  aria-current={isActive ? "page" : undefined}
                  className={[
                    "rounded-md border px-3 py-3 transition",
                    isActive
                      ? "border-vault-red bg-red-50"
                      : "border-slate-200 bg-slate-50 hover:border-vault-red hover:bg-white"
                  ].join(" ")}
                  href={href}
                  key={team.id}
                >
                  <div className="flex items-center justify-between gap-3">
                    <span className="flex min-w-0 items-center gap-2">
                      <span className="truncate font-black text-vault-ink">{team.name}</span>
                      {showCoachPills && team.viewerIsCoach ? <CoachPill /> : null}
                    </span>
                    <span className="shrink-0 text-[10px] font-black uppercase text-slate-500">
                      {team.ageGroup ?? team.status.replaceAll("_", " ")}
                    </span>
                  </div>
                  <div className="mt-1 text-xs font-bold text-slate-500">
                    {team.playerCount} players · {team.gamesPlayed} games
                  </div>
                </Link>
              );
            })}
          </div>
        </details>
      ) : (
        <div className="mt-3 text-xs font-black uppercase text-slate-400 sm:mt-0">
          1 assigned team
        </div>
      )}
    </section>
  );
}

// Pronounced badge shown beside a team the viewer also coaches (vs. only
// overseeing it as a league admin).
function CoachPill() {
  return (
    <span
      className="inline-flex shrink-0 items-center rounded-full bg-vault-gold px-2 py-0.5 text-[10px] font-black uppercase tracking-wide text-vault-night"
      title="You also coach this team"
    >
      Coach
    </span>
  );
}
