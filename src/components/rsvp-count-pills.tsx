export type RsvpCircleStatus = "going" | "noReply" | "maybe" | "notGoing";

// One visual language for RSVP everywhere: a colored circle per status with a
// crisp stroke icon — check (going), arrow (awaiting reply), question mark
// (maybe), cross (not going). Paths are 24x24 stroke icons drawn inline.
export const RSVP_CIRCLE_META: Record<
  RsvpCircleStatus,
  { label: string; circle: string; paths: string[] }
> = {
  going: {
    label: "Going",
    circle: "bg-emerald-600",
    paths: ["M5 13l4.5 4.5L19 7"]
  },
  noReply: {
    label: "No reply yet",
    circle: "bg-sky-600",
    paths: ["M5 12h13", "M13 6.5l5.5 5.5-5.5 5.5"]
  },
  maybe: {
    label: "Maybe",
    circle: "bg-amber-500",
    paths: ["M9 9.5a3 3 0 1 1 4.6 2.53c-1 .63-1.6 1.26-1.6 2.47", "M12 17.75h.01"]
  },
  notGoing: {
    label: "Not going",
    circle: "bg-vault-red",
    paths: ["M7 7l10 10", "M17 7L7 17"]
  }
};

export function RsvpStatusCircle({
  status,
  size = "h-5 w-5"
}: {
  status: RsvpCircleStatus;
  size?: string;
}) {
  const meta = RSVP_CIRCLE_META[status];
  return (
    <span
      aria-hidden="true"
      className={`grid shrink-0 place-items-center rounded-full text-white ${meta.circle} ${size}`}
    >
      <svg
        className="h-[68%] w-[68%]"
        fill="none"
        stroke="currentColor"
        strokeLinecap="round"
        strokeLinejoin="round"
        strokeWidth={3.2}
        viewBox="0 0 24 24"
      >
        {meta.paths.map((d) => (
          <path d={d} key={d} />
        ))}
      </svg>
    </span>
  );
}

// Compact player-RSVP tally — circle icons with counts, in the order a coach
// scans them: confirmed, awaiting, maybe, out. Shared across the coach
// schedule, Confirm Game Availability, practice attendance, and the parent
// portal so the RSVP summary reads the same everywhere.
export function RsvpCountPills({
  going,
  maybe,
  notGoing,
  noReply,
  className = "flex flex-wrap items-center gap-3"
}: {
  going: number;
  maybe: number;
  notGoing: number;
  noReply: number;
  className?: string;
}) {
  const entries: Array<[RsvpCircleStatus, number]> = [
    ["going", going],
    ["noReply", noReply],
    ["maybe", maybe],
    ["notGoing", notGoing]
  ];

  return (
    <div className={className}>
      {entries.map(([status, value]) => (
        <span
          className="inline-flex items-center gap-1.5"
          key={status}
          title={`${RSVP_CIRCLE_META[status].label} (player RSVP)`}
        >
          <RsvpStatusCircle status={status} />
          <span className="text-xs font-black tabular-nums text-slate-500">{value}</span>
          <span className="sr-only">{RSVP_CIRCLE_META[status].label}</span>
        </span>
      ))}
    </div>
  );
}
