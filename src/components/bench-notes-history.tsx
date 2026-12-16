import Link from "next/link";
import { AccountActions } from "@/components/account-actions";
import { AppHeaderBrand } from "@/components/app-header-brand";
import { APP_TIME_ZONE } from "@/lib/datetime";
import type { BenchNotesHistoryData, BenchNotesRun } from "@/lib/dashboard";

export function BenchNotesHistoryView({
  data,
  teamId
}: {
  data: BenchNotesHistoryData & { game: NonNullable<BenchNotesHistoryData["game"]> };
  teamId: string;
}) {
  const activeTeam = data.dashboard.activeTeam;
  const { game, runs } = data;

  return (
    <main className="min-h-screen bg-[#eef2f7]">
      <header className="border-b border-white/10 bg-vault-night px-6 py-4 text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <AppHeaderBrand leagueNames={[activeTeam?.leagueName]} workspace="Coach Workspace" />
          <AccountActions context="Bench Notes History" />
        </div>
      </header>

      <section className="mx-auto max-w-4xl px-4 py-6 sm:px-6">
        <Link
          className="inline-flex items-center gap-1 text-xs font-black uppercase tracking-wide text-slate-500 transition hover:text-vault-red"
          href={`/teams/${teamId}`}
        >
          <span aria-hidden="true">←</span> Back to Coach Workspace
        </Link>

        <div className="mt-3 rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-black uppercase tracking-wide text-vault-red">
            Bench Notes History
          </div>
          <h1 className="mt-1 text-2xl font-black text-vault-ink sm:text-3xl">
            vs. {game.opponent}
          </h1>
          <p className="mt-1 text-sm font-bold text-slate-500">
            {game.startsAt ? formatDateTime(game.startsAt) : "Date TBD"} ·{" "}
            {runs.length} generation{runs.length === 1 ? "" : "s"}
          </p>
          <p className="mt-3 text-sm font-medium leading-6 text-slate-600">
            Every Bench Notes generation is preserved here — head coach and assistant alike.
            The newest is what the Coach Workspace shows; nothing overwrites an earlier note.
          </p>
        </div>

        {runs.length ? (
          <div className="mt-5 grid gap-3">
            {runs.map((run, index) => (
              <RunCard key={run.id} isCurrent={index === 0} run={run} />
            ))}
          </div>
        ) : (
          <p className="mt-5 rounded-panel border border-slate-200 bg-white p-6 text-sm font-bold text-slate-500 shadow-sm">
            No Bench Notes have been generated for this game yet.
          </p>
        )}
      </section>
    </main>
  );
}

