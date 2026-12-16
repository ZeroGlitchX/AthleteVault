import Link from "next/link";
import { APP_TIME_ZONE, getReferenceDate } from "@/lib/datetime";
import { AccountActions } from "@/components/account-actions";
import { TeamSwitcher } from "@/components/team-switcher";
import { TeamWorkspaceNav } from "@/components/team-workspace-nav";
import { AppHeaderBrand } from "@/components/app-header-brand";
import type { PlayerDetailData, RosterPlayer } from "@/lib/dashboard";

type PlayerDetailViewProps = Omit<PlayerDetailData, "player"> & {
  player: RosterPlayer;
};

export function PlayerDetailView({
  dashboard,
  player,
  gameLogs,
  summary
}: PlayerDetailViewProps) {
  const activeTeam = dashboard.activeTeam;

  return (
    <main className="min-h-screen bg-[#eef2f7]">
      <header className="border-b border-white/10 bg-vault-night px-6 py-4 text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <AppHeaderBrand leagueNames={[activeTeam?.leagueName]} workspace="Coach Workspace" />
          <AccountActions context="Player Profile" />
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
              activeSection="player"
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
                ...(dashboard.canManageTeamOperations
                  ? [
                      {
                        key: "edit-player",
                        label: "Edit",
                        href: `/teams/${activeTeam.id}/roster/${player.id}/edit`,
                        icon: "settings" as const
                      }
                    ]
                  : [])
              ]}
              leagueId={activeTeam.leagueId}
              teamId={activeTeam.id}
            />
          ) : null}

          <section className="relative overflow-hidden rounded-panel bg-[linear-gradient(115deg,#111318_0%,#23191e_54%,#bb171e_100%)] p-6 text-white shadow-[0_22px_55px_rgba(17,19,24,.13)] sm:p-8">
            <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-1/2 border-l border-white/10 bg-[linear-gradient(90deg,rgba(255,255,255,.12)_1px,transparent_1px),linear-gradient(0deg,rgba(255,255,255,.08)_1px,transparent_1px)] bg-[length:42px_42px] md:block" />
            <div className="relative z-10">
              <div className="text-xs font-black uppercase text-vault-gold">
                Player profile
              </div>
              <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <div className="mb-3 inline-grid h-14 w-14 place-items-center rounded-full bg-white text-xl font-black text-vault-night">
                    {player.jersey ?? "--"}
                  </div>
                  <h1 className="text-4xl font-black uppercase leading-none sm:text-5xl">
                    {player.name}
                  </h1>
                  {player.rosterStatus === "retired" ? (
                    <div className="mt-3 inline-flex rounded-full bg-white px-3 py-1 text-xs font-black uppercase text-vault-red">
                      Retired from active roster
                    </div>
                  ) : null}
                  <p className="mt-4 max-w-2xl text-slate-300">
                    {player.position ?? "Position TBD"} · Age {getAge(player.birthdate)} ·{" "}
                    {activeTeam?.name}
                  </p>
                </div>
                <div className="grid grid-cols-3 gap-3 text-center">
                  <Metric label="Games" value={summary.gamesLogged} />
                  <Metric label="Avg Min" value={summary.avgMinutes ?? "--"} />
                  <Metric label="Flags" value={summary.playTimeViolations} />
                </div>
              </div>
            </div>
          </section>

          <section className="grid items-start gap-6 lg:grid-cols-[1fr_340px]">
            <article className="self-start overflow-hidden rounded-panel border border-slate-200 bg-white shadow-sm">
              <div className="border-b border-slate-200 p-5">
                <h2 className="text-2xl font-black">Game History</h2>
                <p className="mt-1 text-sm font-bold text-slate-500">
                  Minutes, box-score stats, fouls, and equal-play flags
                </p>
              </div>
              {gameLogs.length ? (
                <div className="divide-y divide-slate-100">
                  {gameLogs.map((log) => (
                    <div className="grid gap-4 p-5 md:grid-cols-[110px_1fr_220px]" key={log.gameId}>
                      <div className="rounded-panel bg-slate-100 p-3 text-center">
                        <div className="text-xs font-black uppercase text-slate-500">
                          {formatMonth(log.startsAt)}
                        </div>
                        <div className="text-3xl font-black">{formatDay(log.startsAt)}</div>
                        <div className="text-xs font-black text-slate-500">{log.outcome ?? "TBD"}</div>
                      </div>
                      <div>
                        <div className="flex flex-wrap items-center gap-2">
                          <h3 className="text-lg font-black">vs. {log.opponent}</h3>
                          {log.score ? (
                            <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-black text-slate-600">
                              {log.score}
                            </span>
                          ) : null}
                          {log.playTimeViolation ? (
                            <span className="rounded-full bg-red-50 px-2 py-1 text-xs font-black text-vault-red">
                              Minute flag
                            </span>
                          ) : null}
                        </div>
                        {log.notes ? (
                          <p className="mt-3 text-sm leading-6 text-slate-600">{log.notes}</p>
                        ) : null}
                      </div>
                      <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-sm">
                        <Stat label="Min" value={log.minutes} />
                        <Stat label="Pts" value={log.points} />
                        <Stat label="Reb" value={log.rebounds} />
                        <Stat label="Ast" value={log.assists} />
                        <Stat label="Fouls" value={log.fouls} />
                        <Stat label="+/-" value={log.plusMinus ?? "--"} />
                      </div>
                    </div>
                  ))}
                </div>
              ) : (
                <p className="p-5 text-sm font-bold text-slate-500">
                  No game stats logged for this player yet.
                </p>
              )}
            </article>

            <aside className="grid gap-6">
              <ProfileCard
                canManage={dashboard.canManageTeamOperations}
                player={player}
                teamId={activeTeam?.id ?? ""}
              />
              <article className="rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
                <h2 className="text-2xl font-black">Stat Summary</h2>
                <div className="mt-5 grid gap-3 text-sm">
                  <Signal label="Avg points" value={summary.avgPoints ?? "--"} />
                  <Signal label="Avg rebounds" value={summary.avgRebounds ?? "--"} />
                  <Signal label="Total fouls" value={summary.totalFouls} />
                  <Signal label="Minute flags" value={summary.playTimeViolations} />
                </div>
              </article>
            </aside>
          </section>
        </div>
      </section>
    </main>
  );
}

