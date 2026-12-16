import Link from "next/link";
import { APP_TIME_ZONE } from "@/lib/datetime";
import { AccountActions } from "@/components/account-actions";
import { LeaguePlayerTransfer } from "@/components/league-player-transfer";
import { AppHeaderBrand } from "@/components/app-header-brand";
import type { LeagueRosterReadinessDetailData } from "@/lib/dashboard";

export function LeagueRosterReadinessDetail({
  data
}: {
  data: LeagueRosterReadinessDetailData;
}) {
  const team = data.team;
  const league = data.league;

  return (
    <main className="min-h-screen bg-[#eef2f7] text-vault-ink">
      <header className="border-b border-white/10 bg-vault-night px-5 py-4 text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <AppHeaderBrand leagueNames={[league?.name]} workspace="League Ops" />
          <AccountActions context="Roster Readiness" />
        </div>
      </header>

      <section className="mx-auto grid max-w-7xl gap-6 px-4 py-7 sm:px-6">
        <section className="relative overflow-hidden rounded-panel bg-[linear-gradient(115deg,#111318_0%,#24191e_58%,#bb171e_100%)] p-6 text-white shadow-[0_22px_55px_rgba(17,19,24,.13)] sm:p-8">
          <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-1/2 border-l border-white/10 bg-[linear-gradient(90deg,rgba(255,255,255,.12)_1px,transparent_1px),linear-gradient(0deg,rgba(255,255,255,.08)_1px,transparent_1px)] bg-[length:42px_42px] md:block" />
          <div className="relative z-10 flex flex-wrap items-end justify-between gap-5">
            <div className="min-w-0">
              <div className="text-xs font-black uppercase text-vault-gold">
                League roster readiness
              </div>
              <h1 className="mt-3 break-words text-3xl font-black uppercase leading-none sm:text-5xl">
                {team?.name ?? "Roster Readiness"}
              </h1>
              <p className="mt-4 max-w-3xl text-sm font-bold leading-6 text-slate-300">
                Review roster compliance signals without leaving League Ops. Team-level
                onboarding actions stay here so guardian, consent, and invite decisions
                remain auditable.
              </p>
            </div>
            <div className="grid w-full min-w-0 grid-cols-2 gap-2 text-center text-xs font-black uppercase text-vault-ink sm:grid-cols-4 lg:w-auto lg:gap-3">
              <MetricPill label="Warnings" value={data.warnings.length} />
              <MetricPill label="Active Players" value={team?.activePlayers ?? 0} />
              {team?.divisionName || team?.ageGroup ? (
                <MetricPill
                  label="Division"
                  value={team.divisionName ?? team.ageGroup ?? "--"}
                />
              ) : null}
              {team?.seasonName ? <MetricPill label="Season" value={team.seasonName} /> : null}
            </div>
          </div>
        </section>

        <div className="flex flex-wrap gap-3">
          <Link
            className="inline-flex min-h-11 items-center justify-center rounded-md bg-vault-night px-4 text-sm font-black text-white transition hover:bg-black"
            href={league ? `/leagues/${league.id}/admin/privacy` : "/workspaces"}
          >
            Back to Privacy
          </Link>
        </div>

        <section className="rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
          <div className="text-xs font-black uppercase text-vault-red">
            Onboarding sequence
          </div>
          <h2 className="mt-2 text-2xl font-black">Resolve child access safely</h2>
          <div className="mt-4 grid gap-3 text-sm font-bold leading-6 text-slate-600 md:grid-cols-3">
            <OnboardingStep
              label="1"
              title="Verify guardian"
              body="Link only a parent, family member, or official guardian after the relationship is known."
            />
            <OnboardingStep
              label="2"
              title="Collect consent"
              body="Guardian consent cannot be recorded until the guardian relationship exists."
            />
            <OnboardingStep
              label="3"
              title="Invite parent"
              body="Parent portal access is granted only through a matched, expiring guardian invitation."
            />
          </div>
        </section>

        <section className="overflow-hidden rounded-panel border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 p-5">
            <h2 className="text-2xl font-black">Readiness Signals</h2>
            <p className="mt-1 text-sm font-bold text-slate-500">
              Player-level signals behind the Privacy page roster warning.
            </p>
          </div>
          {data.warnings.length ? (
            <div className="grid gap-3 p-5">
              {data.warnings.map((warning, index) => (
                <details
                  className="group overflow-hidden rounded-panel border border-slate-200 bg-slate-50 transition open:border-vault-red/40 open:bg-white open:shadow-sm"
                  key={`${warning.warningType}-${warning.playerId ?? "team"}-${index}`}
                >
                  <summary className="cursor-pointer list-none p-4 transition hover:bg-white [&::-webkit-details-marker]:hidden">
                    <div className="flex min-w-0 items-start justify-between gap-3">
                      <div className="min-w-0">
                        <div>
                          <span
                            className={`rounded-full px-2 py-1 text-xs font-black uppercase ${warningPillClasses[warning.warningType]}`}
                          >
                            {formatWarningType(warning.warningType)}
                          </span>
                        </div>
                        <div className="mt-2 flex min-w-0 items-center gap-2">
                          {warning.jersey !== null ? (
                            <span className="grid size-8 shrink-0 place-items-center rounded-full bg-vault-night text-xs font-black text-white">
                              {warning.jersey}
                            </span>
                          ) : null}
                          <h3 className="min-w-0 truncate text-lg font-black">
                            {warning.playerName ?? team?.name ?? "Team roster"}
                          </h3>
                        </div>
                      </div>
                      <span
                        aria-hidden="true"
                        className="shrink-0 text-2xl font-black leading-none text-vault-night transition group-open:rotate-90"
                      >
                        ›
                      </span>
                    </div>
                  </summary>

                  <div className="grid gap-4 border-t border-slate-200 bg-white p-4 lg:grid-cols-[minmax(0,1fr)_280px]">
                    <div className="min-w-0">
                      <p className="text-sm font-bold leading-6 text-slate-500">
                        {warning.description}
                      </p>
                    </div>
                    <div className="grid content-start gap-2 text-sm">
                      <Signal
                        label="Birthdate"
                        value={warning.birthdate ? formatDate(warning.birthdate) : "Team-level"}
                      />
                      {warning.guardianName || warning.guardianEmail ? (
                        <Signal
                          label="Guardian"
                          value={
                            [warning.guardianName, warning.guardianEmail]
                              .filter(Boolean)
                              .join(" · ") || "Linked"
                          }
                        />
                      ) : null}
                      <Signal
                        label="Invite"
                        value={formatInviteStatus(
                          warning.parentInviteStatus,
                          warning.parentInviteExpiresAt
                        )}
                      />
                      <OnboardingAction
                        leagueId={league?.id ?? ""}
                        teamId={team?.id ?? ""}
                        warning={warning}
                      />
                    </div>
                  </div>
                </details>
              ))}
            </div>
          ) : (
            <p className="p-5 text-sm font-bold text-slate-500">
              No roster readiness warnings are currently open for this team.
            </p>
          )}
        </section>

        <section className="overflow-hidden rounded-panel border border-slate-200 bg-white shadow-sm">
          <div className="border-b border-slate-200 p-5">
            <h2 className="text-2xl font-black">Active Roster</h2>
            <p className="mt-1 text-sm font-bold text-slate-500">
              Move a player to another team in the same season. The guardian link, recorded
              consent, and jersey travel with them; each transfer is recorded in the team
              audit log.
            </p>
          </div>
          {data.activeRoster.length ? (
            <div className="divide-y-2 divide-vault-red/60">
              {data.activeRoster.map((player) => (
                <div
                  className="grid gap-4 p-4 sm:p-5 lg:grid-cols-[minmax(0,1fr)_260px]"
                  key={player.playerId}
                >
                  <div className="min-w-0">
                    <div className="flex min-w-0 items-center gap-2">
                      {player.jersey !== null ? (
                        <span className="grid size-8 shrink-0 place-items-center rounded-full bg-vault-night text-xs font-black text-white">
                          {player.jersey}
                        </span>
                      ) : null}
                      <h3 className="min-w-0 truncate text-lg font-black">{player.name}</h3>
                    </div>
                    <p className="mt-2 text-sm font-bold text-slate-500">
                      Guardian: {player.guardianName ?? (player.hasGuardian ? "Linked" : "Not linked")}
                      {" · "}
                      Consent: {player.guardianConsentAt ? "Recorded" : "Not recorded"}
                    </p>
                  </div>
                  <LeaguePlayerTransfer
                    fromTeamId={team?.id ?? ""}
                    leagueId={league?.id ?? ""}
                    playerId={player.playerId}
                    transferTeams={data.transferTeams}
                  />
                </div>
              ))}
            </div>
          ) : (
            <p className="p-5 text-sm font-bold text-slate-500">
              No active players are on this roster yet.
            </p>
          )}
        </section>
      </section>
    </main>
  );
}

