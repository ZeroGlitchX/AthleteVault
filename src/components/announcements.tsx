import { AccountActions } from "@/components/account-actions";
import { APP_TIME_ZONE } from "@/lib/datetime";
import { TeamSwitcher } from "@/components/team-switcher";
import { TeamWorkspaceNav } from "@/components/team-workspace-nav";
import { AppHeaderBrand } from "@/components/app-header-brand";
import {
  createTeamAnnouncement,
  deleteAnnouncement,
  updateAnnouncement,
  removeQueuedTeamAnnouncement
} from "@/lib/actions/announcements";
import type { TeamAnnouncementsData } from "@/lib/dashboard";

export function TeamAnnouncementsView({ data }: { data: TeamAnnouncementsData }) {
  const activeTeam = data.dashboard.activeTeam;

  return (
    <main className="min-h-screen bg-[#eef2f7]">
      <header className="border-b border-white/10 bg-vault-night px-6 py-4 text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <AppHeaderBrand leagueNames={[activeTeam?.leagueName]} workspace="Coach Workspace" />
          <AccountActions context="Announcements" />
        </div>
      </header>

      <section className="mx-auto max-w-[1600px] px-4 py-6 sm:px-6">
        <div className="flex flex-col gap-5">
          {activeTeam ? (
            <TeamSwitcher
              activeTeamId={activeTeam.id}
              destination="news"
              teams={data.dashboard.teams}
            />
          ) : null}

          {activeTeam ? (
            <TeamWorkspaceNav
              activeSection="announcements"
              canAccessCoachingWorkspace={data.dashboard.canAccessCoachingWorkspace}
              canManageLeagueOperations={data.dashboard.canManageLeagueOperations}
              canManageTeamOperations={data.dashboard.canManageTeamOperations}
              gameId={data.dashboard.spotlight.gameId}
              leagueId={activeTeam.leagueId}
              teamId={activeTeam.id}
            />
          ) : null}

          <section className="relative overflow-hidden rounded-panel bg-[linear-gradient(115deg,#111318_0%,#23191e_54%,#bb171e_100%)] p-6 text-white shadow-[0_22px_55px_rgba(17,19,24,.13)] sm:p-8">
            <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-1/2 border-l border-white/10 bg-[linear-gradient(90deg,rgba(255,255,255,.12)_1px,transparent_1px),linear-gradient(0deg,rgba(255,255,255,.08)_1px,transparent_1px)] bg-[length:42px_42px] md:block" />
            <div className="relative z-10">
              <div className="text-xs font-black uppercase text-vault-gold">
                Team communication
              </div>
              <div className="mt-3 flex flex-wrap items-end justify-between gap-4">
                <div>
                  <h1 className="text-3xl font-black uppercase leading-none sm:text-5xl">
                    {activeTeam?.name ?? "Announcements"}
                  </h1>
                  <p className="mt-4 max-w-2xl text-slate-300">
                    Send team-scoped reminders and updates while keeping the official
                    schedule, roster, and stat workflows separate.
                  </p>
                </div>
                <div className="grid grid-cols-3 gap-3 text-center">
                  <Metric label="Recipients" value={data.recipientSummary.teamRecipients} />
                  <Metric label="Email ready" value={data.recipientSummary.emailEnabled} />
                  <Metric label="Posted" value={data.announcements.length} />
                </div>
              </div>
            </div>
          </section>

          <section className="grid gap-6 lg:grid-cols-[minmax(0,1fr)_360px]">
            <div className="grid gap-6">
              <AnnouncementComposer
                canPost={data.canPostAnnouncements}
                emailEnabled={data.recipientSummary.emailEnabled}
                teamId={activeTeam?.id ?? ""}
              />
              <AnnouncementList
                announcements={data.announcements}
                canPost={data.canPostAnnouncements}
                teamId={activeTeam?.id ?? ""}
              />
            </div>

            <aside className="h-fit rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
              <h2 className="text-2xl font-black">Delivery Queue</h2>
              <div className="mt-5 grid gap-3 text-sm">
                <Signal label="Scope" value="Team" />
                <Signal label="Channel" value="Email queued" />
                <Signal label="Replies" value="Off" />
                <Signal label="Provider" value="Planned" />
              </div>
              <div className="mt-5 rounded-panel border border-slate-200 bg-slate-50 p-4">
                <div className="text-xs font-black uppercase text-slate-500">
                  Delivery status
                </div>
                <p className="mt-2 text-sm font-bold leading-6 text-slate-600">
                  Messages are recorded as outbound delivery intent until a provider is connected.
                </p>
              </div>
            </aside>
          </section>
        </div>
      </section>
    </main>
  );
}

