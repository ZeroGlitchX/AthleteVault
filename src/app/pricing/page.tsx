import type { Metadata } from "next";
import Link from "next/link";
import { PricingScoreboard } from "@/components/pricing-scoreboard";
import { PublicSiteHeader } from "@/components/public-site-header";

export const metadata: Metadata = {
  title: "Pricing — AthleteVault",
  description:
    "Only $3 per player per year, billed in blocks of 100. One-time $100 setup. No per-registration fees, no auto-renewal."
};

const EXAMPLE_LEAGUES = [
  { name: "Small rec league", why: "one age group, 12 teams", players: "150", blocks: "1", year: "$300", per: "$2.00" },
  { name: "Classic three-division league", why: "8 teams × 12 players × 3 age groups", players: "288", blocks: "2", year: "$600", per: "$2.08" },
  { name: "Boys + girls program", why: "both sides of the same league", players: "576", blocks: "5", year: "$1,500", per: "$2.60" },
  { name: "Big city program", why: "multi-site, year-round", players: "800", blocks: "8", year: "$2,400", per: "$3.00" }
];

const INCLUDED = [
  { title: "Public league site", body: "Your own site with registration built in — share one link or embed the form." },
  { title: "Registration pool", body: "Review, assign, and promote sign-ups to official rosters with guardian-first consent." },
  { title: "Scheduling & standings", body: "Games, practices, attendance, official results, and live standings that run themselves." },
  { title: "Scorekeeping", body: "Live scoreboard and printable scoresheets for every official game." },
  { title: "Guardian-first access", body: "Parents get scoped access to their own kids — schedules, RSVPs, and announcements." },
  { title: "Coach screening", body: "Applications with a background-check workflow before anyone is placed with a team." }
];

const COMPARISON = [
  { feature: "Pricing model", cells: ["$3 / player / yr", "~$29–49 / mo", "$799+ / yr", "% of registrations"] },
  { feature: "AI assistant coach for every team", cells: [true, false, false, false] },
  { feature: "No per-registration platform fees", cells: [true, true, false, false] },
  { feature: "Price scales with roster, not modules", cells: [true, false, false, false] },
  { feature: "White-glove first-season setup included", cells: [true, false, false, "varies"] },
  { feature: "No auto-renewal", cells: [true, false, false, false] }
];

const FINE_PRINT = [
  { title: "Partial blocks ride free", body: "Growing from 300 to 380 players costs you nothing until you cross 400." },
  { title: "No auto-renew, ever", body: "Your card is charged exactly once a year, by you, when you choose to renew." },
  { title: "Renewals repriced to your roster", body: "Shrunk this year? Your renewal shrinks with you." },
  { title: "Your data stays yours", body: "If you lapse mid-season you finish the season. Records never get deleted." },
  { title: "Blocks are enforced kindly", body: "Existing players are never removed. Growing past your blocks just prompts adding one." }
];

const BENCH_NOTE_ITEMS = [
  {
    tag: "Rotation",
    tagClass: "bg-vault-red/15 text-red-400",
    body: "#4 Maya sat 9 straight minutes last game — open Q2 with her at the point so she hits the equal-play target early."
  },
  {
    tag: "Matchup",
    tagClass: "bg-emerald-500/10 text-emerald-400",
    body: "They score most of their points on drives from the right wing. Shade #12 Amir a step baseline; he's your quickest recovery defender."
  },
  {
    tag: "Development",
    tagClass: "bg-vault-gold/15 text-vault-gold",
    body: "#7 Jaylen is averaging 4 rebounds but hasn't attempted a shot in two games — call his number on the first set to build confidence."
  }
];

