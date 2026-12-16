import Link from "next/link";
import { APP_TIME_ZONE } from "@/lib/datetime";
import { AccountActions } from "@/components/account-actions";
import { PlatformLeagueCreateForm } from "@/components/platform-league-create-form";
import { PlatformLeaguePlanForm } from "@/components/platform-league-plan-form";
import { UserCleanupPanel } from "@/components/user-cleanup-panel";
import {
  grantMembership,
  grantPlatformRole,
  revokeMembership,
  revokePlatformRole
} from "@/lib/actions/platform-admin";
import { getCurrentUser } from "@/lib/current-user";
import { getPlatformAdminData } from "@/lib/platform-admin";

export const dynamic = "force-dynamic";

const roles = [
  ["org_owner", "Organization owner", "organization"],
  ["org_admin", "Organization admin", "organization"],
  ["league_admin", "League admin", "league"],
  ["team_head_coach", "Team head coach", "team"],
  ["team_assistant_coach", "Team assistant coach", "team"],
  ["parent", "Team parent", "team"],
  ["game_scorekeeper", "Game scorekeeper", "game"]
] as const;

export default async function PlatformAdminPage({
  searchParams
}: {
  searchParams: Promise<{ status?: string; breakGlass?: string }>;
}) {
  const [currentUser, data, query] = await Promise.all([
    getCurrentUser("platform-admin"),
    getPlatformAdminData(),
    searchParams
  ]);

  return (
    <main className="min-h-screen bg-[#eef2f7] text-vault-ink">
      <header className="border-b border-white/10 bg-vault-night px-5 py-4 text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <div>
            <div className="text-xl font-black">AthleteVault</div>
            <div className="text-xs font-black uppercase text-vault-gold">
              Platform Console
            </div>
          </div>
          <AccountActions
            context="Platform Administration"
            emergencySession={currentUser.authMethod === "break_glass"}
          />
        </div>
      </header>

      <section className="mx-auto grid max-w-7xl gap-6 px-4 py-7 sm:px-6">
        <section className="rounded-panel bg-[linear-gradient(115deg,#111318,#30191d_60%,#8d1319)] p-6 text-white shadow-lg">
          <div className="text-xs font-black uppercase text-vault-gold">
            Platform super-admin
          </div>
          <h1 className="mt-2 text-4xl font-black uppercase">Platform Operations</h1>
          <p className="mt-3 max-w-3xl text-sm font-bold leading-6 text-slate-300">
            Signed in as {currentUser.name} via{" "}
            {currentUser.authMethod === "break_glass"
              ? "emergency local authentication"
              : "the normal identity provider"}
            . All changes below are recorded.
          </p>
        </section>

        {query.breakGlass ? (
          <div className="rounded-md border border-amber-200 bg-amber-50 p-4 text-sm font-black text-amber-900">
            Emergency access is active. This session expires after 30 minutes.
          </div>
        ) : null}
        {query.status ? (
          <div className="rounded-md border border-emerald-100 bg-emerald-50 p-4 text-sm font-black text-emerald-800">
            Administrative change saved.
          </div>
        ) : null}

        <section className="rounded-panel border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="text-xs font-black uppercase text-vault-red">
            League provisioning
          </div>
          <h2 className="mt-2 text-2xl font-black">Create a Distinct League</h2>
          <PlatformLeagueCreateForm
            currentUserId={currentUser.id}
            plans={data.plans}
            users={data.users}
          />
        </section>

        <details className="group/leagues rounded-panel border border-slate-200 bg-white shadow-sm">
          <summary className="flex cursor-pointer list-none items-center justify-between gap-3 p-5 transition hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
            <h2 className="text-xl font-black">Existing Leagues</h2>
            <span
              aria-hidden="true"
              className="shrink-0 text-2xl font-black leading-none text-vault-night transition group-open/leagues:rotate-90"
            >
              ›
            </span>
          </summary>
          <div className="border-t border-slate-200 p-5">
            <div className="grid gap-3 md:grid-cols-2">
            {data.leagues.map((league) => (
              <details
                className="group/league self-start rounded-md border border-slate-200 bg-slate-50 transition open:bg-white hover:border-vault-red"
                key={league.id}
              >
                <summary className="flex cursor-pointer list-none items-start justify-between gap-3 p-4 [&::-webkit-details-marker]:hidden">
                  <div className="min-w-0">
                    <div className="font-black">{league.name}</div>
                    <div className="mt-1 text-sm font-bold text-slate-500">
                      {league.organizationName}
                    </div>
                  </div>
                  <span
                    aria-hidden="true"
                    className="mt-0.5 shrink-0 text-2xl font-black leading-none text-vault-night transition group-open/league:rotate-90"
                  >
                    ›
                  </span>
                </summary>
                <div className="border-t border-slate-200 px-4 pb-4 pt-3">
                  <div className="flex gap-2 text-xs font-black uppercase text-slate-500">
                    <span>{league.planName}</span>
                    <span>·</span>
                    <span>
                      {league.adminCount} admin{league.adminCount === 1 ? "" : "s"}
                    </span>
                  </div>
                  <PlatformLeaguePlanForm league={league} plans={data.plans} />
                  <Link
                    className="mt-3 inline-flex min-h-9 items-center justify-center rounded-md bg-vault-night px-4 text-xs font-black uppercase text-white transition hover:bg-black"
                    href={`/leagues/${league.id}/admin`}
                  >
                    Open League Ops
                  </Link>
                </div>
              </details>
            ))}
            </div>
          </div>
        </details>

        <details className="group/users rounded-panel border border-slate-200 bg-white shadow-sm">
          <summary className="flex cursor-pointer list-none items-start justify-between gap-3 p-5 transition hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
            <div>
              <h2 className="text-xl font-black">Users &amp; Roles</h2>
              <p className="mt-1 text-sm font-bold text-slate-500">
                Grant scoped access after identity verification.
              </p>
            </div>
            <span
              aria-hidden="true"
              className="mt-1 shrink-0 text-2xl font-black leading-none text-vault-night transition group-open/users:rotate-90"
            >
              ›
            </span>
          </summary>
          <div className="border-t border-slate-200 p-5">
            <div className="grid gap-3">
          {data.users.map((user) => (
            <details
              className="group rounded-panel border border-slate-200 bg-white shadow-sm"
              key={user.id}
            >
              <summary className="flex cursor-pointer list-none items-start justify-between gap-4 p-5 transition hover:bg-slate-50 [&::-webkit-details-marker]:hidden">
                <div className="min-w-0">
                  <h2 className="text-xl font-black">{user.name}</h2>
                  <p className="break-all text-sm font-bold text-slate-500">{user.email}</p>
                  <div className="mt-2 flex flex-wrap gap-2 text-xs font-black uppercase">
                    <span
                      className={`rounded-full px-2.5 py-1 ${
                        user.hasExternalIdentity
                          ? "bg-emerald-50 text-emerald-700"
                          : "bg-slate-100 text-slate-500"
                      }`}
                    >
                      {user.hasExternalIdentity ? "Verified identity" : "Local record"}
                    </span>
                    {user.isPlatformSuperAdmin ? (
                      <span className="rounded-full bg-amber-100 px-2.5 py-1 text-amber-900">
                        Platform super-admin
                      </span>
                    ) : null}
                    {user.isProtected ? (
                      <span className="rounded-full bg-amber-100 px-2.5 py-1 text-amber-900">
                        Protected
                      </span>
                    ) : null}
                  </div>
                </div>
                <span
                  aria-hidden="true"
                  className="mt-1 shrink-0 text-2xl font-black leading-none text-vault-night transition group-open:rotate-90"
                >
                  ›
                </span>
              </summary>

              <div className="border-t border-slate-200 p-5">
                {user.isProtected ? null : (
                  <div className="mb-4 flex flex-wrap justify-end">
                    {user.isPlatformSuperAdmin ? (
                      <form action={revokePlatformRole}>
                        <input name="targetUserId" type="hidden" value={user.id} />
                        <button
                          className="min-h-9 rounded-md border border-red-100 bg-red-50 px-3 text-xs font-black text-vault-red hover:border-vault-red"
                          type="submit"
                        >
                          Revoke Platform Admin
                        </button>
                      </form>
                    ) : (
                      <form action={grantPlatformRole}>
                        <input name="targetUserId" type="hidden" value={user.id} />
                        <button
                          className="min-h-9 rounded-md border border-amber-200 bg-amber-50 px-3 text-xs font-black text-amber-900 hover:bg-amber-100"
                          type="submit"
                        >
                          Grant Platform Admin
                        </button>
                      </form>
                    )}
                  </div>
                )}

                <div className="grid gap-3">
                {user.memberships.length ? (
                  user.memberships.map((membership) => (
                    <div
                      className="flex flex-wrap items-center justify-between gap-3 rounded-md border border-slate-200 bg-slate-50 px-3 py-2"
                      key={membership.id}
                    >
                      <div className="text-sm">
                        <span className="font-black">{formatRole(membership.role)}</span>
                        <span className="ml-2 font-bold text-slate-500">
                          {membership.scopeName}
                        </span>
                      </div>
                      <form action={revokeMembership}>
                        <input
                          name="membershipId"
                          type="hidden"
                          value={membership.id}
                        />
                        <button
                          className="text-xs font-black text-vault-red hover:underline"
                          type="submit"
                        >
                          Revoke
                        </button>
                      </form>
                    </div>
                  ))
                ) : (
                  <p className="text-sm font-bold text-slate-500">
                    No workspace memberships.
                  </p>
                )}
              </div>

              <form
                action={grantMembership}
                className="mt-4 grid gap-3 rounded-md border border-slate-200 p-3 md:grid-cols-[minmax(0,1fr)_auto]"
              >
                <input name="targetUserId" type="hidden" value={user.id} />
                <select
                  className="min-h-10 min-w-0 rounded-md border border-slate-300 bg-white px-3 text-sm font-bold"
                  name="assignment"
                  required
                >
                  <option value="">Choose role and workspace</option>
                  {roles.flatMap(([role, roleLabel, scopeType]) =>
                    data.scopes
                      .filter((scope) => scope.type === scopeType)
                      .map((scope) => (
                        <option
                          key={`${role}:${scope.type}:${scope.id}`}
                          value={`${role}:${scope.type}:${scope.id}`}
                        >
                          {roleLabel} · {scope.name}
                        </option>
                      ))
                  )}
                </select>
                <button
                  className="min-h-10 rounded-md bg-vault-night px-4 text-sm font-black text-white hover:bg-black"
                  type="submit"
                >
                  Grant Role
                </button>
              </form>

              <UserCleanupPanel
                userId={user.id}
                email={user.email}
                isProtected={user.isProtected}
                isPlatformSuperAdmin={user.isPlatformSuperAdmin}
                guardianChildren={user.guardianChildren}
                coachingCount={
                  user.memberships.filter(
                    (membership) =>
                      membership.role === "team_head_coach" ||
                      membership.role === "team_assistant_coach"
                  ).length
                }
                parentCount={
                  user.memberships.filter((membership) => membership.role === "parent").length
                }
                contentBlockerCount={user.contentBlockerCount}
              />
              </div>
            </details>
          ))}
            </div>
          </div>
        </details>

        <section className="rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
          <h2 className="text-xl font-black">Recent Administrative Audit</h2>
          <div className="mt-4 grid gap-2">
            {data.auditEvents.length ? (
              data.auditEvents.map((event) => (
                <div
                  className="border-b border-slate-100 py-2 text-sm font-bold text-slate-600"
                  key={event.id}
                >
                  <span className="font-black text-slate-900">
                    {event.actorName ?? "Deleted administrator"}
                  </span>{" "}
                  {event.actionType.replaceAll("_", " ")}{" "}
                  <span className="font-black">{event.role.replaceAll("_", " ")}</span>{" "}
                  for {event.targetName ?? "deleted user"} ·{" "}
                  {new Date(event.createdAt).toLocaleString("en-US", {
                    timeZone: APP_TIME_ZONE
                  })}
                </div>
              ))
            ) : (
              <p className="text-sm font-bold text-slate-500">
                No platform role changes have been recorded.
              </p>
            )}
          </div>
        </section>
      </section>
    </main>
  );
}

function formatRole(value: string) {
  return value.replaceAll("_", " ").replace(/\b\w/g, (letter) => letter.toUpperCase());
}
