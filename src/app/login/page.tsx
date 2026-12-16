import Link from "next/link";
import { ClerkAuthPanel } from "@/components/clerk-auth-panel";
import { ClerkLogoutButton } from "@/components/clerk-logout-button";
import { PublicSiteHeader } from "@/components/public-site-header";
import { createDemoSession, logout } from "@/lib/actions/auth";
import { isClerkAuthEnabled, isDemoAuthEnabled } from "@/lib/auth-config";
import { getOptionalCurrentUser, getUserEntryPoints } from "@/lib/current-user";

export const dynamic = "force-dynamic";

export default async function LoginPage({
  searchParams
}: {
  searchParams: Promise<{
    loggedOut?: string;
    returnTo?: string;
  }>;
}) {
  const currentUser = await getOptionalCurrentUser();
  const entryPoints = currentUser ? await getUserEntryPoints(currentUser.id) : null;
  const { loggedOut, returnTo: requestedReturnTo } = await searchParams;
  const clerkEnabled = isClerkAuthEnabled();
  const demoEnabled = isDemoAuthEnabled();
  const returnTo = safeReturnTo(requestedReturnTo);
  const authRedirectUrl = returnTo || "/workspaces";
  const logoutClassName =
    "min-h-11 w-full rounded-md border border-red-100 bg-red-50 px-4 text-sm font-black text-vault-red transition hover:border-vault-red hover:bg-white";

  return (
    <main className="min-h-screen bg-[#eef2f7] text-vault-ink">
      <PublicSiteHeader subtitle="Login Gateway" />

      <section className="mx-auto grid max-w-6xl gap-6 px-5 py-8 sm:px-8 lg:grid-cols-[minmax(0,1fr)_440px]">
        <div className="relative overflow-hidden rounded-panel bg-vault-ink p-6 text-white shadow-[0_22px_55px_rgba(17,19,24,.13)] sm:p-8">
          <div
            aria-hidden="true"
            className="absolute inset-0 bg-cover bg-center opacity-40"
            style={{ backgroundImage: "url('/images/landing/basketball-net.avif')" }}
          />
          <div className="absolute inset-0 bg-[linear-gradient(115deg,rgba(17,19,24,.96)_0%,rgba(35,25,30,.82)_54%,rgba(187,23,30,.55)_100%)]" />
          <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-1/2 border-l border-white/10 bg-[linear-gradient(90deg,rgba(255,255,255,.12)_1px,transparent_1px),linear-gradient(0deg,rgba(255,255,255,.08)_1px,transparent_1px)] bg-[length:42px_42px] md:block" />
          <div className="relative z-10">
            <div className="text-xs font-black uppercase text-vault-gold">
              Session boundary active
            </div>
            <h1 className="mt-3 text-4xl font-black uppercase leading-none sm:text-5xl">
              Welcome Back
            </h1>
            <p className="mt-4 max-w-2xl text-sm font-bold leading-6 text-slate-300">
              AthleteVault now keeps one signed-in identity across coach, admin, and
              parent routes. Identity verification is handled separately from the
              memberships and permissions that control each workspace.
            </p>
          </div>
        </div>

        <section className="rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
          {currentUser && entryPoints ? (
            <>
              <div className="text-xs font-black uppercase text-emerald-700">Signed in</div>
              <h2 className="mt-2 text-2xl font-black">{currentUser.name}</h2>
              <p className="mt-1 text-sm font-bold text-slate-500">{currentUser.email}</p>
              {currentUser.authMethod === "demo" ? (
                <div className="mt-3 rounded-md border border-amber-200 bg-amber-50 p-3 text-xs font-black uppercase text-amber-900">
                  Demo league session
                </div>
              ) : null}

              <div className="mt-5 grid gap-3">
                <Link
                  className="inline-flex min-h-11 items-center justify-center rounded-md border border-slate-200 bg-white px-4 text-sm font-black text-slate-700 shadow-[0_14px_30px_rgba(17,19,24,.08)] transition hover:border-vault-red hover:text-vault-red"
                  href="/workspaces"
                >
                  Choose Workspace
                </Link>
                {entryPoints.coachTeamId ? (
                  <Link
                    className="inline-flex min-h-11 items-center justify-center rounded-md bg-vault-red px-4 text-sm font-black text-white shadow-[0_14px_30px_rgba(187,23,30,.22)] transition hover:bg-red-700"
                    href={`/teams/${entryPoints.coachTeamId}`}
                  >
                    Open Coach Workspace
                  </Link>
                ) : null}
                {entryPoints.teamAdminTeamId ? (
                  <Link
                    className="inline-flex min-h-11 items-center justify-center rounded-md bg-vault-night px-4 text-sm font-black text-white"
                    href={`/teams/${entryPoints.teamAdminTeamId}/admin`}
                  >
                    Manage Team
                  </Link>
                ) : null}
                {entryPoints.leagueAdminLeagueId ? (
                  <Link
                    className="inline-flex min-h-11 items-center justify-center rounded-md border border-slate-200 bg-white px-4 text-sm font-black text-slate-700 hover:bg-slate-50"
                    href={`/leagues/${entryPoints.leagueAdminLeagueId}/admin`}
                  >
                    Open League Ops
                  </Link>
                ) : null}
                {entryPoints.hasParentAccess ? (
                  <Link
                    className="inline-flex min-h-11 items-center justify-center rounded-md border border-slate-200 bg-white px-4 text-sm font-black text-slate-700 hover:bg-slate-50"
                    href="/parent"
                  >
                    Open Parent Portal
                  </Link>
                ) : null}
                {entryPoints.scorekeeperTeamId && entryPoints.scorekeeperGameId ? (
                  <Link
                    className="inline-flex min-h-11 items-center justify-center rounded-md border border-slate-200 bg-white px-4 text-sm font-black text-slate-700 hover:bg-slate-50"
                    href={`/teams/${entryPoints.scorekeeperTeamId}/games/${entryPoints.scorekeeperGameId}/scorekeeper`}
                  >
                    Open Assigned Game
                  </Link>
                ) : null}
                {entryPoints.hasPlatformAdminAccess ? (
                  <Link
                    className="inline-flex min-h-11 items-center justify-center rounded-md border border-amber-200 bg-amber-50 px-4 text-sm font-black text-amber-900 hover:bg-amber-100"
                    href="/platform-admin"
                  >
                    Open Platform Console
                  </Link>
                ) : null}
                {clerkEnabled &&
                currentUser.authMethod !== "break_glass" &&
                currentUser.authMethod !== "demo" ? (
                  <ClerkLogoutButton className={logoutClassName} />
                ) : (
                  <form action={logout}>
                    <button className={logoutClassName} type="submit">
                      Log Out
                    </button>
                  </form>
                )}
              </div>
            </>
          ) : (
            <>
              {loggedOut ? (
                <div className="mb-4 rounded-md border border-emerald-100 bg-emerald-50 p-3 text-sm font-black text-emerald-700">
                  You have been logged out.
                </div>
              ) : null}

              {clerkEnabled ? (
                <>
                  <div className="mb-4 text-xs font-black uppercase text-vault-red">
                    Secure Account Access
                  </div>
                  <ClerkAuthPanel
                    mode="sign-in"
                    redirectUrl={authRedirectUrl}
                  />
                  <p className="mt-3 text-center text-xs font-bold leading-5 text-slate-500">
                    New accounts should use the invitation sent by a league or team
                    administrator.
                  </p>
                </>
              ) : demoEnabled ? (
                <>
                  <h2 className="text-2xl font-black">Sign In</h2>
                  <p className="mt-1 text-sm font-bold text-slate-500">
                    Choose a seeded identity for this local scaffold
                  </p>
                  <div className="my-5 flex items-center gap-3 text-xs font-black uppercase text-slate-400">
                    <div className="h-px flex-1 bg-slate-200" />
                    local session access
                    <div className="h-px flex-1 bg-slate-200" />
                  </div>

                  <div className="grid gap-3">
                    <DemoSessionButton
                      destination="coach"
                      label="Coach Workspace"
                      userId="u_kyle"
                      variant="primary"
                    />
                    <DemoSessionButton
                      destination="team-admin"
                      label="Manage Team"
                      userId="u_kyle"
                      variant="dark"
                    />
                    <DemoSessionButton
                      destination="league-admin"
                      label="League Ops"
                      userId="u_kyle"
                    />
                    <DemoSessionButton
                      destination="parent"
                      label="Parent Portal"
                      userId="u_chen"
                    />
                  </div>
                </>
              ) : (
                <div className="mt-5 rounded-md border border-amber-200 bg-amber-50 p-4 text-sm font-bold text-amber-900">
                  Authentication is not configured for this environment.
                </div>
              )}
            </>
          )}

          <div className="mt-5 rounded-panel border border-slate-200 bg-slate-50 p-4" id="request-access">
            <div className="text-sm font-black">Need access?</div>
            <p className="mt-1 text-sm font-bold leading-6 text-slate-500">
              Coaches and parents are granted access through team, league, and
              parent memberships after identity verification. Running a league?{" "}
              <Link className="font-black text-vault-red hover:underline" href="/get-started">
                Get started here
              </Link>
              .
            </p>
          </div>
        </section>
      </section>
    </main>
  );
}

function safeReturnTo(value: string | undefined) {
  if (!value?.startsWith("/") || value.startsWith("//")) {
    return "";
  }

  return value;
}

function DemoSessionButton({
  destination,
  label,
  userId,
  variant = "outline"
}: {
  destination: "coach" | "team-admin" | "league-admin" | "parent";
  label: string;
  userId: string;
  variant?: "primary" | "dark" | "outline";
}) {
  const className =
    variant === "primary"
      ? "bg-vault-red text-white shadow-[0_14px_30px_rgba(187,23,30,.22)] hover:bg-red-700"
      : variant === "dark"
        ? "bg-vault-night text-white hover:bg-black"
        : "border border-slate-200 bg-white text-slate-700 hover:bg-slate-50";

  return (
    <form action={createDemoSession}>
      <input name="destination" type="hidden" value={destination} />
      <input name="userId" type="hidden" value={userId} />
      <button
        className={`min-h-11 w-full rounded-md px-4 text-sm font-black transition ${className}`}
        type="submit"
      >
        {label}
      </button>
    </form>
  );
}
