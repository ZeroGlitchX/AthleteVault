"use client";

import { useActionState } from "react";
import { useFormStatus } from "react-dom";
import {
  startEntitlementCheckout,
  type EntitlementCheckoutState
} from "@/lib/actions/billing";

const initialState: EntitlementCheckoutState = { status: "idle", message: "" };

export function EntitlementCheckoutButton({
  leagueId,
  kind,
  blocks,
  label,
  variant = "primary"
}: {
  leagueId: string;
  kind: "renewal" | "add_blocks";
  blocks: number;
  label: string;
  variant?: "primary" | "secondary";
}) {
  const [state, action] = useActionState(startEntitlementCheckout, initialState);

  return (
    <form action={action} className="inline-grid gap-1.5">
      <input name="leagueId" type="hidden" value={leagueId} />
      <input name="kind" type="hidden" value={kind} />
      <input name="blocks" type="hidden" value={blocks} />
      <SubmitButton label={label} variant={variant} />
      {state.status === "error" ? (
        <p className="text-xs font-bold text-vault-red" role="status">
          {state.message}
        </p>
      ) : null}
    </form>
  );
}

function SubmitButton({
  label,
  variant
}: {
  label: string;
  variant: "primary" | "secondary";
}) {
  const { pending } = useFormStatus();
  const styles =
    variant === "primary"
      ? "bg-vault-red text-white shadow-[0_10px_24px_rgba(187,23,30,.25)] hover:bg-red-700"
      : "border border-slate-200 bg-white text-vault-ink hover:border-vault-red hover:text-vault-red";
  return (
    <button
      className={`inline-flex min-h-10 items-center justify-center rounded-md px-4 text-xs font-black uppercase tracking-wide transition disabled:cursor-wait disabled:opacity-60 ${styles}`}
      disabled={pending}
      type="submit"
    >
      {pending ? "Opening Checkout..." : label}
    </button>
  );
}
