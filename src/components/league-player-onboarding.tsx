import Link from "next/link";
import { APP_TIME_ZONE } from "@/lib/datetime";
import {
  createLeagueRosterGuardianContact,
  linkLeagueRosterGuardian,
  queueLeagueRosterParentInvite,
  recordLeagueRosterGuardianConsent
} from "@/lib/actions/league-onboarding";
import { AccountActions } from "@/components/account-actions";
import { AppHeaderBrand } from "@/components/app-header-brand";
import type { LeaguePlayerOnboardingData } from "@/lib/dashboard";

type OnboardingWorkflowStep = "full" | "guardian" | "consent" | "invite";

export function LeaguePlayerOnboarding({
  data,
  consentRecorded,
  generatedParentInviteLink,
  guardianContactCreated,
  guardianLinked,
  parentInviteQueued,
  workflowStep
}: {
  data: LeaguePlayerOnboardingData;
  consentRecorded: boolean;
  generatedParentInviteLink: string | null;
  guardianContactCreated: boolean;
  guardianLinked: boolean;
  parentInviteQueued: boolean;
  workflowStep: OnboardingWorkflowStep;
}) {
  const league = data.league;
  const team = data.team;
  const player = data.player;
  const registrationContact = data.registrationContact;

  if (!league || !team || !player) {
    return null;
  }

  const matchedGuardianUserId =
    registrationContact?.matchedGuardianUserId &&
    data.guardians.some(
      (guardian) => guardian.id === registrationContact.matchedGuardianUserId
    )
      ? registrationContact.matchedGuardianUserId
      : null;

  const canQueueParentInvite = Boolean(
    player.guardianUserId &&
      player.guardianEmail &&
      player.guardianConsentAt &&
      !player.guardianIsTeamParent &&
      player.parentInviteStatus !== "accepted"
  );
  const inviteButtonLabel =
    player.parentInviteStatus === "sent" || player.parentInviteStatus === "queued"
      ? "Reissue Parent Invite Link"
      : "Generate Parent Invite";
  const fullWorkflowHref = `/leagues/${league.id}/admin/privacy/roster-readiness/${team.id}/players/${player.id}`;
  const focusLabel =
    workflowStep === "consent"
      ? "Consent Review"
      : workflowStep === "invite"
        ? "Parent Invite"
        : workflowStep === "guardian"
          ? "Guardian Setup"
          : null;
  const showGuardianStep = workflowStep !== "consent" && workflowStep !== "invite";
  const showConsentStep = workflowStep !== "invite";

  return (
    <main className="min-h-screen bg-[#eef2f7] text-vault-ink">
      <header className="border-b border-white/10 bg-vault-night px-5 py-4 text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <AppHeaderBrand leagueNames={[league.name]} workspace="League Ops" />
          <AccountActions context="Player Onboarding" />
        </div>
      </header>

      <section className="mx-auto grid max-w-7xl gap-6 px-4 py-7 sm:px-6">
        <section className="relative overflow-hidden rounded-panel bg-[linear-gradient(115deg,#111318_0%,#24191e_58%,#bb171e_100%)] p-6 text-white shadow-[0_22px_55px_rgba(17,19,24,.13)] sm:p-8">
          <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-1/2 border-l border-white/10 bg-[linear-gradient(90deg,rgba(255,255,255,.12)_1px,transparent_1px),linear-gradient(0deg,rgba(255,255,255,.08)_1px,transparent_1px)] bg-[length:42px_42px] md:block" />
          <div className="relative z-10 flex flex-wrap items-end justify-between gap-5">
            <div className="min-w-0">
              <div className="text-xs font-black uppercase text-vault-gold">
                Child access onboarding
              </div>
              <h1 className="mt-3 break-words text-3xl font-black uppercase leading-none sm:text-5xl">
                {player.name}
              </h1>
              <p className="mt-4 max-w-3xl text-sm font-bold leading-6 text-slate-300">
                Link the verified guardian before consent or parent portal access is recorded.
                This keeps child access decisions inside League Ops and leaves an audit trail.
              </p>
            </div>
            <div className="grid w-full min-w-0 grid-cols-2 gap-2 text-center text-xs font-black uppercase text-vault-ink sm:grid-cols-3 lg:w-auto lg:gap-3">
              <MetricPill className="col-span-2 sm:col-span-1" label="Team" value={team.name} />
              <MetricPill label="Guardian" value={player.guardianUserId ? "Linked" : "Missing"} />
              <MetricPill label="Consent" value={player.guardianConsentAt ? "Recorded" : "Open"} />
            </div>
          </div>
        </section>

        <div className="flex flex-wrap gap-3">
          <Link
            className="inline-flex min-h-11 items-center justify-center rounded-md bg-vault-night px-4 text-sm font-black text-white transition hover:bg-black"
            href={`/leagues/${league.id}/admin/privacy/roster-readiness/${team.id}`}
          >
            Back to Readiness
          </Link>
        </div>

        {guardianLinked ? (
          <div className="rounded-panel border border-emerald-200 bg-emerald-50 p-4 text-sm font-black text-emerald-800">
            Guardian linkage saved. Consent can now be reviewed as the next child-access step.
          </div>
        ) : null}

        {guardianContactCreated ? (
          <div className="rounded-panel border border-emerald-200 bg-emerald-50 p-4 text-sm font-black text-emerald-800">
            Guardian contact created and linked. Consent can now be reviewed before parent access is issued.
          </div>
        ) : null}

        {consentRecorded ? (
          <div className="rounded-panel border border-emerald-200 bg-emerald-50 p-4 text-sm font-black text-emerald-800">
            Guardian consent recorded. Parent invitation is now the next access step.
          </div>
        ) : null}

        {parentInviteQueued ? (
          <div className="rounded-panel border border-emerald-200 bg-emerald-50 p-4 text-sm font-black text-emerald-800">
            Parent invitation queued for the linked guardian.
          </div>
        ) : null}

        {focusLabel ? (
          <div className="flex flex-wrap items-center justify-between gap-3 rounded-panel border border-slate-200 bg-white p-4 shadow-sm">
            <div>
              <div className="text-xs font-black uppercase text-vault-red">
                Focused workflow
              </div>
              <div className="mt-1 text-lg font-black text-vault-ink">
                {focusLabel}
              </div>
            </div>
            <Link
              className="inline-flex min-h-10 items-center justify-center rounded-md bg-vault-night px-4 text-xs font-black uppercase text-white transition hover:bg-black"
              href={fullWorkflowHref}
            >
              Show Full Workflow
            </Link>
          </div>
        ) : null}

        <section className="grid min-w-0 gap-5 lg:grid-cols-[minmax(0,1fr)_360px]">
          <div className="grid min-w-0 gap-5">
            {showGuardianStep ? (
              <section className="min-w-0 rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
              <div className="text-xs font-black uppercase text-vault-red">
                Step 1
              </div>
              <h2 className="mt-2 text-2xl font-black">Create or link guardian</h2>
              <p className="mt-2 text-sm font-bold leading-6 text-slate-500">
                Start from the rostered player, then create or choose the adult guardian.
                This links the relationship only; it does not record consent or issue parent access.
              </p>

              {registrationContact ? (
                <div className="mt-5 grid gap-2 rounded-panel border border-sky-200 bg-sky-50 p-4">
                  <div className="text-xs font-black uppercase text-sky-700">
                    From registration
                  </div>
                  <p className="text-sm font-bold leading-6 text-sky-900">
                    {registrationContact.guardianName} · {registrationContact.guardianEmail}
                    {registrationContact.guardianPhone
                      ? ` · ${registrationContact.guardianPhone}`
                      : ""}
                    {registrationContact.relationshipLabel
                      ? ` · ${registrationContact.relationshipLabel}`
                      : ""}
                  </p>
                  {registrationContact.requestedTeammate ? (
                    <p className="text-xs font-bold leading-5 text-sky-800">
                      Teammate/family request: {registrationContact.requestedTeammate}
                    </p>
                  ) : null}
                  {registrationContact.balancingNotes ? (
                    <p className="text-xs font-bold leading-5 text-sky-800">
                      Notes: {registrationContact.balancingNotes}
                    </p>
                  ) : null}
                  <p className="text-xs font-bold leading-5 text-sky-700">
                    {matchedGuardianUserId
                      ? "A verified adult already uses this email — it is preselected below to link instead of recreating."
                      : "The guardian forms below are prefilled from this signup. Confirm before saving."}
                  </p>
                </div>
              ) : null}

              <form
                action={createLeagueRosterGuardianContact}
                className="mt-5 grid min-w-0 gap-4 rounded-panel border border-slate-200 bg-slate-50 p-4"
              >
                <input name="leagueId" type="hidden" value={league.id} />
                <input name="teamId" type="hidden" value={team.id} />
                <input name="playerId" type="hidden" value={player.id} />

                <div>
                  <div className="text-xs font-black uppercase text-slate-500">
                    Guardian contact
                  </div>
                  <p className="mt-1 text-xs font-bold leading-5 text-slate-500">
                    Use this when the parent is not already in AthleteVault. If they later
                    sign in with this verified email, the login attaches to this contact.
                  </p>
                </div>

                <label className="grid min-w-0 gap-1 text-sm font-bold text-slate-600">
                  Guardian name
                  <input
                    className="h-11 w-full min-w-0 rounded-md border border-slate-200 bg-white px-3 font-bold text-vault-ink"
                    defaultValue={registrationContact?.guardianName ?? ""}
                    maxLength={120}
                    name="guardianName"
                    placeholder="Example: Jordan Parent"
                    required
                    type="text"
                  />
                </label>

                <label className="grid min-w-0 gap-1 text-sm font-bold text-slate-600">
                  Guardian email
                  <input
                    className="h-11 w-full min-w-0 rounded-md border border-slate-200 bg-white px-3 font-bold text-vault-ink"
                    defaultValue={registrationContact?.guardianEmail ?? ""}
                    name="guardianEmail"
                    placeholder="parent@example.com"
                    required
                    type="email"
                  />
                </label>

                <label className="grid min-w-0 gap-1 text-sm font-bold text-slate-600">
                  Phone optional
                  <input
                    className="h-11 w-full min-w-0 rounded-md border border-slate-200 bg-white px-3 font-bold text-vault-ink"
                    defaultValue={registrationContact?.guardianPhone ?? ""}
                    maxLength={40}
                    name="guardianPhone"
                    placeholder="Optional"
                    type="tel"
                  />
                </label>

                <label className="grid min-w-0 gap-1 text-sm font-bold text-slate-600">
                  Relationship
                  <select
                    className="h-11 w-full min-w-0 rounded-md border border-slate-200 bg-white px-3 font-bold text-vault-ink"
                    defaultValue="Parent"
                    name="relationshipLabel"
                  >
                    <option>Parent</option>
                    <option>Guardian</option>
                    <option>Family member</option>
                    <option>Other verified adult</option>
                  </select>
                </label>

                {player.guardianUserId ? (
                  <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-bold leading-6 text-amber-800">
                    Creating or linking a different guardian clears any existing consent timestamp.
                  </p>
                ) : null}

                <button
                  className="inline-flex min-h-11 items-center justify-center rounded-md bg-vault-red px-4 text-sm font-black text-white transition hover:bg-red-700"
                  type="submit"
                >
                  Create and Link Guardian
                </button>
              </form>

              <form
                action={linkLeagueRosterGuardian}
                className="mt-5 grid min-w-0 gap-4 border-t border-slate-100 pt-5"
              >
                <input name="leagueId" type="hidden" value={league.id} />
                <input name="teamId" type="hidden" value={team.id} />
                <input name="playerId" type="hidden" value={player.id} />

                <div>
                  <div className="text-sm font-black uppercase text-vault-ink">
                    Existing related adult
                  </div>
                  <p className="mt-1 text-sm font-bold leading-5 text-slate-600">
                    Use this when the guardian already has a related team, league, or organization account.
                  </p>
                </div>

                <label className="grid min-w-0 gap-1 text-sm font-bold text-slate-600">
                  Guardian
                  <select
                    className="h-11 w-full min-w-0 rounded-md border border-slate-200 bg-white px-3 font-bold text-vault-ink"
                    defaultValue={player.guardianUserId ?? matchedGuardianUserId ?? ""}
                    name="guardianUserId"
                    required
                  >
                    <option value="">Choose verified adult</option>
                    {data.guardians.map((guardian) => (
                      <option key={guardian.id} value={guardian.id}>
                        {guardian.name}
                        {guardian.isTeamParent ? " · team parent" : ""} · {guardian.email}
                      </option>
                    ))}
                  </select>
                </label>

                <label className="grid min-w-0 gap-1 text-sm font-bold text-slate-600">
                  Relationship
                  <select
                    className="h-11 w-full min-w-0 rounded-md border border-slate-200 bg-white px-3 font-bold text-vault-ink"
                    defaultValue="Parent"
                    name="relationshipLabel"
                  >
                    <option>Parent</option>
                    <option>Guardian</option>
                    <option>Family member</option>
                    <option>Other verified adult</option>
                  </select>
                </label>

                {player.guardianUserId ? (
                  <p className="rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-bold leading-6 text-amber-800">
                    Changing the linked guardian clears any existing consent timestamp,
                    because consent must belong to the currently linked adult.
                  </p>
                ) : null}

                <button
                  className="inline-flex min-h-11 items-center justify-center rounded-md bg-vault-red px-4 text-sm font-black text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:bg-slate-300"
                  disabled={!data.guardians.length}
                  type="submit"
                >
                  Save Guardian Link
                </button>
              </form>
            </section>
            ) : null}

            {showConsentStep ? (
              <section className="min-w-0 rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
              <div className="text-xs font-black uppercase text-vault-red">
                Step 2
              </div>
              <h2 className="mt-2 text-2xl font-black">Record guardian consent</h2>
              <p className="mt-2 text-sm font-bold leading-6 text-slate-500">
                Consent is recorded only after the linked guardian relationship is verified.
                This unlocks parent invitation review without granting access automatically.
              </p>

              {player.guardianConsentAt ? (
                <div className="mt-5 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-bold leading-6 text-emerald-800">
                  Consent has already been recorded for the linked guardian.
                </div>
              ) : player.guardianUserId ? (
                <form action={recordLeagueRosterGuardianConsent} className="mt-5 grid min-w-0 gap-4">
                  <input name="leagueId" type="hidden" value={league.id} />
                  <input name="teamId" type="hidden" value={team.id} />
                  <input name="playerId" type="hidden" value={player.id} />

                  <label className="grid min-w-0 gap-1 text-sm font-bold text-slate-600">
                    Consent method
                    <select
                      className="h-11 w-full min-w-0 rounded-md border border-slate-200 bg-white px-3 font-bold text-vault-ink"
                      defaultValue="signed_paper_form"
                      name="consentMethod"
                      required
                    >
                      <option value="signed_paper_form">Signed paper form</option>
                      <option value="online_registration_agreement">
                        Online registration agreement
                      </option>
                      <option value="email_confirmation">Email confirmation</option>
                      <option value="in_person_verification">In-person verification</option>
                    </select>
                  </label>

                  <label className="grid min-w-0 gap-1 text-sm font-bold text-slate-600">
                    Source note
                    <textarea
                      className="min-h-24 w-full min-w-0 rounded-md border border-slate-200 bg-white px-3 py-2 font-bold text-vault-ink"
                      maxLength={240}
                      name="sourceNote"
                      placeholder="Example: Signed registration packet received at tryouts."
                    />
                  </label>

                  <button
                    className="inline-flex min-h-11 items-center justify-center rounded-md bg-vault-night px-4 text-sm font-black text-white transition hover:bg-black"
                    type="submit"
                  >
                    Record Consent
                  </button>
                </form>
              ) : (
                <div className="mt-5 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-bold leading-6 text-amber-800">
                  Link a verified guardian before recording consent.
                </div>
              )}
            </section>
            ) : null}

            <section className="min-w-0 rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
              <div className="text-xs font-black uppercase text-vault-red">
                Step 3
              </div>
              <h2 className="mt-2 text-2xl font-black">Queue parent invitation</h2>
              <p className="mt-2 text-sm font-bold leading-6 text-slate-500">
                Generate a matched invitation only for the linked guardian email. The
                invitation expires after seven days; this reveal link is shown once for
                copying.
              </p>

              <div className="mt-5 grid gap-2 text-sm">
                <Signal label="Guardian" value={player.guardianName ?? "Missing"} />
                <Signal label="Email" value={player.guardianEmail ?? "Missing"} />
                <Signal
                  label="Access"
                  value={player.guardianIsTeamParent ? "Parent access active" : "Invite required"}
                />
                <Signal
                  label="Invite"
                  value={formatInviteStatus(
                    player.parentInviteStatus,
                    player.parentInviteExpiresAt
                  )}
                />
              </div>

              {generatedParentInviteLink ? (
                <div className="mt-5 rounded-md border border-emerald-100 bg-emerald-50 p-4">
                  <div className="text-xs font-black uppercase text-emerald-700">
                    Invitation link ready
                  </div>
                  <p className="mt-2 break-all text-sm font-bold text-slate-700">
                    {generatedParentInviteLink}
                  </p>
                  <a
                    className="mt-3 inline-flex min-h-9 items-center rounded-md bg-vault-night px-3 text-xs font-black text-white"
                    href={generatedParentInviteLink}
                    rel="noreferrer"
                    target="_blank"
                  >
                    Open Invitation
                  </a>
                  <p className="mt-3 text-xs font-bold leading-5 text-slate-500">
                    Copy this link now. This reveal disappears after the page is
                    refreshed; the invitation itself remains valid until its expiry.
                  </p>
                </div>
              ) : null}

              <form action={queueLeagueRosterParentInvite} className="mt-5">
                <input name="leagueId" type="hidden" value={league.id} />
                <input name="teamId" type="hidden" value={team.id} />
                <input name="playerId" type="hidden" value={player.id} />
                <button
                  className="inline-flex min-h-11 w-full items-center justify-center rounded-md bg-vault-red px-4 text-sm font-black text-white transition hover:bg-red-700 disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500"
                  disabled={!canQueueParentInvite}
                  type="submit"
                >
                  {inviteButtonLabel}
                </button>
              </form>

              {!player.guardianUserId ? (
                <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-bold leading-6 text-amber-800">
                  Link a verified guardian before queueing parent access.
                </div>
              ) : !player.guardianConsentAt ? (
                <div className="mt-4 rounded-md border border-amber-200 bg-amber-50 px-3 py-2 text-sm font-bold leading-6 text-amber-800">
                  Record guardian consent before queueing parent access.
                </div>
              ) : player.guardianIsTeamParent ? (
                <div className="mt-4 rounded-md border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm font-bold leading-6 text-emerald-800">
                  This guardian already has parent portal access for the team.
                </div>
              ) : null}
            </section>
          </div>

          <aside className="grid min-w-0 content-start gap-4">
            <section className="min-w-0 rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
              <div className="text-xs font-black uppercase text-vault-red">
                Current status
              </div>
              <div className="mt-4 grid gap-2">
                <Signal label="Birthdate" value={formatDate(player.birthdate)} />
                <Signal
                  label="Guardian"
                  value={
                    player.guardianName || player.guardianEmail
                      ? [player.guardianName, player.guardianEmail].filter(Boolean).join(" · ")
                      : "Not linked"
                  }
                />
                <Signal
                  label="Consent"
                  value={player.guardianConsentAt ? "Recorded" : "Not recorded"}
                />
                <Signal
                  label="Invite"
                  value={formatInviteStatus(
                    player.parentInviteStatus,
                    player.parentInviteExpiresAt
                  )}
                />
              </div>
            </section>

            <section className="min-w-0 rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
              <div className="text-xs font-black uppercase text-vault-red">
                Audit posture
              </div>
              <p className="mt-2 text-sm font-bold leading-6 text-slate-500">
                Saving this form records the previous guardian, new guardian, player,
                athlete identity, relationship label, acting admin, and timestamp in the
                league team audit log.
              </p>
            </section>
          </aside>
        </section>
      </section>
    </main>
  );
}

function MetricPill({
  className = "",
  label,
  value
}: {
  className?: string;
  label: string;
  value: number | string;
}) {
  return (
    <div
      className={[
        "min-w-0 rounded-md bg-white px-2 py-2 shadow-[0_12px_28px_rgba(17,19,24,.14)] sm:min-w-24 sm:px-3",
        className
      ].join(" ")}
    >
      <div className="truncate text-sm font-black">{value}</div>
      <div className="mt-1 truncate text-[10px] text-slate-500">{label}</div>
    </div>
  );
}

function Signal({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="rounded-md bg-slate-50 px-3 py-2">
      <div className="text-[10px] font-black uppercase text-slate-400">{label}</div>
      <div className="mt-1 break-words font-black text-vault-ink">{value}</div>
    </div>
  );
}

function formatInviteStatus(status: string | null, expiresAt: string | null) {
  if (!status) {
    return "Not queued";
  }

  if (expiresAt && status !== "accepted") {
    return `${status.replaceAll("_", " ")} · expires ${formatDate(expiresAt.slice(0, 10))}`;
  }

  return status.replaceAll("_", " ");
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeZone: APP_TIME_ZONE
  }).format(new Date(`${value}T00:00:00Z`));
}
