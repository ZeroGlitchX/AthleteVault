// Single source of truth for the league's display + storage-anchor timezone.
// Centralized so the write-side (games/practices stored via `at time zone`) and
// every read-side formatter reference one value and can never drift apart.
// Future: derive this per organization/team and thread it through here — at that
// point this becomes a lookup instead of a constant, and call sites don't change.
export const APP_TIME_ZONE = "America/Chicago";

// Reference "now" for age and relative-date math. Centralized so frozen dev
// dates don't get hardcoded into individual components. Callers are server
// components, so this resolves once per render with no hydration concern.
export function getReferenceDate(): Date {
  return new Date();
}
