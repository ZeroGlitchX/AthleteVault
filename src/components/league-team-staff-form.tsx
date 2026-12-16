"use client";

import { useActionState } from "react";
import { APP_TIME_ZONE } from "@/lib/datetime";
import { useFormStatus } from "react-dom";
import {
  assignLeagueTeamStaff,
  queueLeagueTeamStaffInvite,
  removeLeagueTeamStaff,
  revokeLeagueTeamStaffInvite,
  type LeagueStaffState
} from "@/lib/actions/league-staff";
import type {
  LeagueOpsStaffCandidate,
  LeagueOpsTeamStaff,
  LeagueOpsTeamStaffInvite
} from "@/lib/dashboard";

const initialState: LeagueStaffState = {
  status: "idle",
  message: ""
};

export function LeagueTeamStaffForm({
  candidates,
  disabled,
  leagueId,
  staff,
  staffInvites,
  teamId
}: {
  candidates: LeagueOpsStaffCandidate[];
  disabled: boolean;
  leagueId: string;
  staff: LeagueOpsTeamStaff[];
  staffInvites: LeagueOpsTeamStaffInvite[];
  teamId: string;
}) {
  const [assignState, assignAction] = useActionState(
    assignLeagueTeamStaff,
    initialState
  );
  const [inviteState, inviteAction] = useActionState(
    queueLeagueTeamStaffInvite,
    initialState
  );

  return (
    <div className="grid gap-3 border-t border-slate-200 p-3">
      <div className="grid gap-2">
        {staff.length ? (
          staff.map((member) => (
            <StaffRow
              key={member.userId}
              leagueId={leagueId}
              member={member}
              teamId={teamId}
            />
          ))
        ) : (
          <p className="text-sm font-bold text-slate-500">
            No coaching staff assigned.
          </p>
        )}
      </div>

      {staffInvites.length ? (
        <div className="grid gap-2 border-t border-slate-200 pt-3">
          <div className="text-xs font-black uppercase text-slate-500">
            Queued invitations
          </div>
          {staffInvites.map((invite) => (
            <InviteRow
              key={invite.id}
              invite={invite}
              leagueId={leagueId}
            />
          ))}
        </div>
      ) : null}

      <form action={assignAction} className="grid gap-3 border-t border-slate-200 pt-3">
        <input name="leagueId" type="hidden" value={leagueId} />
        <input name="teamId" type="hidden" value={teamId} />
        <label className="grid gap-1 text-xs font-black uppercase text-slate-500">
          Adult account
          <select
            className="h-10 min-w-0 rounded-md border border-slate-200 bg-white px-3 text-sm font-bold normal-case text-vault-ink disabled:bg-slate-100 disabled:text-slate-400"
            disabled={disabled || !candidates.length}
            name="staffUserId"
            required
          >
            <option value="">Choose account</option>
            {candidates.map((candidate) => (
              <option key={candidate.id} value={candidate.id}>
                {candidate.name} · {candidate.email}
              </option>
            ))}
          </select>
        </label>
        <label className="grid gap-1 text-xs font-black uppercase text-slate-500">
          Team role
          <select
            className="h-10 rounded-md border border-slate-200 bg-white px-3 text-sm font-bold normal-case text-vault-ink disabled:bg-slate-100 disabled:text-slate-400"
            disabled={disabled}
            defaultValue="team_head_coach"
            name="role"
          >
            <option value="team_head_coach">Head coach</option>
            <option value="team_assistant_coach">Assistant coach</option>
          </select>
        </label>
        <ActionMessage state={assignState} />
        <AssignButton disabled={disabled || !candidates.length} />
      </form>

      <form action={inviteAction} className="grid gap-3 border-t border-slate-200 pt-3">
        <input name="leagueId" type="hidden" value={leagueId} />
        <input name="teamId" type="hidden" value={teamId} />
        <div className="grid gap-3 sm:grid-cols-2">
          <label className="grid gap-1 text-xs font-black uppercase text-slate-500">
            Invitee name
            <input
              className="h-10 min-w-0 rounded-md border border-slate-200 bg-white px-3 text-sm font-bold normal-case text-vault-ink placeholder:text-slate-400 disabled:bg-slate-100"
              disabled={disabled}
              name="inviteeName"
              placeholder="Coach name"
            />
          </label>
          <label className="grid gap-1 text-xs font-black uppercase text-slate-500">
            Invitee email
            <input
              className="h-10 min-w-0 rounded-md border border-slate-200 bg-white px-3 text-sm font-bold normal-case text-vault-ink placeholder:text-slate-400 disabled:bg-slate-100"
              disabled={disabled}
              name="inviteeEmail"
              placeholder="coach@example.com"
              required
              type="email"
            />
          </label>
        </div>
        <label className="grid gap-1 text-xs font-black uppercase text-slate-500">
          Team role
          <select
            className="h-10 rounded-md border border-slate-200 bg-white px-3 text-sm font-bold normal-case text-vault-ink disabled:bg-slate-100 disabled:text-slate-400"
            disabled={disabled}
            defaultValue="team_assistant_coach"
            name="role"
          >
            <option value="team_head_coach">Head coach</option>
            <option value="team_assistant_coach">Assistant coach</option>
          </select>
        </label>
        <ActionMessage state={inviteState} />
        {inviteState.invitePath ? (
          <div className="rounded-md border border-emerald-200 bg-emerald-50 p-3">
            <div className="text-xs font-black uppercase text-emerald-700">
              Secure staff invitation link
            </div>
            <a
              className="mt-2 block break-all text-sm font-black text-vault-ink underline decoration-vault-red underline-offset-4"
              href={inviteState.invitePath}
            >
              {inviteState.invitePath}
            </a>
            <p className="mt-2 text-xs font-bold leading-5 text-slate-600">
              Send this link only to the invited coach. The signed-in email must match
              the invitation.
            </p>
          </div>
        ) : null}
        <InviteButton disabled={disabled} />
      </form>

      <p className="text-xs font-bold leading-5 text-slate-500">
        Existing adult accounts can be assigned immediately. Email invitations are
        queued for identity delivery and can be revoked before acceptance.
      </p>
    </div>
  );
}

