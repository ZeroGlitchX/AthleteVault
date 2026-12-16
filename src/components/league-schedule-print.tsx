"use client";

import Link from "next/link";
import { APP_TIME_ZONE } from "@/lib/datetime";

export type PrintableLeagueScheduleEvent = {
  id: string;
  teamId: string;
  teamName: string;
  divisionName: string | null;
  seasonName: string | null;
  eventType: "game" | "practice";
  opponent: string | null;
  gameType: string | null;
  competitionStage: string | null;
  postseasonLabel: string | null;
  startsAt: string;
  durationMin: number;
  location: string | null;
  result: string | null;
  notes: string | null;
};

type PrintableLeagueScheduleProps = {
  league: {
    id: string;
    name: string;
    organizationName: string;
  };
  events: PrintableLeagueScheduleEvent[];
};

export function PrintableLeagueSchedule({
  events,
  league
}: PrintableLeagueScheduleProps) {
  const groupedEvents = groupEventsByMonth(events);

  return (
    <main className="min-h-screen bg-[#eef2f7] px-4 py-6 text-vault-ink print:bg-white print:p-0">
      <div className="mx-auto mb-5 flex max-w-[1100px] flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <div className="text-xs font-black uppercase text-slate-500">
            Printable league schedule
          </div>
          <h1 className="text-2xl font-black">{league.name}</h1>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            className="inline-flex min-h-10 items-center rounded-md border border-slate-200 bg-white px-4 text-sm font-black text-vault-ink transition hover:border-vault-red hover:text-vault-red"
            href={`/leagues/${league.id}/admin/schedule`}
          >
            League Ops
          </Link>
          <button
            className="min-h-10 rounded-md bg-vault-red px-4 text-sm font-black text-white transition hover:bg-[#a70f15]"
            onClick={() => window.print()}
            type="button"
          >
            Print
          </button>
        </div>
      </div>

      <section className="mx-auto max-w-[1100px] bg-white p-6 shadow-[0_18px_45px_rgba(17,19,24,.12)] print:max-w-none print:p-0 print:shadow-none">
        <header className="border-b-4 border-vault-night pb-5">
          <div className="text-xs font-black uppercase tracking-[.12em] text-vault-red">
            AthleteVault
          </div>
          <div className="mt-2 flex flex-wrap items-end justify-between gap-4">
            <div>
              <h2 className="text-4xl font-black uppercase leading-none print:text-3xl">
                League Schedule
              </h2>
              <p className="mt-2 text-sm font-bold text-slate-600">
                {league.organizationName} · {league.name}
              </p>
            </div>
            <div className="rounded-md border border-slate-300 px-3 py-2 text-right text-xs font-black uppercase text-slate-600">
              Generated {formatShortDate(new Date().toISOString())}
            </div>
          </div>
        </header>

        {events.length ? (
          <div className="mt-5 grid gap-6">
            {groupedEvents.map((group) => (
              <section key={group.month}>
                <h3 className="border-b-2 border-vault-red pb-2 text-xl font-black uppercase">
                  {group.month}
                </h3>
                <div className="divide-y divide-slate-200">
                  {group.events.map((event) => (
                    <SchedulePrintRow event={event} key={`${event.eventType}-${event.id}`} />
                  ))}
                </div>
              </section>
            ))}
          </div>
        ) : (
          <p className="mt-6 rounded-md border border-slate-200 p-4 text-sm font-bold text-slate-500">
            No league events are scheduled.
          </p>
        )}

        <footer className="mt-8 border-t border-slate-300 pt-4 text-xs font-bold text-slate-500">
          Official game results are controlled through League Ops review and locking.
          Scrimmages, exhibitions, and practices are operational records only.
        </footer>
      </section>
    </main>
  );
}

function SchedulePrintRow({ event }: { event: PrintableLeagueScheduleEvent }) {
  return (
    <div className="grid gap-3 py-3 text-sm md:grid-cols-[120px_minmax(0,1fr)_180px] print:grid-cols-[110px_minmax(0,1fr)_170px]">
      <div className="font-black">
        <div>{formatWeekday(event.startsAt)}</div>
        <div className="mt-1 text-slate-500">{formatTime(event.startsAt)}</div>
      </div>
      <div className="min-w-0">
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-base font-black">{event.teamName}</span>
          <span className="rounded-full bg-slate-100 px-2 py-1 text-[11px] font-black uppercase text-slate-600 print:border print:border-slate-300 print:bg-white">
            {event.eventType === "game" ? `${event.gameType ?? "game"} game` : "practice"}
          </span>
          {event.competitionStage ? (
            <span className="rounded-full bg-vault-red px-2 py-1 text-[11px] font-black uppercase text-white print:border print:border-slate-300 print:bg-white print:text-black">
              {event.postseasonLabel ?? formatStage(event.competitionStage)}
            </span>
          ) : null}
          {event.result ? (
            <span className="rounded-full bg-emerald-50 px-2 py-1 text-[11px] font-black uppercase text-emerald-700 print:border print:border-slate-300 print:bg-white print:text-black">
              {event.result}
            </span>
          ) : null}
        </div>
        <div className="mt-1 font-bold text-slate-600">
          {event.eventType === "game"
            ? `vs. ${event.opponent ?? "Opponent TBD"}`
            : `${event.durationMin} minute team practice`}
        </div>
        <div className="mt-1 text-xs font-bold text-slate-500">
          {[event.divisionName, event.seasonName].filter(Boolean).join(" · ") || "League event"}
        </div>
        {event.notes ? (
          <div className="mt-2 text-xs font-medium leading-5 text-slate-600">
            {event.notes}
          </div>
        ) : null}
      </div>
      <div className="font-bold text-slate-600">
        {event.location ?? "Location TBD"}
      </div>
    </div>
  );
}

function formatStage(stage: string) {
  return stage
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function groupEventsByMonth(events: PrintableLeagueScheduleEvent[]) {
  const groups = new Map<string, PrintableLeagueScheduleEvent[]>();

  for (const event of events) {
    const month = new Intl.DateTimeFormat("en", {
      month: "long",
      year: "numeric",
      timeZone: APP_TIME_ZONE
    }).format(new Date(event.startsAt));
    groups.set(month, [...(groups.get(month) ?? []), event]);
  }

  return [...groups.entries()].map(([month, monthEvents]) => ({
    month,
    events: monthEvents
  }));
}

function formatShortDate(value: string) {
  return new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: APP_TIME_ZONE
  }).format(new Date(value));
}

function formatWeekday(value: string) {
  return new Intl.DateTimeFormat("en", {
    weekday: "short",
    month: "short",
    day: "numeric",
    timeZone: APP_TIME_ZONE
  }).format(new Date(value));
}

function formatTime(value: string) {
  return new Intl.DateTimeFormat("en", {
    hour: "numeric",
    minute: "2-digit",
    timeZone: APP_TIME_ZONE
  }).format(new Date(value));
}
