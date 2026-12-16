"use client";

import Link from "next/link";
import { APP_TIME_ZONE } from "@/lib/datetime";
import type React from "react";
import type { DashboardData, GameDetailData, LeagueOpsRules } from "@/lib/dashboard";

type ScoresheetPlayer = {
  playerId: string;
  playerName: string;
  jersey: number | null;
  position: string | null;
};

type PrintableScoresheetProps = {
  dashboard: DashboardData;
  game: NonNullable<GameDetailData["game"]>;
  awayPlayers: ScoresheetPlayer[];
  homePlayers: ScoresheetPlayer[];
  leagueName: string | null;
  leagueRules: LeagueOpsRules | null;
};

const statColumns = [
  "Min",
  "FTM-A",
  "2PM-A",
  "3PM-A",
  "Pts",
  "Reb",
  "Ast",
  "Stl",
  "TO",
  "Fouls"
];

export function PrintableScoresheet({
  awayPlayers,
  dashboard,
  game,
  homePlayers,
  leagueName,
  leagueRules
}: PrintableScoresheetProps) {
  const activeTeam = dashboard.activeTeam;
  const isOfficialGame = game.gameType === "official";
  const hasAwayRoster = awayPlayers.length > 0;
  const periodLabels = buildPeriodLabels(leagueRules);

  return (
    <main className="min-h-screen bg-[#eef2f7] px-4 py-6 text-vault-ink print:bg-white print:p-0">
      <style>{`
        @media print {
          @page {
            size: letter landscape;
            margin: 0.3in;
          }
        }
      `}</style>
      <div className="mx-auto mb-5 flex max-w-[1100px] flex-wrap items-center justify-between gap-3 print:hidden">
        <div>
          <div className="text-xs font-black uppercase text-slate-500">Printable scoresheet</div>
          <h1 className="text-2xl font-black">AthleteVault Scoresheet</h1>
          <p className="mt-2 max-w-2xl text-sm font-bold leading-6 text-slate-500">
            Download PDF prints exactly as laid out on any device — use it on
            phones and tablets, where browser printing adds its own headers and
            footers. Browser Print works fine from a desktop.
          </p>
        </div>
        <div className="flex flex-wrap gap-2">
          <Link
            className="inline-flex min-h-10 items-center rounded-md border border-slate-200 bg-white px-4 text-sm font-black text-vault-ink transition hover:border-vault-red hover:text-vault-red"
            href={`/teams/${activeTeam?.id ?? ""}/games/${game.id}`}
          >
            Game Detail
          </Link>
          <button
            className="min-h-10 rounded-md border border-slate-200 bg-white px-4 text-sm font-black text-vault-ink transition hover:border-vault-red hover:text-vault-red"
            onClick={() => window.print()}
            type="button"
          >
            Print
          </button>
          <a
            className="inline-flex min-h-10 items-center rounded-md bg-vault-red px-4 text-sm font-black text-white transition hover:bg-[#a70f15]"
            href={`/teams/${activeTeam?.id ?? ""}/games/${game.id}/scoresheet.pdf`}
          >
            Download PDF
          </a>
        </div>
      </div>

      {!isOfficialGame ? (
        <div className="mx-auto mb-5 max-w-[1100px] rounded-panel border border-amber-200 bg-amber-50 p-4 text-sm font-bold text-amber-800 print:hidden">
          This is a non-official game. The printable sheet can be used as a worksheet, but it is
          not part of the official stat review workflow.
        </div>
      ) : null}

      <section className="scoresheet-print-page mx-auto mb-6 max-w-[1100px] bg-white p-6 shadow-[0_18px_45px_rgba(17,19,24,.12)] last:mb-0 print:max-w-none print:p-0 print:shadow-none">
        <div className="flex min-h-full flex-col border-2 border-black">
          <header className="grid gap-0 border-b-2 border-black md:grid-cols-[1fr_240px] print:grid-cols-[1fr_210px]">
            <div className="p-4">
              <div className="text-xs font-black uppercase tracking-[.08em]">AthleteVault</div>
              <h2 className="mt-1 text-4xl font-black uppercase leading-none print:text-3xl">
                Official Scoresheet
              </h2>
              <div className="mt-3 grid gap-2 text-sm font-bold sm:grid-cols-2 print:grid-cols-2">
                <SheetLine
                  label="Home"
                  value={`${game.homeSeed ? `(${game.homeSeed}) ` : ""}${activeTeam?.name ?? "Team"}`}
                />
                <SheetLine
                  label="Away"
                  value={`${game.awaySeed ? `(${game.awaySeed}) ` : ""}${game.opponent}`}
                />
                {leagueName ? <SheetLine label="League" value={leagueName} /> : null}
                <SheetLine
                  label="Stage"
                  value={game.postseasonLabel ?? formatStage(game.competitionStage)}
                />
                <SheetLine label="Date" value={formatDateTime(game.startsAt)} />
                <SheetLine label="Location" value={game.location ?? "Location TBD"} />
              </div>
            </div>
            <div className="border-t-2 border-black p-4 md:border-l-2 md:border-t-0 print:border-l-2 print:border-t-0">
              <div className="flex items-center justify-between gap-3 text-xs font-black uppercase">
                <span>Import Match</span>
                <span>Page 1 of 3</span>
              </div>
              <div className="mt-2 break-all font-mono text-sm font-black">{game.id}</div>
              <div className="mt-4 text-xs font-bold leading-5">
                Keep this id visible in photos so review imports can be matched to the correct game.
              </div>
            </div>
          </header>

          <section className="grid border-b-2 border-black md:grid-cols-[1fr_260px] print:grid-cols-[1fr_240px]">
            <div className="p-4">
              <h3 className="text-sm font-black uppercase">Score By Period</h3>
              <table className="mt-3 w-full border-collapse text-center text-sm">
                <thead>
                  <tr>
                    <ScoreHeader label="Team" />
                    {periodLabels.map((label) => (
                      <ScoreHeader key={label} label={label} />
                    ))}
                    <ScoreHeader label="OT" />
                    <ScoreHeader label="Final" />
                  </tr>
                </thead>
                <tbody>
                  <ScoreRow label={activeTeam?.name ?? "Home"} periodCount={periodLabels.length} />
                  <ScoreRow label={game.opponent} periodCount={periodLabels.length} />
                </tbody>
              </table>
            </div>
            <div className="border-t-2 border-black p-4 md:border-l-2 md:border-t-0 print:border-l-2 print:border-t-0">
              <h3 className="text-sm font-black uppercase">Game Officials</h3>
              <div className="mt-3 grid gap-3 text-xs font-bold">
                <BlankLine label="Scorekeeper" />
                <BlankLine label="Clock" />
                <BlankLine label="Referee" />
              </div>
              {leagueRules ? (
                <div className="mt-5 border-t border-black pt-4">
                  <h3 className="text-sm font-black uppercase">League Rules</h3>
                  <div className="mt-2 grid gap-1 text-xs font-bold leading-5">
                    <RuleLine label="Format" value={formatRuleFormat(leagueRules)} />
                    <RuleLine label="Fouls" value={`${leagueRules.maxFouls} max`} />
                    <RuleLine label="Equal play" value={formatEqualPlay(leagueRules)} />
                    <RuleLine
                      label="Shot clock"
                      value={leagueRules.shotClock ? `${leagueRules.shotClock}s` : "None"}
                    />
                  </div>
                  {leagueRules.notes ? (
                    <p className="mt-3 text-[11px] font-bold leading-4">{leagueRules.notes}</p>
                  ) : null}
                </div>
              ) : null}
            </div>
          </section>
          <footer className="mt-auto grid border-t-2 border-black md:grid-cols-3 print:grid-cols-3">
            <SignoffBlock title="Game Start" lines={["Scheduled", "Actual"]} />
            <SignoffBlock title="Officials Ready" lines={["Scorekeeper", "Referee"]} />
            <SignoffBlock title="Game Record" lines={["Home book", "Away book"]} />
          </footer>
        </div>
      </section>

      <section className="scoresheet-print-page mx-auto mb-6 max-w-[1100px] bg-white p-6 shadow-[0_18px_45px_rgba(17,19,24,.12)] last:mb-0 print:max-w-none print:p-0 print:shadow-none">
        <div className="flex min-h-full flex-col border-2 border-black">
          <StatsPageHeader
            game={game}
            leagueName={leagueName}
            opponentName={game.opponent}
            pageLabel="Home Player Stats"
            pageNumber={2}
            teamName={activeTeam?.name ?? "Home"}
          />
          <section className="flex-1 p-4 print:p-3">
            <RosterStatsTable
              label="Home Player Stats"
              players={homePlayers}
              teamName={activeTeam?.name ?? "Home"}
            />
          </section>
          <footer className="grid border-t-2 border-black md:grid-cols-3 print:grid-cols-3">
            <SignoffBlock title="Home Roster" lines={["Coach initials", "Players listed"]} />
            <SignoffBlock title="Home Totals" lines={["Points", "Team fouls"]} />
            <SignoffBlock title="Book Check" lines={["Halftime", "Final"]} />
          </footer>
        </div>
      </section>

      <section className="scoresheet-print-page mx-auto max-w-[1100px] bg-white p-6 shadow-[0_18px_45px_rgba(17,19,24,.12)] print:max-w-none print:p-0 print:shadow-none">
        <div className="flex min-h-full flex-col border-2 border-black">
          <StatsPageHeader
            game={game}
            leagueName={leagueName}
            opponentName={activeTeam?.name ?? "Home"}
            pageLabel="Away Player Stats"
            pageNumber={3}
            teamName={game.opponent}
          />
          <section className="flex-1 p-4 print:p-3">
            <RosterStatsTable
              label="Away Player Stats"
              players={awayPlayers}
              rosterNote={
                hasAwayRoster
                  ? undefined
                  : "Away roster not registered or unavailable. Use blank rows at the table."
              }
              teamName={game.opponent}
            />
          </section>
          <footer className="grid border-t-2 border-black md:grid-cols-3 print:grid-cols-3">
            <SignoffBlock title="Final Score Confirmed" lines={["Home", "Away"]} />
            <SignoffBlock title="Review Signoff" lines={["Scorekeeper", "Coach/League Ops"]} />
            <SignoffBlock title="Submission" lines={["Submitted at", "Reviewed at"]} />
          </footer>
        </div>
      </section>
    </main>
  );
}