function AnnouncementComposer({
  canPost,
  emailEnabled,
  teamId
}: {
  canPost: boolean;
  emailEnabled: number;
  teamId: string;
}) {
  return (
    <article className="rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex flex-wrap items-start justify-between gap-3">
        <div>
          <h2 className="text-2xl font-black">Team Announcement</h2>
          <p className="mt-1 text-sm font-bold text-slate-500">
            Queues email delivery for {emailEnabled} team contacts
          </p>
        </div>
        <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-black uppercase text-slate-600">
          One-way
        </span>
      </div>

      <form action={createTeamAnnouncement} className="mt-5 grid gap-4">
        <input name="teamId" type="hidden" value={teamId} />
        <label className="grid gap-2 text-sm font-black text-slate-700">
          Title
          <input
            className="min-h-11 rounded-md border border-slate-200 bg-white px-3 text-sm font-bold text-vault-ink outline-none transition focus:border-vault-red focus:ring-4 focus:ring-vault-red/10 disabled:bg-slate-100"
            disabled={!canPost}
            maxLength={120}
            name="title"
            placeholder="Practice reminder"
            required
          />
        </label>
        <label className="grid gap-2 text-sm font-black text-slate-700">
          Message
          <textarea
            className="min-h-32 rounded-md border border-slate-200 bg-white px-3 py-3 text-sm font-bold leading-6 text-vault-ink outline-none transition focus:border-vault-red focus:ring-4 focus:ring-vault-red/10 disabled:bg-slate-100"
            disabled={!canPost}
            maxLength={1200}
            name="body"
            placeholder="Please update availability before noon."
            required
          />
        </label>
        <button
          className="min-h-11 rounded-md bg-vault-red px-4 text-sm font-black text-white shadow-[0_10px_22px_rgba(187,23,30,.22)] transition hover:bg-[#a70f15] disabled:cursor-not-allowed disabled:bg-slate-300 disabled:text-slate-500 disabled:shadow-none"
          disabled={!canPost}
          type="submit"
        >
          Queue Team Announcement
        </button>
      </form>
    </article>
  );
}

function AnnouncementList({
  announcements,
  canPost,
  teamId
}: {
  announcements: TeamAnnouncementsData["announcements"];
  canPost: boolean;
  teamId: string;
}) {
  return (
    <article className="overflow-hidden rounded-panel border border-slate-200 bg-white shadow-sm">
      <div className="border-b border-slate-200 p-5">
        <h2 className="text-2xl font-black">Recent Announcements</h2>
        <p className="mt-1 text-sm font-bold text-slate-500">
          Team and league messages with queued outbound delivery counts
        </p>
      </div>
      {announcements.length > 0 ? (
        <div className="divide-y-2 divide-vault-red/60">
          {announcements.map((announcement) => (
            <article className="grid gap-3 p-5" key={announcement.id}>
              <div className="flex flex-wrap items-start justify-between gap-3">
                <div>
                  <span
                    className={
                      announcement.scopeType === "league"
                        ? "inline-flex items-center rounded-full bg-vault-night px-2 py-1 text-[10px] font-black uppercase text-white"
                        : "inline-flex items-center rounded-full bg-red-50 px-2 py-1 text-[10px] font-black uppercase text-vault-red"
                    }
                  >
                    {announcement.scopeType === "league"
                      ? "League Announcement"
                      : "Team Announcement"}
                  </span>
                  <h3 className="mt-2 text-lg font-black">{announcement.title}</h3>
                  <p className="mt-1 text-xs font-black uppercase text-slate-400">
                    {announcement.authorName} · {formatDateTime(announcement.createdAt)}
                  </p>
                </div>
                <div className="flex flex-wrap items-center gap-2">
                  <Badge label="Queued" value={announcement.queuedCount} />
                  <Badge label="Sent" value={announcement.sentCount} />
                  {canPost && announcement.canRemove ? (
                    <form action={removeQueuedTeamAnnouncement}>
                      <input name="teamId" type="hidden" value={teamId} />
                      <input name="announcementId" type="hidden" value={announcement.id} />
                      <button
                        className="min-h-7 rounded-full border border-red-100 bg-red-50 px-3 text-xs font-black text-vault-red transition hover:border-vault-red hover:bg-white"
                        type="submit"
                      >
                        Remove Queued
                      </button>
                    </form>
                  ) : null}
                </div>
              </div>
              <p className="max-w-3xl text-sm font-bold leading-6 text-slate-600">
                {announcement.body}
              </p>
              {announcement.canEdit || announcement.canDelete ? (
                <AnnouncementOwnerControls
                  announcement={announcement}
                  teamId={teamId}
                />
              ) : null}
            </article>
          ))}
        </div>
      ) : (
        <div className="p-5 text-sm font-bold text-slate-500">
          No announcements have been posted for this team yet.
        </div>
      )}
    </article>
  );
}