function RunCard({ run, isCurrent }: { run: BenchNotesRun; isCurrent: boolean }) {
  return (
    <details
      className="group overflow-hidden rounded-panel border border-slate-200 bg-white shadow-sm transition open:border-vault-red/40 open:shadow-md"
      open={isCurrent}
    >
      <summary className="cursor-pointer list-none p-4 transition hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
        <div className="flex items-start justify-between gap-3">
          <div className="min-w-0">
            <div className="font-black text-vault-ink">
              {run.generatedByName ?? "Former user"}
            </div>
            <div className="mt-0.5 text-xs font-bold text-slate-500">
              {formatDateTime(run.createdAt)}
            </div>
            {run.generatedRole || isCurrent ? (
              <div className="mt-2 flex flex-wrap items-center gap-1.5">
                {run.generatedRole ? (
                  <span
                    className={`inline-flex items-center rounded-full px-2 py-0.5 text-[10px] font-black uppercase tracking-wide ${
                      run.generatedRole === "head_coach"
                        ? "bg-vault-gold text-vault-night"
                        : "bg-slate-100 text-slate-600"
                    }`}
                  >
                    {run.generatedRole === "head_coach" ? "Head coach" : "Assistant"}
                  </span>
                ) : null}
                {isCurrent ? (
                  <span className="inline-flex items-center rounded-full bg-vault-red px-2 py-0.5 text-[10px] font-black uppercase tracking-wide text-white">
                    Current
                  </span>
                ) : null}
              </div>
            ) : null}
          </div>
          <span
            aria-hidden="true"
            className="shrink-0 text-xl font-black leading-none text-vault-red transition group-open:rotate-90"
          >
            ›
          </span>
        </div>
      </summary>

      <div className="border-t border-slate-200 p-4">
        {run.output ? (
          <div className="grid gap-4">
            <section>
              <SectionLabel>Ask the Bench</SectionLabel>
              <div className="mt-1 rounded-md border border-slate-200 bg-slate-50 p-3">
                <div className="text-sm font-black text-vault-ink">
                  {run.output.askBench.question}
                </div>
                <div className="mt-2 space-y-2 text-sm leading-6 text-slate-600">
                  {run.output.askBench.answer
                    .split(/\n+/)
                    .map((p) => p.trim())
                    .filter(Boolean)
                    .map((p, i) => (
                      <p key={i}>{p}</p>
                    ))}
                </div>
              </div>
            </section>

            {run.output.priorities.length ? (
              <section>
                <SectionLabel>Priorities</SectionLabel>
                <ul className="mt-1 grid gap-1.5">
                  {run.output.priorities.map((priority, i) => (
                    <li
                      className="rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-medium text-slate-700"
                      key={i}
                    >
                      {priority}
                    </li>
                  ))}
                </ul>
              </section>
            ) : null}

            {run.output.lineupOptions.length ? (
              <section>
                <SectionLabel>Lineup options</SectionLabel>
                <div className="mt-1 grid gap-2">
                  {run.output.lineupOptions.map((option) => (
                    <div
                      className="rounded-md border border-slate-200 bg-white p-3"
                      key={option.id}
                    >
                      <div className="flex flex-wrap items-baseline justify-between gap-2">
                        <span className="text-sm font-black text-vault-ink">{option.label}</span>
                        <span className="text-xs font-bold text-slate-500">{option.focus}</span>
                      </div>
                      <div className="mt-2 flex flex-wrap gap-1.5">
                        {option.players.map((player, i) => (
                          <span
                            className="inline-flex items-center gap-1 rounded-full bg-slate-100 px-2 py-0.5 text-[11px] font-bold text-slate-700"
                            key={i}
                          >
                            {player.jersey === null ? "" : `#${player.jersey} `}
                            {player.tag}
                          </span>
                        ))}
                      </div>
                      <ul className="mt-2 grid gap-1">
                        {option.reasons.map((reason, i) => (
                          <li className="text-xs leading-5 text-slate-600" key={i}>
                            <span className="font-black text-slate-500">{reason.label}:</span>{" "}
                            {reason.body}
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
                </div>
              </section>
            ) : null}

            {run.output.reasons.length ? (
              <section>
                <SectionLabel>Signals considered</SectionLabel>
                <div className="mt-1 grid gap-2">
                  {run.output.reasons.map((reason, i) => (
                    <div
                      className="rounded-md border border-slate-200 bg-white p-3"
                      key={i}
                    >
                      <div className="text-xs font-black uppercase text-slate-500">
                        {reason.label}
                      </div>
                      <div className="mt-1 text-sm leading-6 text-slate-600">{reason.body}</div>
                    </div>
                  ))}
                </div>
              </section>
            ) : null}

            {run.output.practicePlan.length ? (
              <section>
                <SectionLabel>Practice plan</SectionLabel>
                <div className="mt-1 grid gap-2">
                  {run.output.practicePlan.map((drill, i) => (
                    <div
                      className="flex gap-3 rounded-md border border-slate-200 bg-white p-3"
                      key={i}
                    >
                      <span className="shrink-0 rounded-md bg-vault-night px-2 py-1 text-xs font-black text-white">
                        {drill.minutes}m
                      </span>
                      <div className="min-w-0">
                        <div className="text-sm font-black text-vault-ink">{drill.title}</div>
                        <div className="mt-0.5 text-sm leading-6 text-slate-600">{drill.body}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </section>
            ) : null}
          </div>
        ) : (
          <p className="text-sm font-bold text-slate-500">
            These notes couldn&rsquo;t be displayed.
          </p>
        )}
      </div>
    </details>
  );
}

function SectionLabel({ children }: { children: React.ReactNode }) {
  return (
    <div className="text-[10px] font-black uppercase tracking-wide text-vault-red">{children}</div>
  );
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: APP_TIME_ZONE
  }).format(new Date(value));
}