function formatStage(stage: string) {
  return stage
    .split("_")
    .map((part) => part.charAt(0).toUpperCase() + part.slice(1))
    .join(" ");
}

function StatsPageHeader({
  game,
  leagueName,
  opponentName,
  pageLabel,
  pageNumber,
  teamName
}: {
  game: NonNullable<GameDetailData["game"]>;
  leagueName: string | null;
  opponentName: string;
  pageLabel: string;
  pageNumber: number;
  teamName: string;
}) {
  return (
    <header className="grid border-b-2 border-black md:grid-cols-[1fr_280px] print:grid-cols-[1fr_260px]">
      <div className="p-4 print:p-3">
        <div className="text-xs font-black uppercase tracking-[.08em] print:text-[10px]">
          AthleteVault · Official Scoresheet
        </div>
        <h2 className="mt-1 text-3xl font-black uppercase leading-none print:text-2xl">
          {pageLabel}
        </h2>
        <div className="mt-3 grid gap-2 text-sm font-bold sm:grid-cols-2 print:mt-2 print:grid-cols-2 print:gap-1 print:text-xs">
          <SheetLine label="Team" value={teamName} />
          <SheetLine label="Opponent" value={opponentName} />
          {leagueName ? <SheetLine label="League" value={leagueName} /> : null}
          <SheetLine label="Date" value={formatDateTime(game.startsAt)} />
        </div>
      </div>
      <div className="border-t-2 border-black p-4 md:border-l-2 md:border-t-0 print:border-l-2 print:border-t-0 print:p-3">
        <div className="flex items-center justify-between gap-3 text-xs font-black uppercase print:text-[10px]">
          <span>Game Record</span>
          <span>Page {pageNumber} of 3</span>
        </div>
        <div className="mt-2 break-all font-mono text-sm font-black print:text-xs">{game.id}</div>
        <div className="mt-4 text-xs font-bold print:mt-2 print:text-[10px]">
          Location: {game.location ?? "Location TBD"}
        </div>
      </div>
    </header>
  );
}

