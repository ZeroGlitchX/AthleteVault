"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import {
  archiveSeasonTeams,
  createLeagueDivision,
  createLeagueSeason,
  resolveSeasonRegistrations,
  updateLeagueDivision,
  updateLeagueSeason,
  type LeagueStructureState
} from "@/lib/actions/league-structure";
import type { LeagueOpsDivision, LeagueOpsSeason } from "@/lib/dashboard";

const initialState: LeagueStructureState = {
  status: "idle",
  message: ""
};

export function LeagueStructureManagement({
  divisions,
  leagueId,
  seasons
}: {
  divisions: LeagueOpsDivision[];
  leagueId: string;
  seasons: LeagueOpsSeason[];
}) {
  const availableSeasons = seasons.filter((season) => season.status === "open");
  // Archived seasons are reference material, not working state — they render in
  // their own informational section below instead of cluttering Season Management.
  const workingSeasons = seasons.filter((season) => season.status !== "archived");
  const archivedSeasons = seasons.filter((season) => season.status === "archived");

  return (
    <section className="grid min-w-0 gap-6 xl:grid-cols-2">
      <details className="group min-w-0 overflow-hidden rounded-panel border border-slate-200 bg-white shadow-sm transition open:border-vault-red/40 open:shadow-md">
        <summary className="cursor-pointer list-none p-5 transition hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-2xl font-black">Season Management</h2>
              <p className="mt-1 text-sm font-bold text-slate-500">
                Create, close, and archive league seasons
              </p>
            </div>
            <span
              aria-hidden="true"
              className="shrink-0 text-2xl font-black leading-none text-vault-night transition group-open:rotate-90"
            >
              ›
            </span>
          </div>
        </summary>
        <div className="border-t border-slate-200 px-5 pb-5">
          <CreateSeasonForm leagueId={leagueId} />
          <div className="mt-5 grid gap-3 border-t border-slate-200 pt-5">
            {workingSeasons.length ? (
              workingSeasons.map((season) => (
                <SeasonEditor key={season.id} leagueId={leagueId} season={season} />
              ))
            ) : (
              <p className="text-sm font-bold text-slate-500">No seasons configured.</p>
            )}
          </div>
        </div>
      </details>

      <details className="group min-w-0 overflow-hidden rounded-panel border border-slate-200 bg-white shadow-sm transition open:border-vault-red/40 open:shadow-md">
        <summary className="cursor-pointer list-none p-5 transition hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
          <div className="flex items-start justify-between gap-3">
            <div className="min-w-0">
              <h2 className="text-2xl font-black">Division Management</h2>
              <p className="mt-1 text-sm font-bold text-slate-500">
                Maintain season-specific competition groups
              </p>
            </div>
            <span
              aria-hidden="true"
              className="shrink-0 text-2xl font-black leading-none text-vault-night transition group-open:rotate-90"
            >
              ›
            </span>
          </div>
        </summary>
        <div className="border-t border-slate-200 px-5 pb-5">
          <CreateDivisionForm
            availableSeasons={availableSeasons}
            leagueId={leagueId}
          />
          <div className="mt-5 grid gap-3 border-t border-slate-200 pt-5">
            {divisions.length ? (
              divisions.map((division) => (
                <DivisionEditor
                  division={division}
                  key={division.id}
                  leagueId={leagueId}
                />
              ))
            ) : (
              <p className="text-sm font-bold text-slate-500">No divisions configured.</p>
            )}
          </div>
        </div>
      </details>

      {archivedSeasons.length ? (
        <details className="group min-w-0 overflow-hidden rounded-panel border border-slate-200 bg-white shadow-sm transition open:border-vault-red/40 open:shadow-md xl:col-span-2">
          <summary className="cursor-pointer list-none p-5 transition hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
            <div className="flex items-start justify-between gap-3">
              <div className="min-w-0">
                <h2 className="text-2xl font-black text-slate-500">Archived Seasons</h2>
                <p className="mt-1 text-sm font-bold text-slate-500">
                  Filed for reference — {archivedSeasons.length} season
                  {archivedSeasons.length === 1 ? "" : "s"} kept out of day-to-day management
                </p>
              </div>
              <span
                aria-hidden="true"
                className="shrink-0 text-2xl font-black leading-none text-vault-night transition group-open:rotate-90"
              >
                ›
              </span>
            </div>
          </summary>
          <div className="grid gap-3 border-t border-slate-200 p-5">
            {archivedSeasons.map((season) => (
              <ArchivedSeasonCard key={season.id} leagueId={leagueId} season={season} />
            ))}
          </div>
        </details>
      ) : null}
    </section>
  );
}

