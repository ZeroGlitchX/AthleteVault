"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import {
  deleteUserAccount,
  detachUserCoaching,
  detachUserParentGuardian,
  type UserCleanupState
} from "@/lib/actions/platform-admin";
import type { PlatformGuardianChild } from "@/lib/platform-admin";

const initialState: UserCleanupState = { status: "idle", message: "" };

export function UserCleanupPanel({
  userId,
  email,
  isProtected,
  isPlatformSuperAdmin,
  guardianChildren,
  coachingCount,
  parentCount,
  contentBlockerCount
}: {
  userId: string;
  email: string;
  isProtected: boolean;
  isPlatformSuperAdmin: boolean;
  guardianChildren: PlatformGuardianChild[];
  coachingCount: number;
  parentCount: number;
  contentBlockerCount: number;
}) {
  const [coachState, coachAction] = useActionState(detachUserCoaching, initialState);
  const [guardianState, guardianAction] = useActionState(
    detachUserParentGuardian,
    initialState
  );
  const [deleteState, deleteAction] = useActionState(deleteUserAccount, initialState);

  if (isProtected) {
    return (
      <p className="mt-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-xs font-bold text-amber-900">
        Protected emergency account — cannot be deleted and its super-admin role cannot be
        revoked. The display name can still be changed.
      </p>
    );
  }

  const hasGuardian = guardianChildren.length > 0 || parentCount > 0;
  const blockers: string[] = [];
  if (isPlatformSuperAdmin) blockers.push("revoke platform super-admin");
  if (guardianChildren.length) blockers.push(`${guardianChildren.length} guardian link(s)`);
  if (contentBlockerCount) blockers.push(`${contentBlockerCount} authored record(s)`);
  const deletable = blockers.length === 0;

  return (
    <details className="group/cleanup mt-4">
      <summary className="relative flex min-h-11 cursor-pointer list-none items-center justify-center rounded-md border border-red-200 bg-white px-9 text-xs font-black uppercase tracking-wide text-vault-red shadow-sm transition hover:border-vault-red hover:bg-red-50 hover:shadow active:translate-y-px [&::-webkit-details-marker]:hidden">
        Cleanup &amp; delete account
        <span
          aria-hidden="true"
          className="absolute right-3 text-lg font-black leading-none text-vault-red transition group-open/cleanup:rotate-90"
        >
          ›
        </span>
      </summary>
      <div className="mt-3 grid gap-3 rounded-md border border-red-100 bg-red-50/40 p-3">
        <div className="grid gap-1 text-xs font-bold text-slate-600">
          <div>
            Guardian of:{" "}
            {guardianChildren.length
              ? guardianChildren.map((child) => child.name).join(", ")
              : "—"}
          </div>
          <div>
            Coaching assignments: {coachingCount} · Parent memberships: {parentCount}
          </div>
          {contentBlockerCount ? (
            <div className="text-vault-red">
              Authored content/requests: {contentBlockerCount} (must be reassigned/removed
              before deletion)
            </div>
          ) : null}
        </div>

        <div className="flex flex-wrap gap-2">
          <form action={coachAction}>
            <input name="targetUserId" type="hidden" value={userId} />
            <DetachButton disabled={coachingCount === 0} label="Detach coaching" />
          </form>
          <form action={guardianAction}>
            <input name="targetUserId" type="hidden" value={userId} />
            <DetachButton disabled={!hasGuardian} label="Detach parent/guardian" />
          </form>
        </div>
        <Message state={coachState} />
        <Message state={guardianState} />

        <form action={deleteAction} className="grid gap-2 border-t border-red-100 pt-3">
          <input name="targetUserId" type="hidden" value={userId} />
          {deletable ? (
            <>
              <label className="grid gap-1 text-xs font-black uppercase text-slate-500">
                Type the email to confirm permanent deletion
                <input
                  className="h-10 rounded-md border border-slate-300 bg-white px-3 text-sm font-bold normal-case text-vault-ink"
                  name="confirmEmail"
                  placeholder={email}
                  required
                />
              </label>
              <DeleteButton />
            </>
          ) : (
            <p className="text-xs font-bold text-slate-600">
              Cannot delete yet — resolve first: {blockers.join("; ")}.
            </p>
          )}
          <Message state={deleteState} />
        </form>
      </div>
    </details>
  );
}

function DetachButton({ disabled, label }: { disabled: boolean; label: string }) {
  const { pending } = useFormStatus();

  return (
    <button
      className="min-h-9 rounded-md border border-slate-300 bg-white px-3 text-xs font-black text-slate-700 transition hover:border-vault-red hover:text-vault-red disabled:cursor-not-allowed disabled:opacity-50"
      disabled={disabled || pending}
      type="submit"
    >
      {pending ? "Working..." : label}
    </button>
  );
}

function DeleteButton() {
  const { pending } = useFormStatus();

  return (
    <button
      className="min-h-10 rounded-md bg-vault-red px-4 text-sm font-black text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:bg-slate-300"
      disabled={pending}
      type="submit"
    >
      {pending ? "Deleting..." : "Delete Account Permanently"}
    </button>
  );
}

function Message({ state }: { state: UserCleanupState }) {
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