function OnboardingStep({
  body,
  label,
  title
}: {
  body: string;
  label: string;
  title: string;
}) {
  return (
    <div className="rounded-md bg-slate-50 p-4">
      <div className="flex items-center gap-3">
        <div className="grid size-8 shrink-0 place-items-center rounded-md bg-vault-night text-xs font-black text-white">
          {label}
        </div>
        <div className="font-black text-vault-ink">{title}</div>
      </div>
      <p className="mt-3">{body}</p>
    </div>
  );
}

function OnboardingAction({
  leagueId,
  teamId,
  warning
}: {
  leagueId: string;
  teamId: string;
  warning: LeagueRosterReadinessDetailData["warnings"][number];
}) {
  const title =
    warning.warningType === "small_roster"
      ? "Review roster size"
      : warning.warningType === "missing_consent"
        ? "Review consent setup"
        : "Review guardian setup";
  const steps =
    warning.warningType === "small_roster"
      ? [
          "Confirm whether the team is intentionally small.",
          "If players are missing, complete registration before official scheduling.",
          "Keep the readiness signal open until the active roster reaches league minimums."
        ]
      : warning.warningType === "missing_consent"
        ? [
            "Confirm the linked guardian relationship is correct.",
            "Collect verifiable consent from that guardian.",
            "After consent is recorded, queue the matched parent invitation."
          ]
        : [
            "Collect guardian name and verified email from registration records.",
            "Confirm the adult is a parent, family member, or official guardian.",
            "Link the guardian before any consent or parent portal access is recorded."
          ];

  return (
    <div className="rounded-md border border-slate-200 bg-white">
      <div className="px-3 py-2 text-sm font-black text-vault-red">
        {title}
      </div>
      <ol className="grid gap-2 border-t border-slate-200 p-3 text-xs font-bold leading-5 text-slate-600">
        {steps.map((step) => (
          <li className="flex gap-2" key={step}>
            <span className="text-vault-red">•</span>
            <span>{step}</span>
          </li>
        ))}
      </ol>
      {warning.warningType !== "small_roster" && warning.playerId ? (
        <div className="border-t border-slate-200 p-3">
          <Link
            className="inline-flex min-h-10 w-full items-center justify-center rounded-md bg-vault-red px-3 text-xs font-black text-white transition hover:bg-red-700"
            href={`/leagues/${leagueId}/admin/privacy/roster-readiness/${teamId}/players/${warning.playerId}?step=${
              warning.warningType === "missing_consent" ? "consent" : "guardian"
            }`}
          >
            {warning.warningType === "missing_consent"
              ? "Open Consent Review"
              : "Open Guardian Linkage"}
          </Link>
        </div>
      ) : null}
    </div>
  );
}

function MetricPill({ label, value }: { label: string; value: number | string }) {
  return (
    <div className="min-w-0 rounded-md bg-white px-2 py-2 shadow-[0_12px_28px_rgba(17,19,24,.14)] sm:min-w-24 sm:px-3">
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

const warningPillClasses: Record<
  LeagueRosterReadinessDetailData["warnings"][number]["warningType"],
  string
> = {
  missing_guardian: "bg-red-50 text-vault-red",
  missing_consent: "bg-amber-100 text-amber-800",
  small_roster: "bg-slate-100 text-slate-600"
};

function formatWarningType(value: string) {
  return value.replaceAll("_", " ");
}

function formatInviteStatus(status: string | null, expiresAt: string | null) {
  if (!status) {
    return "Not queued";
  }

  if (expiresAt && status !== "accepted") {
    return `${formatWarningType(status)} · expires ${formatDate(expiresAt.slice(0, 10))}`;
  }

  return formatWarningType(status);
}

function formatDate(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeZone: APP_TIME_ZONE
  }).format(new Date(`${value}T00:00:00Z`));
}