// Read-only card for an archived season. Restoring re-files it as "closed" —
// records stay intact and nothing reopens (registration and new events remain
// blocked) until an admin deliberately changes the status afterward.
function ArchivedSeasonCard({
  leagueId,
  season
}: {
  leagueId: string;
  season: LeagueOpsSeason;
}) {
  const [state, action] = useActionState(updateLeagueSeason, initialState);

  return (
    <div className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 bg-slate-50 p-3">
      <div className="min-w-0">
        <div className="font-black text-slate-600">{season.name}</div>
        <div className="mt-1 text-xs font-bold text-slate-500">
          {season.divisionCount} divisions · {season.teamCount} teams · records retained
        </div>
        <ActionMessage state={state} />
      </div>
      <form action={action}>
        <input name="leagueId" type="hidden" value={leagueId} />
        <input name="seasonId" type="hidden" value={season.id} />
        <input name="name" type="hidden" value={season.name} />
        <input name="startsOn" type="hidden" value={season.startsOn ?? ""} />
        <input name="endsOn" type="hidden" value={season.endsOn ?? ""} />
        <input name="status" type="hidden" value="closed" />
        <RestoreButton />
      </form>
    </div>
  );
}

function RestoreButton() {
  const { pending } = useFormStatus();

  return (
    <button
      className="min-h-10 rounded-md border border-slate-200 bg-white px-4 text-sm font-black text-slate-600 transition hover:border-vault-red hover:text-vault-red disabled:cursor-wait disabled:opacity-60"
      disabled={pending}
      type="submit"
    >
      {pending ? "Restoring..." : "Restore Season"}
    </button>
  );
}

function CreateSeasonForm({ leagueId }: { leagueId: string }) {
  const [state, action] = useActionState(createLeagueSeason, initialState);

  return (
    <form action={action} className="mt-5 grid gap-3 rounded-md bg-slate-50 p-4">
      <input name="leagueId" type="hidden" value={leagueId} />
      <label className="grid gap-1 text-sm font-black text-slate-600">
        Season name
        <input
          className="h-10 rounded-md border border-slate-200 bg-white px-3 font-bold text-vault-ink"
          maxLength={60}
          name="name"
          placeholder="Winter 2027"
          required
        />
      </label>
      <div className="grid gap-3 sm:grid-cols-2">
        <DateInput label="Starts" name="startsOn" />
        <DateInput label="Ends" name="endsOn" />
      </div>
      {/* New seasons are simply open — scheduling readiness is expressed by the
          events and registration window, not a separate lifecycle stage. */}
      <input name="status" type="hidden" value="open" />
      <ActionMessage state={state} />
      <SubmitButton idleLabel="Create Season" pendingLabel="Creating..." />
    </form>
  );
}

function SeasonEditor({
  leagueId,
  season
}: {
  leagueId: string;
  season: LeagueOpsSeason;
}) {
  const [state, action] = useActionState(updateLeagueSeason, initialState);

  return (
    <details className="rounded-md border border-slate-200 bg-slate-50">
      <summary className="cursor-pointer list-none p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="font-black">{season.name}</div>
            <div className="mt-1 text-xs font-bold text-slate-500">
              {season.divisionCount} divisions · {season.teamCount} teams
            </div>
          </div>
          <Status status={season.status} />
        </div>
      </summary>
      <form action={action} className="grid gap-3 border-t border-slate-200 p-3">
        <input name="leagueId" type="hidden" value={leagueId} />
        <input name="seasonId" type="hidden" value={season.id} />
        <label className="grid gap-1 text-xs font-black uppercase text-slate-500">
          Name
          <input
            className="h-10 rounded-md border border-slate-200 bg-white px-3 text-sm font-bold normal-case text-vault-ink"
            defaultValue={season.name}
            maxLength={60}
            name="name"
            required
          />
        </label>
        <div className="grid gap-3 sm:grid-cols-2">
          <DateInput defaultValue={season.startsOn ?? ""} label="Starts" name="startsOn" />
          <DateInput defaultValue={season.endsOn ?? ""} label="Ends" name="endsOn" />
        </div>
        <label className="grid gap-1 text-xs font-black uppercase text-slate-500">
          Status
          <select
            className="h-10 rounded-md border border-slate-200 bg-white px-3 text-sm font-bold normal-case text-vault-ink"
            defaultValue={season.status}
            name="status"
          >
            <option value="open">Open</option>
            <option value="closed">Closed</option>
            <option value="archived">Archived</option>
          </select>
        </label>
        <p className="text-xs font-bold leading-5 text-slate-500">
          Closed seasons retain history but stop new registrations and events. Archiving
          requires every team to be archived and future events cleared. Preseason,
          regular-season, and postseason context is set per game when scheduling.
        </p>
        <ActionMessage state={state} />
        <SubmitButton idleLabel="Save Season" pendingLabel="Saving..." />
      </form>
      {season.status === "closed" ? (
        <SeasonWindDown leagueId={leagueId} season={season} />
      ) : null}
    </details>
  );
}