function StaffRow({
  leagueId,
  member,
  teamId
}: {
  leagueId: string;
  member: LeagueOpsTeamStaff;
  teamId: string;
}) {
  const [state, action] = useActionState(removeLeagueTeamStaff, initialState);

  return (
    <div className="rounded-md border border-slate-200 bg-white p-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="font-black">{member.name}</div>
          <div className="mt-1 break-all text-xs font-bold text-slate-500">
            {member.email}
          </div>
          <div className="mt-2 text-xs font-black uppercase text-vault-red">
            {member.role === "team_head_coach" ? "Head coach" : "Assistant coach"}
          </div>
        </div>
        <form action={action}>
          <input name="leagueId" type="hidden" value={leagueId} />
          <input name="teamId" type="hidden" value={teamId} />
          <input name="staffUserId" type="hidden" value={member.userId} />
          <RemoveButton />
        </form>
      </div>
      <ActionMessage state={state} />
    </div>
  );
}

function InviteRow({
  invite,
  leagueId
}: {
  invite: LeagueOpsTeamStaffInvite;
  leagueId: string;
}) {
  const [state, action] = useActionState(
    revokeLeagueTeamStaffInvite,
    initialState
  );
  const expiresAt = new Intl.DateTimeFormat("en", {
    month: "short",
    day: "numeric",
    timeZone: APP_TIME_ZONE
  }).format(new Date(invite.expiresAt));

  return (
    <div className="rounded-md border border-amber-200 bg-amber-50 p-3">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div className="min-w-0">
          <div className="font-black">
            {invite.inviteeName || invite.inviteeEmail}
          </div>
          <div className="mt-1 break-all text-xs font-bold text-slate-600">
            {invite.inviteeEmail}
          </div>
          <div className="mt-2 text-xs font-black uppercase text-amber-700">
            {invite.role === "team_head_coach" ? "Head coach" : "Assistant coach"} ·{" "}
            {invite.status} · expires {expiresAt}
          </div>
          {invite.invitedByName ? (
            <div className="mt-1 text-xs font-bold text-slate-500">
              Queued by {invite.invitedByName}
            </div>
          ) : null}
        </div>
        <form action={action}>
          <input name="leagueId" type="hidden" value={leagueId} />
          <input name="inviteId" type="hidden" value={invite.id} />
          <RevokeInviteButton />
        </form>
      </div>
      <ActionMessage state={state} />
    </div>
  );
}

function AssignButton({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();

  return (
    <button
      className="min-h-10 rounded-md bg-vault-night px-4 text-sm font-black text-white transition hover:bg-black disabled:cursor-not-allowed disabled:bg-slate-300"
      disabled={disabled || pending}
      type="submit"
    >
      {pending ? "Saving..." : "Assign Staff"}
    </button>
  );
}

function InviteButton({ disabled }: { disabled: boolean }) {
  const { pending } = useFormStatus();

  return (
    <button
      className="min-h-10 rounded-md bg-vault-red px-4 text-sm font-black text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:bg-slate-300"
      disabled={disabled || pending}
      type="submit"
    >
      {pending ? "Queueing..." : "Queue Staff Invite"}
    </button>
  );
}

function RemoveButton() {
  const { pending } = useFormStatus();

  return (
    <button
      className="min-h-9 rounded-md border border-red-100 bg-red-50 px-3 text-xs font-black text-vault-red transition hover:border-vault-red hover:bg-white disabled:cursor-wait disabled:opacity-60"
      disabled={pending}
      type="submit"
    >
      {pending ? "Removing..." : "Remove"}
    </button>
  );
}

function RevokeInviteButton() {
  const { pending } = useFormStatus();

  return (
    <button
      className="min-h-9 rounded-md border border-amber-300 bg-white px-3 text-xs font-black text-amber-800 shadow-sm transition hover:border-amber-600 disabled:cursor-wait disabled:opacity-60"
      disabled={pending}
      type="submit"
    >
      {pending ? "Revoking..." : "Revoke"}
    </button>
  );
}

function ActionMessage({ state }: { state: LeagueStaffState }) {
  if (!state.message) {
    return null;
  }

  return (
    <p
      className={[
        "mt-2 rounded-md border p-3 text-sm font-bold",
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
