"use client";

import { useMemo, useState } from "react";
import { APP_TIME_ZONE } from "@/lib/datetime";
import { AccountActions } from "@/components/account-actions";
import { TeamSwitcher } from "@/components/team-switcher";
import { TeamWorkspaceNav } from "@/components/team-workspace-nav";
import { AppHeaderBrand } from "@/components/app-header-brand";
import { ParentRsvpBadge } from "@/components/parent-rsvp-badge";
import { RsvpCountPills } from "@/components/rsvp-count-pills";
import { savePracticeAttendance } from "@/lib/actions/practice-attendance";
import type { PracticeAttendanceData, PracticeAttendancePlayer } from "@/lib/dashboard";

type AttendanceStatus = "present" | "absent" | "excused" | "";

export function PracticeAttendanceView({
  data
}: {
  data: PracticeAttendanceData & { practice: NonNullable<PracticeAttendanceData["practice"]> };
}) {
  const activeTeam = data.dashboard.activeTeam;
  const [statuses, setStatuses] = useState<Record<string, AttendanceStatus>>(
    Object.fromEntries(data.players.map((player) => [player.id, player.status ?? ""]))
  );
  const summary = useMemo(
    () => ({
      present: Object.values(statuses).filter((status) => status === "present").length,
      absent: Object.values(statuses).filter((status) => status === "absent").length,
      excused: Object.values(statuses).filter((status) => status === "excused").length,
      unrecorded: Object.values(statuses).filter((status) => !status).length
    }),
    [statuses]
  );
  const parentTally = useMemo(
    () => ({
      going: data.players.filter((player) => player.rsvpStatus === "going").length,
      maybe: data.players.filter((player) => player.rsvpStatus === "maybe").length,
      notGoing: data.players.filter((player) => player.rsvpStatus === "not_going").length,
      noReply: data.players.filter((player) => !player.rsvpStatus).length
    }),
    [data.players]
  );

  function applyStatus(status: AttendanceStatus) {
    setStatuses(Object.fromEntries(data.players.map((player) => [player.id, status])));
  }

  return (
    <main className="min-h-screen bg-[#eef2f7]">
      <header className="border-b border-white/10 bg-vault-night px-6 py-4 text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <AppHeaderBrand leagueNames={[activeTeam?.leagueName]} workspace="Coach Workspace" />
          <AccountActions context="Practice Attendance" />
        </div>
      </header>

      <section className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6">
        <div className="flex min-w-0 flex-col gap-5">
          {activeTeam ? (
            <TeamSwitcher
              activeTeamId={activeTeam.id}
              destination="schedule"
              teams={data.dashboard.teams}
            />
          ) : null}

          {activeTeam ? (
            <TeamWorkspaceNav
              activeSection="schedule"
              canAccessCoachingWorkspace={data.dashboard.canAccessCoachingWorkspace}
              canManageLeagueOperations={data.dashboard.canManageLeagueOperations}
              canManageTeamOperations={data.dashboard.canManageTeamOperations}
              leagueId={activeTeam.leagueId}
              teamId={activeTeam.id}
            />
          ) : null}

          <section className="relative overflow-hidden rounded-panel bg-[linear-gradient(115deg,#111318_0%,#23191e_54%,#bb171e_100%)] p-6 text-white shadow-[0_22px_55px_rgba(17,19,24,.13)] sm:p-8">
            <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-1/2 border-l border-white/10 bg-[linear-gradient(90deg,rgba(255,255,255,.12)_1px,transparent_1px),linear-gradient(0deg,rgba(255,255,255,.08)_1px,transparent_1px)] bg-[length:42px_42px] md:block" />
            <div className="relative z-10 flex flex-wrap items-end justify-between gap-5">
              <div>
                <div className="text-xs font-black uppercase text-vault-gold">Practice Attendance</div>
                <h1 className="mt-3 text-3xl font-black uppercase leading-none sm:text-5xl">
                  {activeTeam?.name ?? "Team"}
                </h1>
                <p className="mt-4 max-w-2xl font-bold text-slate-300">
                  {formatDateTime(data.practice.startsAt)} · {data.practice.durationMin} min ·{" "}
                  {data.practice.location ?? "Location TBD"}
                </p>
                <div className="mt-3 text-[10px] font-black uppercase tracking-wide text-slate-400">
                  Player RSVPs
                </div>
                <RsvpCountPills
                  className="mt-1.5 flex flex-wrap gap-2"
                  going={parentTally.going}
                  maybe={parentTally.maybe}
                  notGoing={parentTally.notGoing}
                  noReply={parentTally.noReply}
                />
              </div>
              <div className="grid w-full grid-cols-4 gap-2 text-center lg:w-auto lg:gap-3 lg:justify-self-end">
                <Metric label="Present" value={summary.present} />
                <Metric label="Absent" value={summary.absent} />
                <Metric label="Excused" value={summary.excused} />
                <Metric label="Open" value={summary.unrecorded} />
              </div>
            </div>
          </section>

          <section className="grid items-start gap-5 xl:grid-cols-[minmax(0,1fr)_320px]">
            <article className="overflow-hidden rounded-panel border border-slate-200 bg-white shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-200 p-5">
                <div>
                  <h2 className="text-2xl font-black">Attendance Sheet</h2>
                  <p className="mt-1 text-sm font-bold text-slate-500">
                    Mark the active roster, then save the practice record
                  </p>
                </div>
                <div className="flex flex-wrap gap-2">
                  <button
                    className="min-h-10 rounded-md bg-vault-night px-4 text-sm font-black text-white hover:bg-black"
                    onClick={() => applyStatus("present")}
                    type="button"
                  >
                    Mark All Present
                  </button>
                  <button
                    className="min-h-10 rounded-md border border-slate-200 bg-white px-4 text-sm font-black text-slate-600 hover:bg-slate-50"
                    onClick={() => applyStatus("")}
                    type="button"
                  >
                    Clear
                  </button>
                </div>
              </div>
              {data.players.length ? (
                <form action={savePracticeAttendance}>
                  <input name="teamId" type="hidden" value={activeTeam?.id ?? ""} />
                  <input name="practiceId" type="hidden" value={data.practice.id} />
                  <div className="divide-y-2 divide-vault-red/60">
                    {data.players.map((player) => (
                      <AttendanceRow
                        key={player.id}
                        onStatusChange={(status) =>
                          setStatuses((current) => ({ ...current, [player.id]: status }))
                        }
                        player={player}
                        status={statuses[player.id] ?? ""}
                      />
                    ))}
                  </div>
                  <div className="border-t border-slate-200 p-5">
                    <button
                      className="min-h-11 rounded-md bg-vault-red px-6 text-sm font-black text-white shadow-[0_14px_30px_rgba(187,23,30,.22)] transition hover:bg-red-700"
                      type="submit"
                    >
                      Save Attendance
                    </button>
                  </div>
                </form>
              ) : (
                <p className="p-5 text-sm font-bold text-slate-500">
                  This team has no active players to record.
                </p>
              )}
            </article>

            <aside className="grid content-start gap-5">
              <article className="rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-2xl font-black">Practice Record</h2>
                <div className="mt-5 grid gap-3 text-sm">
                  <Signal label="Duration" value={`${data.practice.durationMin} min`} />
                  <Signal label="Roster rows" value={data.players.length} />
                  <Signal
                    label="Last saved"
                    value={data.practice.lastRecordedAt ? formatDateTime(data.practice.lastRecordedAt) : "Not saved"}
                  />
                  <Signal label="Recorded by" value={data.practice.lastRecordedByName ?? "Pending"} />
                </div>
              </article>
              {data.practice.notes ? (
                <article className="rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
                  <h2 className="text-2xl font-black">Practice Notes</h2>
                  <p className="mt-4 text-sm font-bold leading-6 text-slate-600">
                    {data.practice.notes}
                  </p>
                </article>
              ) : null}
            </aside>
          </section>
        </div>
      </section>
    </main>
  );
}