// Archive-readiness checklist for a closed season. Each remaining blocker gets a
// direct action: teams can be bulk-archived (once no future events remain — those
// stay manual because they can involve opponent teams), and leftover pool
// registrations can be marked not placed in one click.
function SeasonWindDown({
  leagueId,
  season
}: {
  leagueId: string;
  season: LeagueOpsSeason;
}) {
  const [teamsState, teamsAction] = useActionState(archiveSeasonTeams, initialState);
  const [regState, regAction] = useActionState(resolveSeasonRegistrations, initialState);
  const teams = season.unarchivedTeamCount ?? 0;
  const events = season.futureEventCount ?? 0;
  const registrations = season.openRegistrationCount ?? 0;
  const ready = teams === 0 && events === 0 && registrations === 0;

  return (
    <div className="grid gap-2 border-t border-slate-200 bg-white p-3">
      <div className="text-[10px] font-black uppercase tracking-wide text-slate-400">
        Archive readiness
      </div>
      {ready ? (
        <p className="text-xs font-bold text-emerald-700">
          Ready to archive — set the status to Archived and save.
        </p>
      ) : (
        <div className="grid gap-2">
          {events > 0 ? (
            <WindDownRow
              label={`${events} future event${events === 1 ? "" : "s"} still scheduled`}
            >
              <a
                className="min-h-8 rounded-md border border-slate-300 bg-white px-3 text-xs font-black leading-8 text-slate-600 transition hover:border-vault-red hover:text-vault-red"
                href={`/leagues/${leagueId}/admin/schedule`}
              >
                Resolve in Schedule
              </a>
            </WindDownRow>
          ) : null}
          {teams > 0 ? (
            <WindDownRow label={`${teams} team${teams === 1 ? "" : "s"} still active`}>
              <form action={teamsAction}>
                <input name="leagueId" type="hidden" value={leagueId} />
                <input name="seasonId" type="hidden" value={season.id} />
                <WindDownButton
                  disabled={events > 0}
                  idleLabel="Archive All Teams"
                  pendingLabel="Archiving..."
                  title={events > 0 ? "Resolve future events first" : undefined}
                />
              </form>
            </WindDownRow>
          ) : null}
          {registrations > 0 ? (
            <WindDownRow
              label={`${registrations} open registration${registrations === 1 ? "" : "s"} in the pool`}
            >
              <form action={regAction}>
                <input name="leagueId" type="hidden" value={leagueId} />
                <input name="seasonId" type="hidden" value={season.id} />
                <WindDownButton idleLabel="Mark Not Placed" pendingLabel="Resolving..." />
              </form>
            </WindDownRow>
          ) : null}
        </div>
      )}
      <ActionMessage state={teamsState.status !== "idle" ? teamsState : regState} />
    </div>
  );
}

function WindDownRow({
  children,
  label
}: {
  children: React.ReactNode;
  label: string;
}) {
  return (
    <div className="flex flex-wrap items-center justify-between gap-2 rounded-md border border-slate-200 bg-slate-50 px-3 py-2">
      <span className="text-xs font-bold text-slate-600">{label}</span>
      {children}
    </div>
  );
}

function WindDownButton({
  disabled,
  idleLabel,
  pendingLabel,
  title
}: {
  disabled?: boolean;
  idleLabel: string;
  pendingLabel: string;
  title?: string;
}) {
  const { pending } = useFormStatus();

  return (
    <button
      className="min-h-8 rounded-md bg-vault-night px-3 text-xs font-black text-white transition hover:bg-black disabled:cursor-not-allowed disabled:opacity-50"
      disabled={disabled || pending}
      title={title}
      type="submit"
    >
      {pending ? pendingLabel : idleLabel}
    </button>
  );
}

