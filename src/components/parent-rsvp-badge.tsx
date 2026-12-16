type ParentRsvpStatus = "going" | "maybe" | "not_going" | null;

// Read-only indicator of a parent/guardian's RSVP for an event. Shown to coaches
// alongside (never replacing) their own availability/attendance controls.
export function ParentRsvpBadge({ status }: { status: ParentRsvpStatus }) {
  const meta =
    status === "going"
      ? { label: "Going", cls: "border-emerald-200 bg-emerald-50 text-emerald-700" }
      : status === "maybe"
        ? { label: "Maybe", cls: "border-amber-200 bg-amber-50 text-amber-700" }
        : status === "not_going"
          ? { label: "No", cls: "border-red-200 bg-red-50 text-vault-red" }
          : { label: "No reply", cls: "border-slate-200 bg-slate-100 text-slate-500" };

  return (
    <span
      className={`inline-flex items-center whitespace-nowrap rounded-full border px-1.5 py-0.5 text-[10px] font-black uppercase ${meta.cls}`}
      title="Player RSVP (read-only)"
    >
      RSVP · {meta.label}
    </span>
  );
}