function AnnouncementOwnerControls({
  announcement,
  teamId
}: {
  announcement: TeamAnnouncementsData["announcements"][number];
  teamId: string;
}) {
  return (
    <div className="grid gap-3 rounded-panel border border-slate-200 bg-slate-50 p-3">
      {announcement.canEdit ? (
        <details>
          <summary className="inline-flex min-h-11 w-full cursor-pointer list-none items-center justify-center rounded-md bg-vault-night px-4 text-center text-xs font-black uppercase text-white shadow-[0_10px_22px_rgba(17,19,24,.18)] transition hover:bg-black sm:w-56 [&::-webkit-details-marker]:hidden">
            Edit announcement
          </summary>
          <form action={updateAnnouncement} className="mt-3 grid gap-3">
            <input name="teamId" type="hidden" value={teamId} />
            <input name="announcementId" type="hidden" value={announcement.id} />
            <input name="scopeId" type="hidden" value={announcement.scopeId} />
            <input
              name="scopeType"
              type="hidden"
              value={announcement.scopeType ?? "team"}
            />
            <label className="grid gap-1 text-xs font-black uppercase text-slate-500">
              Title
              <input
                className="min-h-10 rounded-md border border-slate-200 bg-white px-3 text-sm font-bold normal-case text-vault-ink"
                defaultValue={announcement.title}
                maxLength={120}
                name="title"
                required
              />
            </label>
            <label className="grid gap-1 text-xs font-black uppercase text-slate-500">
              Message
              <textarea
                className="min-h-28 rounded-md border border-slate-200 bg-white px-3 py-2 text-sm font-bold leading-6 normal-case text-vault-ink"
                defaultValue={announcement.body}
                maxLength={1200}
                name="body"
                required
              />
            </label>
            <button
              className="min-h-11 w-full rounded-md bg-vault-night px-4 text-center text-sm font-black text-white shadow-[0_10px_22px_rgba(17,19,24,.18)] transition hover:bg-black sm:w-56"
              type="submit"
            >
              Save Changes
            </button>
          </form>
        </details>
      ) : null}

      {announcement.canDelete ? (
        <form action={deleteAnnouncement}>
          <input name="teamId" type="hidden" value={teamId} />
          <input name="announcementId" type="hidden" value={announcement.id} />
          <input name="scopeId" type="hidden" value={announcement.scopeId} />
          <input
            name="scopeType"
            type="hidden"
            value={announcement.scopeType ?? "team"}
          />
          <button
            className="min-h-11 w-full rounded-md bg-vault-red px-4 text-center text-sm font-black text-white shadow-[0_10px_22px_rgba(187,23,30,.22)] transition hover:bg-[#a70f15] sm:w-56"
            type="submit"
          >
            Delete Announcement
          </button>
        </form>
      ) : null}
    </div>
  );
}

function Metric({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="min-w-24 rounded-md bg-white px-3 py-2 text-vault-ink shadow-[0_12px_28px_rgba(17,19,24,.14)]">
      <div className="text-xl font-black">{value}</div>
      <div className="mt-1 text-[10px] font-black uppercase text-slate-500">{label}</div>
    </div>
  );
}

function Signal({ label, value }: { label: string; value: string | number }) {
  return (
    <div className="flex items-center justify-between gap-4 rounded-md border border-slate-200 bg-slate-50 px-3 py-2">
      <span className="font-black text-slate-500">{label}</span>
      <span className="text-right font-black text-vault-ink">{value}</span>
    </div>
  );
}

function Badge({ label, value }: { label: string; value: number }) {
  return (
    <span className="rounded-full bg-slate-100 px-3 py-1 text-xs font-black text-slate-600">
      {label}: {value}
    </span>
  );
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: APP_TIME_ZONE
  }).format(new Date(value));
}