function RosterStatsTable({
  label,
  players,
  rosterNote,
  teamName
}: {
  label: string;
  players: ScoresheetPlayer[];
  rosterNote?: string;
  teamName: string;
}) {
  const blankRows = Math.max(0, 12 - players.length);

  return (
    <section className="break-inside-avoid print:text-[9px]">
      <div className="flex items-end justify-between gap-3">
        <div>
          <h3 className="text-sm font-black uppercase print:text-xs">{label}</h3>
          <p className="mt-1 text-xs font-bold print:text-[10px]">
            {teamName}
            {rosterNote ? ` · ${rosterNote}` : ""}
          </p>
        </div>
        <div className="text-right text-xs font-black uppercase print:text-[10px]">
          {players.length ? `${players.length} active players` : "Blank roster"}
        </div>
      </div>

      <table className="mt-3 w-full border-collapse text-[11px] print:mt-2 print:text-[9px]">
        <thead>
          <tr>
            <PlayerHeader className="w-9" label="#" />
            <PlayerHeader className="min-w-32 text-left" label="Player" />
            {statColumns.map((column) => (
              <PlayerHeader key={column} label={column} />
            ))}
            <PlayerHeader className="min-w-28 text-left" label="Notes" />
          </tr>
        </thead>
        <tbody>
          {players.map((player) => (
            <tr key={player.playerId}>
              <PlayerCell>{player.jersey ?? ""}</PlayerCell>
              <PlayerCell align="left">
                <span className="font-black">{player.playerName}</span>
                {player.position ? (
                  <span className="ml-1 font-bold text-slate-500 print:text-black">
                    {player.position}
                  </span>
                ) : null}
              </PlayerCell>
              {statColumns.map((column) => (
                <PlayerCell key={column} />
              ))}
              <PlayerCell align="left" />
            </tr>
          ))}
          {Array.from({ length: blankRows }, (_, index) => (
            <tr key={`blank-${index}`}>
              <PlayerCell />
              <PlayerCell align="left" />
              {statColumns.map((column) => (
                <PlayerCell key={column} />
              ))}
              <PlayerCell align="left" />
            </tr>
          ))}
        </tbody>
      </table>
    </section>
  );
}

function SheetLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="grid grid-cols-[72px_1fr] gap-2">
      <span className="font-black uppercase">{label}</span>
      <span className="border-b border-black pb-1">{value}</span>
    </div>
  );
}

function BlankLine({ label }: { label: string }) {
  return (
    <div>
      <div className="font-black uppercase">{label}</div>
      <div className="mt-3 border-b border-black print:mt-2" />
    </div>
  );
}

function ScoreHeader({ label }: { label: string }) {
  return <th className="border border-black px-2 py-2 font-black uppercase">{label}</th>;
}

function ScoreRow({ label, periodCount }: { label: string; periodCount: number }) {
  return (
    <tr>
      <td className="max-w-40 truncate border border-black px-2 py-3 text-left font-black">
        {label}
      </td>
      {Array.from({ length: periodCount + 2 }, (_, index) => (
        <td className="border border-black px-2 py-3" key={index} />
      ))}
    </tr>
  );
}

function PlayerHeader({
  className = "",
  label
}: {
  className?: string;
  label: string;
}) {
  return (
    <th className={["border border-black px-1.5 py-2 text-center font-black uppercase print:px-1 print:py-1.5", className].join(" ")}>
      {label}
    </th>
  );
}

function PlayerCell({
  align = "center",
  children
}: {
  align?: "center" | "left";
  children?: React.ReactNode;
}) {
  return (
    <td
      className={[
        "h-9 border border-black px-1.5 py-1 align-middle print:h-7 print:px-1 print:py-0.5",
        align === "left" ? "text-left" : "text-center"
      ].join(" ")}
    >
      {children}
    </td>
  );
}

function SignoffBlock({ lines, title }: { lines: string[]; title: string }) {
  return (
    <div className="border-t-0 border-black p-4 md:border-l-2 md:first:border-l-0 print:border-l-2 print:first:border-l-0 print:p-3">
      <h3 className="text-sm font-black uppercase print:text-xs">{title}</h3>
      <div className="mt-3 grid gap-3 text-xs font-bold print:mt-2 print:gap-2 print:text-[10px]">
        {lines.map((line) => (
          <BlankLine key={line} label={line} />
        ))}
      </div>
    </div>
  );
}

function RuleLine({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex justify-between gap-3 border-b border-black/30 pb-1">
      <span className="font-black uppercase">{label}</span>
      <span className="text-right">{value}</span>
    </div>
  );
}

function buildPeriodLabels(rules: LeagueOpsRules | null) {
  const periodType = rules?.periodType ?? "quarters";
  const periodCount = Math.max(1, Math.min(rules?.periodCount ?? 4, 8));
  const prefix = periodType === "halves" ? "H" : "Q";

  return Array.from({ length: periodCount }, (_, index) => `${prefix}${index + 1}`);
}

function formatRuleFormat(rules: LeagueOpsRules) {
  const periodName = rules.periodType === "halves" ? "halves" : "quarters";
  const length = rules.periodLengthMin ? ` · ${rules.periodLengthMin} min` : "";
  return `${rules.periodCount} ${periodName}${length}`;
}

function formatEqualPlay(rules: LeagueOpsRules) {
  if (rules.equalPlayMode === "minutes" && rules.equalPlayMinutes) {
    return `${rules.equalPlayMinutes} min`;
  }

  if (rules.equalPlayMode === "halves") {
    return "Equal halves";
  }

  return "None";
}

function formatDateTime(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    dateStyle: "medium",
    timeStyle: "short",
    timeZone: APP_TIME_ZONE
  }).format(new Date(value));
}
