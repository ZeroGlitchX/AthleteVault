"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import {
  assignRegistrationToTeam,
  promoteRegistrationToRoster,
  unassignRegistration,
  verifyGuardianRegistration,
  type RegistrationAssignmentState
} from "@/lib/actions/player-registrations";
import type { LeagueOpsPlayerRegistration } from "@/lib/dashboard";

export type RegistrationTeamOption = {
  id: string;
  name: string;
};

const initialState: RegistrationAssignmentState = {
  status: "idle",
  message: ""
};

export function RegistrationAssignment({
  candidateTeams,
  leagueId,
  registration
}: {
  candidateTeams: RegistrationTeamOption[];
  leagueId: string;
  registration: LeagueOpsPlayerRegistration;
}) {
  const [assignState, assignAction] = useActionState(
    assignRegistrationToTeam,
    initialState
  );
  const [unassignState, unassignAction] = useActionState(
    unassignRegistration,
    initialState
  );
  const [promoteState, promoteAction] = useActionState(
    promoteRegistrationToRoster,
    initialState
  );
  const [verifyState, verifyAction] = useActionState(
    verifyGuardianRegistration,
    initialState
  );

  const isRostered = Boolean(registration.assignedPlayerId);
  const isAssigned = registration.registrationStatus === "assigned";
  const isWithdrawn = registration.registrationStatus === "withdrawn";
  const hasTeams = candidateTeams.length > 0;
  const needsVerification =
    registration.source === "guardian" &&
    !registration.verifiedAt &&
    !isWithdrawn &&
    !isRostered;

  if (needsVerification) {
    return (
      <div className="grid gap-2 rounded-md border border-amber-200 bg-amber-50 p-3">
        <div className="text-xs font-black uppercase text-amber-700">
          Guardian-submitted · verification pending
        </div>
        <p className="text-sm font-bold leading-5 text-amber-800">
          A guardian registered this child from their account. Confirm the guardian
          relationship (in person or by records) before assigning to a team.
        </p>
        <form action={verifyAction}>
          <input name="leagueId" type="hidden" value={leagueId} />
          <input name="registrationId" type="hidden" value={registration.id} />
          <VerifyButton />
        </form>
        <ActionMessage state={verifyState} />
      </div>
    );
  }

  if (isRostered) {
    return (
      <div className="grid gap-2 rounded-md border border-emerald-200 bg-emerald-50 p-3">
        <div className="text-xs font-black uppercase text-emerald-700">On team roster</div>
        <p className="text-sm font-bold leading-5 text-emerald-800">
          Added to {registration.assignedTeamName ?? "the team"}. Link a guardian and
          record consent before the parent invite can be sent.
        </p>
        {registration.assignedTeamId ? (
          <a
            className="text-xs font-black uppercase text-emerald-700 underline decoration-emerald-500 underline-offset-4"
            href={`/leagues/${leagueId}/admin/privacy/roster-readiness/${registration.assignedTeamId}`}
          >
            Review roster readiness
          </a>
        ) : null}
      </div>
    );
  }

  return (
    <div className="grid gap-2 rounded-md border border-slate-200 bg-slate-50 p-3">
      <div className="text-xs font-black uppercase text-slate-500">
        {isAssigned ? "Reassign team" : "Assign to team"}
      </div>

      {registration.source === "guardian" && registration.verifiedAt ? (
        <div className="rounded-md border border-emerald-200 bg-emerald-50 px-2 py-1 text-[11px] font-black uppercase text-emerald-700">
          ✓ Guardian verified
        </div>
      ) : null}

      <form action={assignAction} className="grid gap-2">
        <input name="leagueId" type="hidden" value={leagueId} />
        <input name="registrationId" type="hidden" value={registration.id} />
        <select
          className="h-10 min-w-0 rounded-md border border-slate-200 bg-white px-3 text-sm font-bold text-vault-ink disabled:bg-slate-100 disabled:text-slate-400"
          defaultValue={registration.assignedTeamId ?? ""}
          disabled={isWithdrawn || !hasTeams}
          name="teamId"
          required
        >
          <option value="">Choose team</option>
          {candidateTeams.map((team) => (
            <option key={team.id} value={team.id}>
              {team.name}
            </option>
          ))}
        </select>
        <AssignButton
          disabled={isWithdrawn || !hasTeams}
          label={isAssigned ? "Reassign" : "Assign"}
        />
      </form>

      {isAssigned ? (
        <>
          <form action={promoteAction}>
            <input name="leagueId" type="hidden" value={leagueId} />
            <input name="registrationId" type="hidden" value={registration.id} />
            <PromoteButton />
          </form>
          <form action={unassignAction}>
            <input name="leagueId" type="hidden" value={leagueId} />
            <input name="registrationId" type="hidden" value={registration.id} />
            <UnassignButton />
          </form>
        </>
      ) : null}

      {isWithdrawn ? (
        <p className="text-xs font-bold text-slate-500">
          Withdrawn registrations cannot be assigned.
        </p>
      ) : !hasTeams ? (
        <p className="text-xs font-bold text-slate-500">
          No eligible teams exist for this season and division yet.
        </p>
      ) : null}

      <ActionMessage state={assignState} />
      <ActionMessage state={promoteState} />
      <ActionMessage state={unassignState} />
    </div>
  );
}

function AssignButton({
  disabled,
  label
}: {
  disabled: boolean;
  label: string;
}) {
  const { pending } = useFormStatus();

  return (
    <button
      className="min-h-10 rounded-md bg-vault-night px-4 text-sm font-black text-white transition hover:bg-black disabled:cursor-not-allowed disabled:bg-slate-300"
      disabled={disabled || pending}
      type="submit"
    >
      {pending ? "Saving..." : label}
    </button>
  );
}

function VerifyButton() {
  const { pending } = useFormStatus();

  return (
    <button
      className="min-h-10 w-full rounded-md bg-amber-600 px-4 text-sm font-black text-white transition hover:bg-amber-700 disabled:cursor-not-allowed disabled:bg-slate-300"
      disabled={pending}
      type="submit"
    >
      {pending ? "Verifying..." : "Verify Guardian"}
    </button>
  );
}

function PromoteButton() {
  const { pending } = useFormStatus();

  return (
    <button
      className="min-h-10 w-full rounded-md bg-vault-red px-4 text-sm font-black text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:bg-slate-300"
      disabled={pending}
      type="submit"
    >
      {pending ? "Adding..." : "Add to roster"}
    </button>
  );
}

function UnassignButton() {
  const { pending } = useFormStatus();

  return (
    <button
      className="min-h-9 w-full rounded-md border border-slate-300 bg-white px-3 text-xs font-black text-slate-600 transition hover:border-vault-red hover:text-vault-red disabled:cursor-wait disabled:opacity-60"
      disabled={pending}
      type="submit"
    >
      {pending ? "Returning..." : "Return to pool"}
    </button>
  );
}

function ActionMessage({ state }: { state: RegistrationAssignmentState }) {
  if (!state.message) {
    return null;
  }

  return (
    <p
      className={[
        "rounded-md border p-2 text-xs font-bold",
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
