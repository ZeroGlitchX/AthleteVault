import Link from "next/link";
import { APP_TIME_ZONE } from "@/lib/datetime";
import { AccountActions } from "@/components/account-actions";
import { getCurrentUser } from "@/lib/current-user";
import { getWorkspaceHomeData, type WorkspaceScorekeeperGame } from "@/lib/workspaces";

export const dynamic = "force-dynamic";

export default async function WorkspacesPage() {
  const currentUser = await getCurrentUser("spectator");
  const data = await getWorkspaceHomeData(currentUser.id);
  const workspaceCount =
    (data.platformAdmin ? 1 : 0) +
    data.leagueAdminLeagues.length +
    data.coachedTeams.length +
    (data.parentTeamCount > 0 ? 1 : 0) +
    data.scorekeeperGames.length;

  return (
    <main className="min-h-screen bg-[#eef2f7] text-vault-ink">
      <header className="border-b border-white/10 bg-vault-night px-5 py-4 text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <Link className="flex min-w-0 items-center gap-3" href="/">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-vault-red text-sm font-black">
              AV
            </div>
            <div className="min-w-0">
              <div className="truncate text-xl font-black leading-none">AthleteVault</div>
              <div className="mt-1 text-xs font-black uppercase text-vault-gold">
                Workspace Home
              </div>
            </div>
          </Link>
          <AccountActions context="Workspace Home" />
        </div>
      </header>

      <section className="mx-auto grid max-w-7xl gap-6 px-4 py-7 sm:px-6">
        <section className="relative overflow-hidden rounded-panel bg-[linear-gradient(115deg,#111318_0%,#24191e_58%,#bb171e_100%)] p-6 text-white shadow-[0_22px_55px_rgba(17,19,24,.13)] sm:p-8">
          <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-1/2 border-l border-white/10 bg-[linear-gradient(90deg,rgba(255,255,255,.12)_1px,transparent_1px),linear-gradient(0deg,rgba(255,255,255,.08)_1px,transparent_1px)] bg-[length:42px_42px] md:block" />
          <div className="relative z-10">
            <div className="text-xs font-black uppercase text-vault-gold">
              Signed in as {currentUser.name}
            </div>
            <h1 className="mt-3 text-4xl font-black uppercase leading-none sm:text-5xl">
              Choose Workspace
            </h1>
            <p className="mt-4 max-w-3xl text-sm font-bold leading-6 text-slate-300">
              Pick the role you need right now. This keeps coaches, parents, scorekeepers,
              and league operators from landing in the wrong workspace when one person
              wears multiple hats.
            </p>
          </div>
        </section>

        {workspaceCount ? (
          <section className="grid gap-4 lg:grid-cols-2">
            {data.platformAdmin ? (
              <WorkspaceCard
                eyebrow="Platform"
                href="/platform-admin"
                title="Platform Console"
                body="Provision leagues, review platform roles, and manage emergency administrative access."
                cta="Open Platform Console"
                tone="amber"
              />
            ) : null}

            {data.leagueAdminLeagues.map((league) => (
              <WorkspaceCard
                body={`League-wide setup and operations for ${league.organizationName}.`}
                cta="Open League Ops"
                eyebrow="League Ops"
                href={`/leagues/${league.id}/admin`}
                key={league.id}
                title={league.name}
              />
            ))}

            {data.coachedTeams.map((team) => (
              <TeamWorkspaceCard key={team.id} team={team} />
            ))}

            {data.parentTeamCount > 0 ? (
              <WorkspaceCard
                body={`${data.parentTeamCount} linked team${data.parentTeamCount === 1 ? "" : "s"} available for schedule, announcements, and standings.`}
                cta="Open Parent Portal"
                eyebrow="Parent"
                href="/parent"
                title="Parent Portal"
                tone="soft"
              />
            ) : null}

            {data.scorekeeperGames.map((game) => (
              <ScorekeeperWorkspaceCard game={game} key={game.gameId} />
            ))}
          </section>
        ) : (
          <section className="rounded-panel border border-slate-200 bg-white p-6 shadow-sm">
            <div className="text-xs font-black uppercase text-vault-red">
              No workspace assigned
            </div>
            <h2 className="mt-2 text-2xl font-black">Access has not been granted yet</h2>
            <p className="mt-2 max-w-2xl text-sm font-bold leading-6 text-slate-500">
              Ask a league or team administrator to invite this account to the correct
              team, league, parent portal, or scorekeeper assignment.
            </p>
          </section>
        )}
      </section>
    </main>
  );
}

function TeamWorkspaceCard({
  team
}: {
  team: {
    id: string;
    leagueName: string | null;
    name: string;
    organizationName: string;
    role: "team_head_coach" | "team_assistant_coach";
  };
}) {
  return (
    <article className="rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
      <div className="text-xs font-black uppercase text-vault-red">
        {team.role === "team_head_coach" ? "Head Coach" : "Assistant Coach"}
      </div>
      <h2 className="mt-2 text-2xl font-black">{team.name}</h2>
      <p className="mt-1 text-sm font-bold text-slate-500">
        {team.organizationName}
        {team.leagueName ? ` · ${team.leagueName}` : ""}
      </p>
      <div className="mt-5">
        <Link
          className="inline-flex min-h-11 w-full items-center justify-center rounded-md bg-vault-red px-4 text-sm font-black text-white shadow-[0_14px_30px_rgba(187,23,30,.22)] transition hover:bg-red-700"
          href={`/teams/${team.id}`}
        >
          Coach View
        </Link>
      </div>
    </article>
  );
}

function ScorekeeperWorkspaceCard({ game }: { game: WorkspaceScorekeeperGame }) {
  return (
    <WorkspaceCard
      body={`${game.teamName} vs ${game.opponent} · ${formatDateTime(game.startsAt)}${game.leagueName ? ` · ${game.leagueName}` : ""}`}
      cta="Open Scorekeeper"
      eyebrow="Scorekeeper"
      href={`/teams/${game.teamId}/games/${game.gameId}/scorekeeper`}
      title="Assigned Game"
      tone="soft"
    />
  );
}

function WorkspaceCard({
  body,
  cta,
  eyebrow,
  href,
  title,
  tone = "default"
}: {
  body: string;
  cta: string;
  eyebrow: string;
  href: string;
  title: string;
  tone?: "amber" | "default" | "soft";
}) {
  const ctaClass =
    tone === "amber"
      ? "bg-amber-500 text-vault-ink hover:bg-amber-400"
      : tone === "soft"
        ? "border border-slate-200 bg-white text-slate-700 hover:border-vault-red hover:text-vault-red"
        : "bg-vault-night text-white hover:bg-black";

  return (
    <article className="rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
      <div className="text-xs font-black uppercase text-vault-red">{eyebrow}</div>
      <h2 className="mt-2 text-2xl font-black">{title}</h2>
      <p className="mt-2 text-sm font-bold leading-6 text-slate-500">{body}</p>
      <Link
        className={[
          "mt-5 inline-flex min-h-11 w-full items-center justify-center rounded-md px-4 text-sm font-black shadow-[0_14px_30px_rgba(17,19,24,.08)] transition",
          ctaClass
        ].join(" ")}
        href={href}
      >
        {cta}
      </Link>
    </article>
  );
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: APP_TIME_ZONE
  }).format(new Date(value));
}
