import Link from "next/link";
import { getReferenceDate } from "@/lib/datetime";
import { AccountActions } from "@/components/account-actions";
import { TeamSwitcher } from "@/components/team-switcher";
import { TeamWorkspaceNav } from "@/components/team-workspace-nav";
import { AppHeaderBrand } from "@/components/app-header-brand";
import { queueParentInvite, revokeParentInvite } from "@/lib/actions/parent-invites";
import { retirePlayerFromRoster, updatePlayerProfile } from "@/lib/actions/players";
import { PlayerGuardianFields } from "@/components/player-guardian-fields";
import type { PlayerEditData, RosterPlayer } from "@/lib/dashboard";

type PlayerEditViewProps = Omit<PlayerEditData, "player"> & {
  generatedParentInviteLink: string | null;
  player: RosterPlayer;
};

export function PlayerEditView({
  dashboard,
  player,
  guardians,
  generatedParentInviteLink
}: PlayerEditViewProps) {
  const activeTeam = dashboard.activeTeam;
  const playerAge = getAge(player.birthdate);
  const needsGuardian = playerAge < 13;
  const parentAccessState = getParentAccessState(player);
  const canQueueParentInvite = Boolean(
    player.guardianUserId &&
      player.guardianEmail &&
      player.guardianConsentAt &&
      !player.guardianIsTeamParent &&
      player.parentInviteStatus !== "accepted"
  );
  const parentInviteButtonLabel =
    player.parentInviteStatus === "queued" || player.parentInviteStatus === "sent"
      ? "Reissue Parent Invite Link"
      : "Generate Parent Invite";
  const canRevokeParentInvite =
    player.parentInviteStatus === "queued" || player.parentInviteStatus === "sent";

  return (
    <main className="min-h-screen bg-[#eef2f7]">
      <header className="border-b border-white/10 bg-vault-night px-6 py-4 text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <AppHeaderBrand leagueNames={[activeTeam?.leagueName]} workspace="Coach Workspace" />
          <AccountActions context="Edit Player" />
        </div>
      </header>

      <section className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6">
        <div className="flex flex-col gap-5">
          {activeTeam ? (
            <TeamSwitcher
              activeTeamId={activeTeam.id}
              destination="roster"
              teams={dashboard.teams}
            />
          ) : null}

          {activeTeam ? (
            <TeamWorkspaceNav
              activeSection="edit-player"
              canAccessCoachingWorkspace={dashboard.canAccessCoachingWorkspace}
              canManageLeagueOperations={dashboard.canManageLeagueOperations}
              canManageTeamOperations={dashboard.canManageTeamOperations}
              extraItems={[
                {
                  key: "player",
                  label: "Player",
                  href: `/teams/${activeTeam.id}/roster/${player.id}`,
                  icon: "player"
                },
                {
                  key: "edit-player",
                  label: "Edit",
                  href: `/teams/${activeTeam.id}/roster/${player.id}/edit`,
                  icon: "settings"
                }
              ]}
              leagueId={activeTeam.leagueId}
              teamId={activeTeam.id}
            />
          ) : null}

          <section className="relative overflow-hidden rounded-panel bg-[linear-gradient(115deg,#111318_0%,#23191e_54%,#bb171e_100%)] p-6 text-white shadow-[0_22px_55px_rgba(17,19,24,.13)] sm:p-8">
            <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-1/2 border-l border-white/10 bg-[linear-gradient(90deg,rgba(255,255,255,.12)_1px,transparent_1px),linear-gradient(0deg,rgba(255,255,255,.08)_1px,transparent_1px)] bg-[length:42px_42px] md:block" />
            <div className="relative z-10">
              <div className="text-xs font-black uppercase text-vault-gold">
                Roster accuracy
              </div>
              <h1 className="mt-3 text-4xl font-black uppercase leading-none sm:text-5xl">
                {player.name}
              </h1>
              <p className="mt-4 max-w-2xl text-slate-300">
                Update profile, guardian, consent, and basketball tags before the player
                flows into schedules, scorekeeping, parent views, and bench notes.
              </p>
            </div>
          </section>

          <section className="grid items-start gap-6 xl:grid-cols-[minmax(0,1fr)_360px]">
            <article className="self-start rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-2xl font-black">Player Profile</h2>
              <form action={updatePlayerProfile} className="mt-5 grid gap-4">
                <input name="teamId" type="hidden" value={activeTeam?.id ?? ""} />
                <input name="playerId" type="hidden" value={player.id} />

                <div className="grid gap-4 md:grid-cols-[1fr_120px]">
                  <TextField defaultValue={player.name} label="Player name" name="name" required />
                  <TextField
                    defaultValue={player.jersey ?? ""}
                    label="Jersey"
                    max={999}
                    min={0}
                    name="jersey"
                    type="number"
                  />
                </div>

                <div className="grid gap-4 md:grid-cols-3">
                  <TextField defaultValue={player.position ?? ""} label="Position" name="position" />
                  <TextField
                    defaultValue={player.heightIn ?? ""}
                    label="Height"
                    max={96}
                    min={36}
                    name="heightIn"
                    type="number"
                  />
                  <TextField
                    defaultValue={player.birthdate}
                    label="Birthdate"
                    name="birthdate"
                    required
                    type="date"
                  />
                </div>

                <PlayerGuardianFields
                  consentRecorded={Boolean(player.guardianConsentAt)}
                  guardianUserId={player.guardianUserId}
                  guardians={guardians}
                />

                <div className="rounded-panel border border-slate-200 bg-slate-50 p-4">
                  <label className="flex items-start gap-3 text-sm font-bold text-slate-600">
                    <input
                      className="mt-1"
                      defaultChecked={player.ageException}
                      name="ageException"
                      type="checkbox"
                    />
                    <span>Age exception</span>
                  </label>
                </div>

                <label className="grid gap-1 text-sm font-bold text-slate-600">
                  Skill tags
                  <input
                    className="h-11 rounded-md border border-slate-200 bg-white px-3 font-bold text-vault-ink"
                    defaultValue={player.skillTags.join(", ")}
                    name="skillTags"
                    placeholder="ball_pressure, shooter, rebounder"
                  />
                </label>

                <label className="grid gap-1 text-sm font-bold text-slate-600">
                  Notes
                  <textarea
                    className="min-h-28 rounded-md border border-slate-200 bg-white px-3 py-2 font-medium text-vault-ink"
                    defaultValue={player.notes ?? ""}
                    name="notes"
                  />
                </label>

                <div className="flex flex-wrap gap-3">
                  <button
                    className="min-h-11 rounded-md bg-vault-red px-5 text-sm font-black text-white transition hover:bg-[#a70f15]"
                    type="submit"
                  >
                    Save Player
                  </button>
                  <Link
                    className="inline-flex min-h-11 items-center rounded-md border border-slate-200 bg-white px-5 text-sm font-black text-slate-600 hover:bg-slate-50"
                    href={`/teams/${activeTeam?.id ?? ""}/roster/${player.id}`}
                  >
                    Cancel
                  </Link>
                </div>
              </form>
            </article>

            <aside className="grid content-start gap-5">
              {player.rosterStatus === "active" ? (
                <article className="rounded-panel border border-red-100 bg-white p-5 shadow-sm">
                  <h2 className="text-2xl font-black">Roster Status</h2>
                  <p className="mt-2 text-sm font-bold leading-6 text-slate-500">
                    Retiring removes this player from active roster and new planning or
                    game-record workflows while preserving their history.
                  </p>
                  <form action={retirePlayerFromRoster} className="mt-4 grid gap-3">
                    <input name="teamId" type="hidden" value={activeTeam?.id ?? ""} />
                    <input name="playerId" type="hidden" value={player.id} />
                    <label className="grid gap-1 text-sm font-bold text-slate-600">
                      Retirement note
                      <input
                        className="h-11 rounded-md border border-slate-200 bg-white px-3 font-bold text-vault-ink"
                        maxLength={240}
                        name="retirementNote"
                        placeholder="Moved teams, season ended, duplicate entry"
                      />
                    </label>
                    <button
                      className="min-h-10 rounded-md border border-red-100 bg-red-50 px-4 text-sm font-black text-vault-red transition hover:border-vault-red hover:bg-white"
                      type="submit"
                    >
                      Retire from Active Roster
                    </button>
                  </form>
                </article>
              ) : (
                <article className="rounded-panel border border-amber-100 bg-amber-50 p-5 text-amber-800 shadow-sm">
                  <h2 className="text-xl font-black">Retired Player</h2>
                  <p className="mt-2 text-sm font-bold leading-6">
                    This player is preserved for history and hidden from active roster workflows.
                  </p>
                </article>
              )}
              <article className="rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-2xl font-black">Readiness</h2>
                <div className="mt-5 grid gap-3 text-sm">
                  <Signal label="Age" value={playerAge} />
                  <Signal label="Under 13" value={needsGuardian ? "Yes" : "No"} />
                  <Signal label="Guardian" value={player.guardianName ?? "Missing"} />
                  <Signal label="Consent" value={player.guardianConsentAt ? "Recorded" : "Missing"} />
                  <Signal label="Parent portal" value={parentAccessState} />
                </div>
              </article>

              <article className="rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-2xl font-black">Parent Access</h2>
                <p className="mt-2 text-sm font-bold leading-6 text-slate-500">
                  Queue access intent after the guardian is linked and consent is recorded.
                  Real email delivery and parent acceptance stay deferred until auth is hardened.
                </p>
                <div className="mt-5 grid gap-3 text-sm">
                  <Signal label="Guardian" value={player.guardianName ?? "Missing"} />
                  <Signal label="Email" value={player.guardianEmail ?? "Missing"} />
                  <Signal label="Invite" value={parentAccessState} />
                  {player.parentInviteCreatedAt ? (
                    <Signal label="Created" value={formatDateTime(player.parentInviteCreatedAt)} />
                  ) : null}
                  {player.parentInviteExpiresAt ? (
                    <Signal label="Expires" value={formatDateTime(player.parentInviteExpiresAt)} />
                  ) : null}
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
                <div className="mt-5 grid gap-3">
                  <form action={queueParentInvite}>
                    <input name="teamId" type="hidden" value={activeTeam?.id ?? ""} />
                    <input name="playerId" type="hidden" value={player.id} />
                    <button
                      className="min-h-10 w-full rounded-md bg-vault-red px-4 text-sm font-black text-white shadow-[0_10px_22px_rgba(187,23,30,.22)] transition hover:bg-[#a70f15] disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500 disabled:shadow-none"
                      disabled={!canQueueParentInvite}
                      type="submit"
                    >
                      {parentInviteButtonLabel}
                    </button>
                  </form>
                  {canRevokeParentInvite ? (
                    <form action={revokeParentInvite}>
                      <input name="teamId" type="hidden" value={activeTeam?.id ?? ""} />
                      <input name="playerId" type="hidden" value={player.id} />
                      <button
                        className="min-h-10 w-full rounded-md border border-slate-200 bg-white px-4 text-sm font-black text-slate-600 transition hover:border-vault-red hover:text-vault-red"
                        type="submit"
                      >
                        Revoke Invitation
                      </button>
                    </form>
                  ) : null}
                </div>
              </article>

              {needsGuardian && !player.guardianName ? (
                <article className="rounded-panel border border-red-100 bg-red-50 p-5 text-vault-red shadow-sm">
                  <h2 className="text-xl font-black">Guardian Needed</h2>
                  <p className="mt-2 text-sm font-bold leading-6">
                    This player is under 13. Link a guardian before recording consent or
                    enabling parent-facing workflows.
                  </p>
                </article>
              ) : null}

              <article className="rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-2xl font-black">Guardian Options</h2>
                <div className="mt-4 grid gap-2">
                  {guardians.slice(0, 5).map((guardian) => (
                    <div className="rounded-md bg-slate-50 p-3" key={guardian.id}>
                      <div className="text-sm font-black">{guardian.name}</div>
                      <div className="mt-1 text-xs font-bold text-slate-500">
                        {guardian.isTeamParent ? "Team parent" : guardian.email}
                      </div>
                    </div>
                  ))}
                </div>
              </article>
            </aside>
          </section>
        </div>
      </section>
    </main>
  );
}

