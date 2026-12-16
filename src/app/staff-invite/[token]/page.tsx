import Link from "next/link";
import { APP_TIME_ZONE } from "@/lib/datetime";
import { ClerkLogoutButton } from "@/components/clerk-logout-button";
import { acceptLeagueTeamStaffInvite } from "@/lib/actions/league-staff";
import { isClerkAuthEnabled } from "@/lib/auth-config";
import { getOptionalCurrentUser } from "@/lib/current-user";
import { getStaffInviteAccessData } from "@/lib/staff-invites";

export const dynamic = "force-dynamic";

export default async function StaffInvitePage({
  params
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const [invite, currentUser] = await Promise.all([
    getStaffInviteAccessData(token),
    getOptionalCurrentUser("spectator")
  ]);
  const invitePath = `/staff-invite/${token}`;
  const signOutRedirectUrl = `/login?loggedOut=1&returnTo=${encodeURIComponent(invitePath)}`;
  const clerkEnabled = isClerkAuthEnabled();
  const isExpectedCoach = Boolean(
    currentUser &&
      currentUser.authMethod === "clerk" &&
      invite.inviteeEmail &&
      currentUser.email.trim().toLowerCase() === invite.inviteeEmail.trim().toLowerCase()
  );

  return (
    <main className="min-h-screen bg-[#eef2f7] text-vault-ink">
      <header className="border-b border-white/10 bg-vault-night px-6 py-4 text-white">
        <div className="mx-auto flex max-w-5xl items-center justify-between gap-4">
          <Link className="flex min-w-0 items-center gap-3" href="/">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-vault-red text-sm font-black">
              AV
            </div>
            <div className="min-w-0">
              <div className="truncate text-lg font-black leading-none">AthleteVault</div>
              <div className="mt-1 text-xs font-bold uppercase text-slate-300">
                Staff Invitation
              </div>
            </div>
          </Link>
          <Link className="text-sm font-black text-slate-300 hover:text-white" href="/login">
            Account
          </Link>
        </div>
      </header>

      <section className="mx-auto grid max-w-5xl gap-5 px-4 py-8 sm:px-6">
        <section className="relative overflow-hidden rounded-panel bg-[linear-gradient(115deg,#111318_0%,#23191e_54%,#bb171e_100%)] p-6 text-white shadow-[0_22px_55px_rgba(17,19,24,.13)] sm:p-8">
          <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-1/2 border-l border-white/10 bg-[linear-gradient(90deg,rgba(255,255,255,.12)_1px,transparent_1px),linear-gradient(0deg,rgba(255,255,255,.08)_1px,transparent_1px)] bg-[length:42px_42px] md:block" />
          <div className="relative z-10">
            <div className="text-xs font-black uppercase text-vault-gold">
              Verified coaching access
            </div>
            <h1 className="mt-3 text-4xl font-black uppercase leading-none sm:text-5xl">
              Join the Coaching Staff
            </h1>
            <p className="mt-4 max-w-2xl text-sm font-bold leading-6 text-slate-300">
              AthleteVault verifies your identity first, then grants only the team role
              named in this invitation.
            </p>
          </div>
        </section>

        <article className="rounded-panel border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          {invite.teamId ? (
            <div className="grid gap-4 sm:grid-cols-2">
              <Signal label="League" value={invite.leagueName ?? "Unavailable"} />
              <Signal label="Team" value={invite.teamName ?? "Unavailable"} />
              <Signal
                label="Role"
                value={
                  invite.role === "team_head_coach"
                    ? "Head Coach"
                    : "Assistant Coach"
                }
              />
              <Signal label="Expires" value={formatDateTime(invite.expiresAt)} />
            </div>
          ) : null}

          {!invite.available ? (
            <div className="mt-5 rounded-md border border-red-100 bg-red-50 p-4">
              <div className="text-sm font-black text-vault-red">
                {invite.unavailableReason}
              </div>
              {invite.acceptedAt ? (
                <p className="mt-2 text-sm font-bold text-slate-600">
                  Accepted {formatDateTime(invite.acceptedAt)}.
                </p>
              ) : null}
              <Link
                className="mt-4 inline-flex min-h-10 items-center rounded-md bg-vault-night px-4 text-sm font-black text-white"
                href="/login"
              >
                Open Account
              </Link>
            </div>
          ) : isExpectedCoach ? (
            <div className="mt-5 rounded-panel border border-emerald-100 bg-emerald-50 p-5">
              <div className="text-xs font-black uppercase text-emerald-700">
                Identity matched
              </div>
              <h2 className="mt-2 text-2xl font-black">Ready for team access</h2>
              <p className="mt-2 text-sm font-bold leading-6 text-slate-600">
                Signed in as {currentUser?.name}. Accepting grants{" "}
                {invite.role === "team_head_coach"
                  ? "Head Coach and Team Management"
                  : "Assistant Coach"}{" "}
                access for {invite.teamName}.
              </p>
              <form action={acceptLeagueTeamStaffInvite} className="mt-4">
                <input name="token" type="hidden" value={token} />
                <button
                  className="min-h-11 rounded-md bg-vault-red px-5 text-sm font-black text-white shadow-[0_12px_26px_rgba(187,23,30,.22)] transition hover:bg-red-700"
                  type="submit"
                >
                  Accept Coaching Role
                </button>
              </form>
            </div>
          ) : (
            <div className="mt-5 rounded-panel border border-red-200 bg-red-50 p-5 shadow-[0_12px_28px_rgba(187,23,30,.08)]">
              <div className="flex items-center gap-2 text-xs font-black uppercase text-vault-red">
                <span
                  aria-hidden="true"
                  className="grid h-6 w-6 place-items-center rounded-full bg-vault-red text-sm text-white"
                >
                  !
                </span>
                Invited Coach Sign-In Required
              </div>
              <h2 className="mt-2 text-2xl font-black">
                Continue as {invite.inviteeName || invite.inviteeEmail}
              </h2>
              {currentUser?.authMethod !== "clerk" ? (
                <p className="mt-2 text-sm font-bold leading-6 text-vault-red">
                  A verified Clerk sign-in is required. Development role fixtures,
                  local sessions, and emergency sessions cannot accept invitations.
                </p>
              ) : currentUser ? (
                <p className="mt-2 text-sm font-bold leading-6 text-vault-red">
                  You are signed in as {currentUser.email}. This invitation belongs to{" "}
                  {invite.inviteeEmail}.
                </p>
              ) : (
                <p className="mt-2 text-sm font-bold leading-6 text-slate-600">
                  Sign in with {invite.inviteeEmail}. A verified email match is required
                  before the coaching role can be accepted.
                </p>
              )}
              {clerkEnabled && currentUser?.authMethod === "clerk" ? (
                <ClerkLogoutButton
                  className="mt-4 min-h-11 rounded-md bg-vault-night px-5 text-sm font-black text-white transition hover:bg-black"
                  label="Sign Out and Use Invited Account"
                  redirectUrl={signOutRedirectUrl}
                />
              ) : clerkEnabled ? (
                <div className="mt-4 flex flex-wrap gap-3">
                  <Link
                    className="inline-flex min-h-11 items-center rounded-md bg-vault-night px-5 text-sm font-black text-white transition hover:bg-black"
                    href={`/sign-in?redirect_url=${encodeURIComponent(invitePath)}`}
                  >
                    Sign In with Invited Account
                  </Link>
                  <Link
                    className="inline-flex min-h-11 items-center rounded-md border border-vault-red bg-white px-5 text-sm font-black text-vault-red transition hover:bg-red-50"
                    href={`/sign-up?redirect_url=${encodeURIComponent(invitePath)}`}
                  >
                    Create Invited Account
                  </Link>
                </div>
              ) : (
                <p className="mt-4 text-sm font-black text-vault-red">
                  Clerk authentication is required to accept this staff invitation.
                </p>
              )}
            </div>
          )}
        </article>
      </section>
    </main>
  );
}

function Signal({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-3">
      <span className="text-sm font-bold text-slate-500">{label}</span>
      <span className="text-right text-sm font-black">{value}</span>
    </div>
  );
}

function formatDateTime(value: string | null) {
  if (!value) {
    return "Unavailable";
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: APP_TIME_ZONE
  }).format(new Date(value));
}
