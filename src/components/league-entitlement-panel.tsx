import Link from "next/link";
import type { LeagueEntitlement } from "@/lib/entitlement";
import { EntitlementCheckoutButton } from "@/components/entitlement-checkout-button";

// Server-rendered entitlement surfaces for League Ops (entitlement plan §7):
// a usage/renewal card on the admin home, a grace banner, and the locked
// screen that replaces admin pages when the subscription has fully lapsed.

export function EntitlementBanner({
  entitlement,
  leagueId
}: {
  entitlement: LeagueEntitlement;
  leagueId: string;
}) {
  if (entitlement.state === "grace") {
    return (
      <div className="rounded-panel border border-amber-300 bg-amber-50 p-4 text-sm font-bold leading-6 text-amber-900">
        Your subscription ended{" "}
        {entitlement.paidThrough ? formatDate(entitlement.paidThrough) : "recently"} — you keep
        full access through the end of the current season. Renew to keep access after it ends.
        <div className="mt-3">
          <EntitlementCheckoutButton
            blocks={renewalBlocks(entitlement)}
            kind="renewal"
            label={`Renew now — ${renewalBlocks(entitlement)} block${renewalBlocks(entitlement) === 1 ? "" : "s"} · $${renewalBlocks(entitlement) * 300}/yr`}
            leagueId={leagueId}
          />
        </div>
      </div>
    );
  }
  if (entitlement.state !== "exempt" && entitlement.atCapacity) {
    return (
      <div className="rounded-panel border border-amber-300 bg-amber-50 p-4 text-sm font-bold leading-6 text-amber-900">
        {entitlement.leagueName} is at its player capacity ({entitlement.activePlayers} of{" "}
        {entitlement.capacity} rostered). Existing players are unaffected — add a block to
        keep rostering new ones.
        <div className="mt-3">
          <EntitlementCheckoutButton
            blocks={1}
            kind="add_blocks"
            label="Add a block — $300/yr"
            leagueId={leagueId}
          />
        </div>
      </div>
    );
  }
  return null;
}

export function EntitlementCard({
  entitlement,
  leagueId
}: {
  entitlement: LeagueEntitlement;
  leagueId: string;
}) {
  if (entitlement.state === "exempt") {
    return (
      <article className="rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
        <div className="text-xs font-black uppercase text-vault-red">Subscription</div>
        <h3 className="mt-1 text-xl font-black">Design partner — comped</h3>
        <p className="mt-2 text-sm font-bold leading-6 text-slate-500">
          This league runs free of charge with no roster capacity limits.
        </p>
      </article>
    );
  }

  const used = entitlement.activePlayers;
  const pct = Math.min(100, Math.round((used / entitlement.capacity) * 100));
  const nearCapacity = used >= entitlement.capacity * 0.9;
  const renewSoon =
    entitlement.paidThrough &&
    entitlement.paidThrough.getTime() - Date.now() < 60 * 24 * 60 * 60 * 1000;

  return (
    <article className="rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-baseline justify-between gap-2">
        <div>
          <div className="text-xs font-black uppercase text-vault-red">Subscription</div>
          <h3 className="mt-1 text-xl font-black">
            {entitlement.purchasedBlocks} block{entitlement.purchasedBlocks === 1 ? "" : "s"} ·{" "}
            {entitlement.state === "active" && entitlement.paidThrough
              ? `paid through ${formatDate(entitlement.paidThrough)}`
              : "renewal due"}
          </h3>
        </div>
        <div className="text-sm font-black tabular-nums text-slate-600">
          {used} / {entitlement.capacity} players
        </div>
      </div>
      <div className="mt-3 h-2.5 overflow-hidden rounded-full bg-slate-100">
        <div
          className={`h-full rounded-full ${nearCapacity ? "bg-vault-red" : "bg-emerald-600"}`}
          style={{ width: `${pct}%` }}
        />
      </div>
      <p className="mt-2 text-xs font-bold leading-5 text-slate-500">
        Rostered players count toward capacity; the registration pool never does. Partial
        blocks ride free — {entitlement.capacity} spots on {entitlement.purchasedBlocks}{" "}
        block{entitlement.purchasedBlocks === 1 ? "" : "s"}.
      </p>
      <div className="mt-4 flex flex-wrap gap-2">
        <EntitlementCheckoutButton
          blocks={1}
          kind="add_blocks"
          label="Add a Block — $300/yr"
          leagueId={leagueId}
          variant="secondary"
        />
        {renewSoon || entitlement.state !== "active" ? (
          <EntitlementCheckoutButton
            blocks={renewalBlocks(entitlement)}
            kind="renewal"
            label={`Renew — ${renewalBlocks(entitlement)} block${renewalBlocks(entitlement) === 1 ? "" : "s"} · $${renewalBlocks(entitlement) * 300}/yr`}
            leagueId={leagueId}
          />
        ) : null}
      </div>
    </article>
  );
}

export function EntitlementLockedScreen({
  entitlement,
  leagueId,
  leagueName
}: {
  entitlement: LeagueEntitlement;
  leagueId: string;
  leagueName: string;
}) {
  return (
    <main className="min-h-screen bg-[#eef2f7] px-5 py-16 text-vault-ink">
      <section className="mx-auto max-w-2xl rounded-panel border border-slate-200 bg-white p-8 shadow-sm">
        <div className="text-xs font-black uppercase tracking-wide text-vault-red">
          Subscription ended
        </div>
        <h1 className="mt-2 text-3xl font-black uppercase leading-tight">
          {leagueName} is read-only
        </h1>
        <p className="mt-4 text-sm font-bold leading-7 text-slate-600">
          Your subscription ended
          {entitlement.paidThrough ? ` ${formatDate(entitlement.paidThrough)}` : ""} and the
          last season has closed, so league management is paused. Nothing has been deleted:
          rosters, results, and standings history are all preserved, and coaches, parents, and
          your public site keep read access. Renew to pick up exactly where you left off.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <EntitlementCheckoutButton
            blocks={renewalBlocks(entitlement)}
            kind="renewal"
            label={`Renew — ${renewalBlocks(entitlement)} block${renewalBlocks(entitlement) === 1 ? "" : "s"} · $${renewalBlocks(entitlement) * 300}/yr`}
            leagueId={leagueId}
          />
          <Link
            className="inline-flex min-h-11 items-center justify-center rounded-md border border-slate-200 bg-white px-6 text-sm font-black text-slate-700 transition hover:bg-slate-50"
            href={`/leagues/${leagueId}/standings`}
          >
            View Standings (read-only)
          </Link>
        </div>
        <p className="mt-5 text-xs font-bold leading-5 text-slate-400">
          Renewals are priced at $300 per 100 rostered players per year — repriced to your
          roster today, no setup fee. Questions?{" "}
          <a className="text-vault-red underline" href="mailto:hello@athletevault.net">
            hello@athletevault.net
          </a>
        </p>
      </section>
    </main>
  );
}

function renewalBlocks(entitlement: LeagueEntitlement) {
  return Math.max(1, Math.floor(entitlement.activePlayers / 100));
}

function formatDate(value: Date) {
  return value.toLocaleDateString("en-US", { month: "short", day: "numeric", year: "numeric" });
}