function CreateDivisionForm({
  availableSeasons,
  leagueId
}: {
  availableSeasons: LeagueOpsSeason[];
  leagueId: string;
}) {
  const [state, action] = useActionState(createLeagueDivision, initialState);

  return (
    <form action={action} className="mt-5 grid gap-3 rounded-md bg-slate-50 p-4">
      <input name="leagueId" type="hidden" value={leagueId} />
      <label className="grid gap-1 text-sm font-black text-slate-600">
        Season
        <select
          className="h-10 rounded-md border border-slate-200 bg-white px-3 font-bold text-vault-ink"
          disabled={!availableSeasons.length}
          name="seasonId"
          required
        >
          <option value="">Choose season</option>
          {availableSeasons.map((season) => (
            <option key={season.id} value={season.id}>
              {season.name}
            </option>
          ))}
        </select>
      </label>
      <label className="grid gap-1 text-sm font-black text-slate-600">
        Division name
        <input
          className="h-10 rounded-md border border-slate-200 bg-white px-3 font-bold text-vault-ink"
          disabled={!availableSeasons.length}
          maxLength={50}
          name="name"
          placeholder="7th Grade Girls"
          required
        />
      </label>
      <ActionMessage state={state} />
      <SubmitButton
        disabled={!availableSeasons.length}
        idleLabel="Create Division"
        pendingLabel="Creating..."
      />
    </form>
  );
}

function DivisionEditor({
  division,
  leagueId
}: {
  division: LeagueOpsDivision;
  leagueId: string;
}) {
  const [state, action] = useActionState(updateLeagueDivision, initialState);

  return (
    <details className="rounded-md border border-slate-200 bg-slate-50">
      <summary className="cursor-pointer list-none p-3">
        <div className="flex flex-wrap items-center justify-between gap-2">
          <div>
            <div className="font-black">{division.name}</div>
            <div className="mt-1 text-xs font-bold text-slate-500">
              {division.seasonName} · {division.teamCount} teams
            </div>
          </div>
          <Status status={division.status} />
        </div>
      </summary>
      <form action={action} className="grid gap-3 border-t border-slate-200 p-3">
        <input name="leagueId" type="hidden" value={leagueId} />
        <input name="divisionId" type="hidden" value={division.id} />
        <input name="seasonId" type="hidden" value={division.seasonId} />
        <label className="grid gap-1 text-xs font-black uppercase text-slate-500">
          Name
          <input
            className="h-10 rounded-md border border-slate-200 bg-white px-3 text-sm font-bold normal-case text-vault-ink"
            defaultValue={division.name}
            maxLength={50}
            name="name"
            required
          />
        </label>
        <label className="grid gap-1 text-xs font-black uppercase text-slate-500">
          Status
          <select
            className="h-10 rounded-md border border-slate-200 bg-white px-3 text-sm font-bold normal-case text-vault-ink"
            defaultValue={division.status}
            name="status"
          >
            <option value="active">Active</option>
            <option value="archived">Archived</option>
          </select>
        </label>
        <p className="text-xs font-bold leading-5 text-slate-500">
          Archiving requires every team in this division to be archived or moved.
        </p>
        <ActionMessage state={state} />
        <SubmitButton idleLabel="Save Division" pendingLabel="Saving..." />
      </form>
    </details>
  );
}

function DateInput({
  defaultValue,
  label,
  name
}: {
  defaultValue?: string;
  label: string;
  name: string;
}) {
  return (
    <label className="grid min-w-0 gap-1 text-xs font-black uppercase text-slate-500">
      {label}
      <input
        className="h-10 min-w-0 rounded-md border border-slate-200 bg-white px-3 text-sm font-bold normal-case text-vault-ink"
        defaultValue={defaultValue}
        name={name}
        type="date"
      />
    </label>
  );
}

function ActionMessage({ state }: { state: LeagueStructureState }) {
  if (!state.message) {
    return null;
  }

  return (
    <p
      className={[
        "rounded-md border p-3 text-sm font-bold",
        state.status === "success"
          ? "border-emerald-200 bg-emerald-50 text-emerald-700"
          : "border-red-200 bg-red-50 text-vault-red"
      ].join(" ")}
      role="status"
    >
      {state.message}
    </p>
  );
}

function SubmitButton({
  disabled = false,
  idleLabel,
  pendingLabel
}: {
  disabled?: boolean;
  idleLabel: string;
  pendingLabel: string;
}) {
  const { pending } = useFormStatus();

  return (
    <button
      className="min-h-10 rounded-md bg-vault-night px-4 text-sm font-black text-white transition hover:bg-black disabled:cursor-not-allowed disabled:bg-slate-300"
      disabled={disabled || pending}
      type="submit"
    >
      {pending ? pendingLabel : idleLabel}
    </button>
  );
}

function Status({ status }: { status: string }) {
  const style =
    status === "active" || status === "open"
      ? "bg-emerald-50 text-emerald-700"
      : status === "closed"
        ? "bg-amber-50 text-amber-700"
        : "bg-slate-200 text-slate-600";

  return (
    <span className={`rounded-full px-2 py-1 text-xs font-black uppercase ${style}`}>
      {status}
    </span>
  );
}