function getParentAccessState(player: RosterPlayer) {
  if (!player.guardianUserId) {
    return "Missing guardian";
  }

  if (!player.guardianConsentAt) {
    return "Consent needed";
  }

  if (!player.guardianIsTeamParent) {
    if (player.parentInviteStatus === "sent") {
      return "Invite ready";
    }

    if (player.parentInviteStatus === "queued") {
      return "Invite queued";
    }

    return "Invite pending";
  }

  return "Ready";
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en", {
    dateStyle: "medium",
    timeStyle: "short"
  }).format(new Date(value));
}

function TextField({
  defaultValue,
  label,
  max,
  min,
  name,
  required,
  type = "text"
}: {
  defaultValue: string | number;
  label: string;
  max?: number;
  min?: number;
  name: string;
  required?: boolean;
  type?: string;
}) {
  return (
    <label className="grid gap-1 text-sm font-bold text-slate-600">
      {label}
      <input
        className="h-11 rounded-md border border-slate-200 bg-white px-3 font-bold text-vault-ink"
        defaultValue={defaultValue}
        max={max}
        min={min}
        name={name}
        required={required}
        type={type}
      />
    </label>
  );
}

function Signal({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-2 last:border-0 last:pb-0">
      <span className="font-bold text-slate-500">{label}</span>
      <span className="text-right font-black">{value}</span>
    </div>
  );
}

function getAge(birthdate: string) {
  const birth = new Date(`${birthdate}T00:00:00Z`);
  const today = getReferenceDate();
  let age = today.getUTCFullYear() - birth.getUTCFullYear();
  const monthDelta = today.getUTCMonth() - birth.getUTCMonth();

  if (monthDelta < 0 || (monthDelta === 0 && today.getUTCDate() < birth.getUTCDate())) {
    age -= 1;
  }

  return age;
}