function AttendanceRow({
  onStatusChange,
  player,
  status
}: {
  onStatusChange: (status: AttendanceStatus) => void;
  player: PracticeAttendancePlayer;
  status: AttendanceStatus;
}) {
  return (
    <div className="grid items-end gap-3 p-4 sm:grid-cols-[minmax(0,1fr)_180px] sm:p-5">
      <div className="min-w-0">
        <input name="playerId" type="hidden" value={player.id} />
        <div className="flex flex-wrap items-center gap-2">
          <span className="text-lg font-black">
            {player.jersey === null ? "" : `#${player.jersey} `}{player.name}
          </span>
          {player.rosterStatus === "retired" ? (
            <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-black uppercase text-slate-500">
              Retired
            </span>
          ) : null}
        </div>
        <p className="mt-1 text-xs font-bold uppercase text-slate-500">{player.position ?? "Player"}</p>
        <div className="mt-1.5">
          <ParentRsvpBadge status={player.rsvpStatus} />
        </div>
      </div>
      <label className="grid gap-1 text-sm font-bold text-slate-600">
        Status
        <select
          className="h-11 min-w-0 rounded-md border border-slate-200 bg-white px-3 font-black text-vault-ink"
          name={`status_${player.id}`}
          onChange={(event) => onStatusChange(event.target.value as AttendanceStatus)}
          required
          value={status}
        >
          <option value="">Select</option>
          <option value="present">Present</option>
          <option value="absent">Absent</option>
          <option value="excused">Excused</option>
        </select>
      </label>

    </div>
  );
}

function Metric({ label, value }: { label: string; value: number }) {
  return (
    <div className="min-w-0 rounded-md bg-white px-2 py-2 text-vault-ink shadow-[0_12px_28px_rgba(17,19,24,.14)] sm:px-3">
      <div className="text-xl font-black">{value}</div>
      <div className="mt-1 truncate text-[10px] font-black uppercase text-slate-500">{label}</div>
    </div>
  );
}

function Signal({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-2 last:border-0 last:pb-0">
      <span className="font-bold text-slate-500">{label}</span>
      <span className="text-right font-black">{value}</span>
    </div>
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