function ProfileCard({
  canManage,
  player,
  teamId
}: {
  canManage: boolean;
  player: RosterPlayer;
  teamId: string;
}) {
  return (
    <article className="rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-start justify-between gap-3">
        <h2 className="text-2xl font-black">Profile</h2>
        {canManage ? (
          <Link
            className="rounded-md bg-vault-night px-3 py-2 text-sm font-black text-white hover:bg-black"
            href={`/teams/${teamId}/roster/${player.id}/edit`}
          >
            Edit
          </Link>
        ) : null}
      </div>
      <div className="mt-5 grid gap-3 text-sm">
        <Signal label="Guardian" value={player.guardianName ?? "Not linked"} />
        <Signal label="Parent portal" value={getParentAccessState(player)} />
        <Signal label="Roster status" value={formatStatus(player.rosterStatus)} />
        <Signal label="Consent" value={player.guardianConsentAt ? "Recorded" : "Missing"} />
        <Signal label="Age exception" value={player.ageException ? "Yes" : "No"} />
        <Signal label="Warning" value={player.isGhost ? "Never attended" : "None"} />
        {player.retiredAt ? (
          <Signal label="Retired" value={formatDateTime(player.retiredAt)} />
        ) : null}
      </div>
      <div className="mt-5 flex flex-wrap gap-2">
        {player.skillTags.length ? (
          player.skillTags.map((tag) => (
            <span className="rounded-full bg-slate-100 px-2 py-1 text-xs font-black text-slate-500" key={tag}>
              {tag.replaceAll("_", " ")}
            </span>
          ))
        ) : (
          <span className="text-xs font-bold text-slate-400">No tags yet</span>
        )}
      </div>
      {player.notes ? (
        <p className="mt-5 text-sm leading-6 text-slate-600">{player.notes}</p>
      ) : null}
    </article>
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

function Metric({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="min-w-24 rounded-md bg-white px-3 py-2 text-vault-ink shadow-[0_12px_28px_rgba(17,19,24,.14)]">
      <div className="text-xl font-black">{value}</div>
      <div className="mt-1 text-[10px] font-black uppercase text-slate-500">{label}</div>
    </div>
  );
}

function Stat({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex items-center justify-between border-b border-slate-100 pb-2">
      <span className="font-bold text-slate-500">{label}</span>
      <span className="font-black">{value}</span>
    </div>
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

function formatMonth(value: string) {
  return new Intl.DateTimeFormat("en-US", { month: "short", timeZone: APP_TIME_ZONE }).format(new Date(value));
}

function formatDay(value: string) {
  return new Intl.DateTimeFormat("en-US", { day: "numeric", timeZone: APP_TIME_ZONE }).format(new Date(value));
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    year: "numeric",
    timeZone: APP_TIME_ZONE
  }).format(new Date(value));
}

function formatStatus(status: string) {
  return status
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}