export default function PricingPage() {
  return (
    <main className="min-h-screen bg-[#0c0e12] text-[#e8ebf1]">
      <PublicSiteHeader subtitle="Pricing" />

      {/* Hero */}
      <section className="relative overflow-hidden bg-vault-ink text-white">
        <div className="absolute inset-0 bg-[linear-gradient(115deg,rgba(17,19,24,0)_0%,rgba(35,25,30,.5)_55%,rgba(187,23,30,.55)_100%)]" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 hidden w-1/2 border-l border-white/10 bg-[linear-gradient(90deg,rgba(255,255,255,.11)_1px,transparent_1px),linear-gradient(0deg,rgba(255,255,255,.07)_1px,transparent_1px)] bg-[length:42px_42px] md:block"
        />
        <div className="relative z-10 mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
          <div className="text-xs font-black uppercase tracking-wide text-vault-gold">
            Simple, flat, annual
          </div>
          <h1 className="mt-3 max-w-3xl text-5xl font-black uppercase leading-[0.95] sm:text-7xl">
            Only <span className="text-vault-gold">$3</span> per player. The whole season. All of it.
          </h1>
          <p className="mt-5 max-w-xl text-sm font-bold leading-7 text-slate-300">
            One <span className="text-white">$100 setup</span>{" "}gets your league built with you —
            structure, registration, and your public site. Then it&rsquo;s{" "}
            <span className="text-white">$300 a year per 100 players</span>{" "}— and every head coach
            gets an <span className="text-white">AI assistant coach, included</span>. No
            per-registration fees. No percentage of your sign-ups. No auto-renewal.
          </p>
          <div className="mt-7 flex flex-wrap gap-2.5">
            <span className="rounded-full border border-vault-gold/60 bg-vault-gold/10 px-4 py-2 text-xs font-black uppercase tracking-wide text-vault-gold">
              AI assistant coach included
            </span>
            {["Partial blocks free", "No per-registration fees", "No auto-renew", "White-glove first season"].map((chip) => (
              <span
                className="rounded-full border border-white/25 bg-white/5 px-4 py-2 text-xs font-black uppercase tracking-wide text-slate-200"
                key={chip}
              >
                {chip}
              </span>
            ))}
          </div>
        </div>
      </section>

      {/* Scoreboard calculator */}
      <section className="mx-auto max-w-6xl px-5 pt-14 sm:px-8">
        <div className="text-xs font-black uppercase text-vault-red">Price your league</div>
        <h2 className="mt-2 text-3xl font-black uppercase leading-tight sm:text-4xl">
          Check the scoreboard
        </h2>
        <p className="mt-3 max-w-2xl text-sm font-bold leading-6 text-[#a6aebc]">
          Slide to your expected roster. You pay only for full blocks of 100 — a 199-player league
          bills as one block.
        </p>
        <PricingScoreboard />
      </section>

      {/* Bench Notes band */}
      <section className="relative mt-14 overflow-hidden bg-vault-ink text-white">
        <div className="absolute inset-0 bg-[linear-gradient(295deg,rgba(17,19,24,0)_30%,rgba(187,23,30,.42)_100%)]" />
        <div className="relative z-10 mx-auto grid max-w-6xl items-center gap-9 px-5 py-14 sm:px-8 lg:grid-cols-[minmax(0,1fr)_minmax(0,420px)]">
          <div>
            <div className="text-xs font-black uppercase tracking-wide text-vault-gold">
              The headliner
            </div>
            <h2 className="mt-2 text-3xl font-black uppercase leading-tight sm:text-4xl">
              Every coach gets an assistant coach. Included.
            </h2>
            <p className="mt-4 text-sm font-bold leading-7 text-slate-300">
              Most of your head coaches are volunteer parents doing this for the first time. Before
              every game, <span className="text-white">AI Bench Notes</span>{" "}reads their roster,
              recent stats, availability, and your league&rsquo;s fair-play rules — then hands them a
              game plan: rotations that get every kid real minutes, matchups to watch, and answers
              to the questions they&rsquo;re nervous to ask out loud.
            </p>
            <p className="mt-5 border-l-[3px] border-vault-gold pl-4 text-sm font-bold leading-6 text-slate-300">
              A 300-player league pays <span className="text-white">$900 a year</span>{" "}— about the
              cost of sending one coach to one clinic. This coaches{" "}
              <span className="text-white">all of them, every game</span>.
            </p>
            <Link
              className="mt-6 inline-flex min-h-11 items-center justify-center rounded-md border border-white/30 bg-white/5 px-6 text-sm font-black uppercase tracking-wide text-white shadow-[0_6px_16px_rgba(0,0,0,.25)] transition hover:bg-white/15"
              href="/#demo"
            >
              Test-Drive It as the Head Coach
            </Link>
          </div>
          <div className="overflow-hidden rounded-panel border border-[#262b35] bg-[#15181e] text-[#e8ebf1] shadow-[0_30px_70px_rgba(0,0,0,.45)]">
            <div className="flex items-center justify-between gap-3 bg-vault-night px-4 py-3 text-[11px] font-black uppercase tracking-[0.1em] text-white">
              <span>Bench Notes — vs Riverside Hawks</span>
              <span className="text-vault-gold">● Pre-game</span>
            </div>
            <ul className="grid gap-2.5 px-4 pb-2 pt-3.5">
              {BENCH_NOTE_ITEMS.map((item) => (
                <li className="flex gap-2.5 text-[13.5px] font-bold leading-6" key={item.tag}>
                  <span
                    className={`mt-0.5 shrink-0 self-start rounded-full px-2 py-0.5 text-[10px] font-black uppercase tracking-wide ${item.tagClass}`}
                  >
                    {item.tag}
                  </span>
                  <span>{item.body}</span>
                </li>
              ))}
            </ul>
            <div className="mt-2 border-t border-[#262b35] px-4 py-3.5 text-[13px] font-bold leading-6 text-[#a6aebc]">
              <span className="text-white">You asked:</span>{" "}&ldquo;How do I slow the game down
              without killing our energy?&rdquo; — walk the ball up after made baskets, run your 1-4
              high set, and use your first timeout before the 4-minute mark of Q1 if the pace runs.
            </div>
          </div>
        </div>
      </section>

      {/* Example leagues */}
      <section className="mx-auto max-w-6xl px-5 pt-14 sm:px-8">
        <div className="text-xs font-black uppercase text-vault-red">Real league math</div>
        <h2 className="mt-2 text-3xl font-black uppercase leading-tight sm:text-4xl">
          What actual leagues pay
        </h2>
        <div className="mt-7 overflow-x-auto rounded-panel border border-[#262b35] bg-[#15181e] shadow-[0_12px_28px_rgba(0,0,0,.4)]">
          <table className="w-full min-w-[620px] border-collapse text-left">
            <thead>
              <tr className="border-b-2 border-[#262b35] text-[11px] font-black uppercase tracking-wider text-[#78818f]">
                <th className="px-5 py-3.5">League</th>
                <th className="px-5 py-3.5 text-right">Players</th>
                <th className="px-5 py-3.5 text-right">Blocks</th>
                <th className="px-5 py-3.5 text-right">Per year</th>
                <th className="px-5 py-3.5 text-right">Per player</th>
              </tr>
            </thead>
            <tbody>
              {EXAMPLE_LEAGUES.map((row) => (
                <tr className="border-t border-[#262b35] text-sm font-bold" key={row.name}>
                  <td className="px-5 py-3.5">
                    {row.name}
                    <span className="block text-xs font-bold text-[#78818f]">{row.why}</span>
                  </td>
                  <td className="px-5 py-3.5 text-right tabular-nums">{row.players}</td>
                  <td className="px-5 py-3.5 text-right tabular-nums">{row.blocks}</td>
                  <td className="px-5 py-3.5 text-right font-black tabular-nums">{row.year}</td>
                  <td className="px-5 py-3.5 text-right">
                    <span className="rounded-full bg-vault-red/15 px-2.5 py-0.5 text-xs font-black text-red-400">
                      {row.per}
                    </span>
                  </td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs font-bold text-[#78818f]">
          Plus the one-time $100 setup in your first year. Partial blocks are always free.
        </p>
      </section>

      {/* Included */}
      <section className="mx-auto max-w-6xl px-5 pt-14 sm:px-8">
        <div className="text-xs font-black uppercase text-vault-red">Everything included</div>
        <h2 className="mt-2 text-3xl font-black uppercase leading-tight sm:text-4xl">
          One price. The whole platform.
        </h2>
        <div className="mt-7 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-3">
          {INCLUDED.map((item) => (
            <article className="rounded-panel border border-[#262b35] bg-[#15181e] p-5 shadow-[0_12px_28px_rgba(0,0,0,.4)]" key={item.title}>
              <div className="mb-3 h-2.5 w-2.5 rounded-full bg-vault-red" />
              <h3 className="text-[15px] font-black uppercase leading-tight">{item.title}</h3>
              <p className="mt-2 text-[13.5px] font-bold leading-6 text-[#a6aebc]">{item.body}</p>
            </article>
          ))}
        </div>
      </section>

      {/* Comparison */}
      <section className="mx-auto max-w-6xl px-5 pt-14 sm:px-8">
        <div className="text-xs font-black uppercase text-vault-red">A loose comparison</div>
        <h2 className="mt-2 text-3xl font-black uppercase leading-tight sm:text-4xl">
          How the bill compares
        </h2>
        <p className="mt-3 max-w-2xl text-sm font-bold leading-6 text-[#a6aebc]">
          The sticker price is only half the story — most platforms also take a cut of every
          registration your families pay. We don&rsquo;t.
        </p>
        <div className="mt-7 overflow-x-auto rounded-panel border border-[#262b35] bg-[#15181e] shadow-[0_12px_28px_rgba(0,0,0,.4)]">
          <table className="w-full min-w-[640px] border-collapse text-left">
            <thead>
              <tr className="border-b-2 border-[#262b35] text-[11px] font-black uppercase tracking-wider text-[#78818f]">
                <th className="w-1/3 px-5 py-3.5" />
                <th className="px-5 py-3.5 text-center text-vault-red">AthleteVault</th>
                <th className="px-5 py-3.5 text-center">JerseyWatch</th>
                <th className="px-5 py-3.5 text-center">SportsEngine HQ</th>
                <th className="px-5 py-3.5 text-center">LeagueApps</th>
              </tr>
            </thead>
            <tbody>
              {COMPARISON.map((row) => (
                <tr className="border-t border-[#262b35] text-sm" key={row.feature}>
                  <td className="px-5 py-3.5 font-extrabold">{row.feature}</td>
                  {row.cells.map((cell, index) => (
                    <td className="px-5 py-3.5 text-center font-black" key={index}>
                      {cell === true ? (
                        <span className="text-emerald-400">✓</span>
                      ) : cell === false ? (
                        <span className="text-slate-600">—</span>
                      ) : (
                        <span className="font-bold text-[#a6aebc]">{cell}</span>
                      )}
                    </td>
                  ))}
                </tr>
              ))}
            </tbody>
          </table>
        </div>
        <p className="mt-3 text-xs font-bold leading-5 text-[#78818f]">
          Based on publicly listed pricing and features as of mid-2026; plans change — verify with
          each vendor. Standard card-processing fees (Stripe&rsquo;s) apply everywhere, including
          here.
        </p>
      </section>

      {/* Fine print */}
      <section className="mx-auto max-w-6xl px-5 pt-14 sm:px-8">
        <div className="text-xs font-black uppercase text-vault-red">The fine print, unfined</div>
        <h2 className="mt-2 text-3xl font-black uppercase leading-tight sm:text-4xl">No gotchas</h2>
        <div className="mt-7 grid gap-3.5 sm:grid-cols-2 lg:grid-cols-4">
          {FINE_PRINT.map((item) => (
            <div className="border-l-[3px] border-vault-gold py-1 pl-3.5" key={item.title}>
              <div className="text-[12.5px] font-black uppercase tracking-wide">{item.title}</div>
              <p className="mt-1 text-[13.5px] font-bold leading-6 text-[#a6aebc]">{item.body}</p>
            </div>
          ))}
        </div>
      </section>

      {/* CTA */}
      <section className="relative mt-16 overflow-hidden bg-vault-ink text-white">
        <div className="absolute inset-0 bg-[linear-gradient(115deg,rgba(17,19,24,0)_30%,rgba(187,23,30,.5)_100%)]" />
        <div className="relative z-10 mx-auto max-w-6xl px-5 py-14 text-center sm:px-8">
          <h2 className="text-3xl font-black uppercase leading-tight sm:text-5xl">
            Run your league like the pros.
          </h2>
          <p className="mx-auto mt-4 max-w-lg text-sm font-bold leading-7 text-slate-300">
            Registration, scheduling, live standings — and an AI assistant coach for every volunteer
            on your bench. All for about $3 a player.
          </p>
          <div className="mt-8 flex flex-wrap justify-center gap-3.5">
            <Link
              className="inline-flex min-h-12 items-center justify-center rounded-md bg-vault-red px-7 text-sm font-black uppercase tracking-wide text-white shadow-[0_14px_30px_rgba(187,23,30,.35)] transition hover:bg-red-700"
              href="/get-started"
            >
              Get Started
            </Link>
            <Link
              className="inline-flex min-h-12 items-center justify-center rounded-md border border-white/30 bg-white/5 px-7 text-sm font-black uppercase tracking-wide text-white shadow-[0_6px_16px_rgba(0,0,0,.25)] transition hover:bg-white/15"
              href="/l/northstar-hoops-aau"
            >
              Explore the Demo League
            </Link>
          </div>
        </div>
      </section>

      <footer className="px-5 py-8 sm:px-8">
        <div className="mx-auto max-w-6xl text-xs font-bold text-[#78818f]">
          &copy; 2026 AthleteVault. All rights reserved. ·{" "}
          <Link className="hover:text-white" href="/privacy">Privacy</Link> ·{" "}
          <Link className="hover:text-white" href="/terms">Terms</Link>
        </div>
      </footer>
    </main>
  );
}
