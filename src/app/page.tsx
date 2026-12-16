import Link from "next/link";
import { PublicSiteHeader } from "@/components/public-site-header";
import { enterDemoSession } from "@/lib/actions/demo";
import { demoPersonas, isDemoLeagueEnabled } from "@/lib/demo-league";

const DEMO_LEAGUE_HREF = "/l/northstar-hoops-aau";

export default function PublicHome() {
  return (
    <main className="min-h-screen bg-vault-field text-vault-ink">
      <PublicSiteHeader />

      {/* Hero */}
      <section className="relative overflow-hidden bg-vault-ink text-white">
        <div
          aria-hidden="true"
          className="absolute inset-0 bg-cover bg-center opacity-45"
          style={{ backgroundImage: "url('/images/landing/basketball-net.avif')" }}
        />
        <div className="absolute inset-0 bg-[linear-gradient(105deg,rgba(17,19,24,.96)_0%,rgba(17,19,24,.82)_46%,rgba(215,25,32,.42)_100%)]" />
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 hidden w-1/2 bg-[linear-gradient(90deg,rgba(255,255,255,.08)_1px,transparent_1px),linear-gradient(0deg,rgba(255,255,255,.05)_1px,transparent_1px)] bg-[length:44px_44px] md:block"
        />
        <div className="relative z-10 mx-auto grid max-w-7xl gap-10 px-5 pb-20 pt-16 sm:px-8 sm:pt-20 lg:grid-cols-[minmax(0,1fr)_400px] lg:items-center">
          <div className="max-w-3xl">
            <div className="inline-block rounded-sm border border-vault-gold/50 bg-vault-gold/10 px-3 py-1.5 text-[11px] font-black uppercase tracking-[0.14em] text-vault-gold">
              Youth Basketball League Software
            </div>
            <h1 className="mt-6 text-5xl font-black uppercase leading-[0.9] sm:text-7xl">
              Run your league like the{" "}
              <span className="text-vault-gold">pros.</span>
            </h1>
            <p className="mt-6 max-w-xl text-lg font-bold leading-8 text-slate-200">
              Registration, scheduling, live standings, and AI-powered bench notes
              &mdash; one platform for youth basketball leagues that mean business.
            </p>
            <div className="mt-9 grid gap-3 sm:inline-grid sm:grid-cols-2">
              <Link
                className="inline-flex min-h-12 items-center justify-center rounded-md bg-vault-red px-7 text-sm font-black uppercase tracking-wide text-white shadow-[0_18px_36px_rgba(215,25,32,.3)] transition hover:bg-red-700"
                href="/get-started"
              >
                Get Started
              </Link>
              <Link
                className="inline-flex min-h-12 items-center justify-center rounded-md border border-white/25 bg-white/10 px-7 text-sm font-black uppercase tracking-wide text-white shadow-[0_18px_36px_rgba(0,0,0,.30)] transition hover:bg-white/15"
                href={DEMO_LEAGUE_HREF}
              >
                View the Demo League
              </Link>
            </div>
            <div className="mt-6 text-xs font-bold uppercase tracking-wide text-slate-400">
              Your first season includes white-glove setup.
            </div>
          </div>

          <div className="hidden rounded-panel border border-white/15 bg-white/95 p-4 text-vault-ink shadow-[0_28px_70px_rgba(0,0,0,.35)] lg:block">
            <div className="flex items-center justify-between border-b border-slate-200 pb-3">
              <div>
                <div className="flex items-center gap-2">
                  <span className="rounded-full bg-vault-ink px-2 py-0.5 text-[10px] font-black uppercase tracking-wide text-vault-gold">
                    AI Bench Notes
                  </span>
                </div>
                <div className="mt-1.5 text-2xl font-black">Q3 Watch</div>
              </div>
              <div className="rounded-md bg-vault-night px-3 py-2 text-sm font-black text-white">
                28&ndash;24
              </div>
            </div>
            <div className="mt-4 grid gap-3">
              {[
                ["Opponent", "Riverside Hawks"],
                ["Equal play", "82% on track"],
                ["Foul risk", "No. 12 at 3 fouls"],
                ["Next shift", "Fresh guards available"]
              ].map(([label, value]) => (
                <div
                  className="flex items-center justify-between gap-4 border-b border-slate-100 pb-2 last:border-0 last:pb-0"
                  key={label}
                >
                  <span className="text-sm font-bold text-slate-500">{label}</span>
                  <span className="text-right text-sm font-black">{value}</span>
                </div>
              ))}
            </div>
            <div className="mt-4 rounded-md bg-slate-50 px-3 py-2 text-xs font-bold leading-5 text-slate-600">
              Who plays the third quarter? Bench Notes answers it &mdash; with your
              rules, your roster, your game.
            </div>
          </div>
        </div>
      </section>

      {/* Truth strip */}
      <section className="border-b border-white/10 bg-vault-night text-white">
        <div className="mx-auto grid max-w-7xl sm:grid-cols-3">
          {[
            ["1", "front door — every signup lands in one registration pool"],
            ["0", "spreadsheets — rosters, schedules, and standings in one place"],
            ["24/7", "standings — updated the moment officials record a result"]
          ].map(([stat, caption], index) => (
            <div
              className={`px-8 py-9 text-center ${index > 0 ? "border-t border-white/10 sm:border-l sm:border-t-0" : ""}`}
              key={stat}
            >
              <div className="text-4xl font-black text-vault-gold">{stat}</div>
              <div className="mx-auto mt-2 max-w-[240px] text-[13px] font-bold leading-5 text-slate-400">
                {caption}
              </div>
            </div>
          ))}
        </div>
      </section>

      {/* Platform pillars */}
      <section className="bg-vault-ink py-20 text-white" id="platform">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="text-xs font-black uppercase tracking-[0.14em] text-vault-gold">
            The Platform
          </div>
          <h2 className="mt-3 max-w-2xl text-4xl font-black uppercase leading-none">
            Everything it takes to run a season.
          </h2>
          <div className="mt-12 grid gap-6 md:grid-cols-2 xl:grid-cols-4">
            <PillarCard
              accent="border-vault-red"
              eyebrow="Register"
              eyebrowClass="text-vault-red"
              title="Registration & Rosters"
              body="One embeddable form feeds a league-controlled pool. Review, assign to teams, and promote to official rosters — with guardian-first consent built in."
            />
            <PillarCard
              accent="border-vault-gold"
              eyebrow="Schedule"
              eyebrowClass="text-vault-gold"
              title="Scheduling & Game Day"
              body="Games, practices, and parent RSVPs with conflict flags. Printable scoresheets put the league's paper trail in the scorer's hands."
            />
            <PillarCard
              accent="border-emerald-500"
              eyebrow="Operate"
              eyebrowClass="text-emerald-400"
              title="League Operations"
              body="Official results, live standings, postseason brackets, and a full audit trail — opponent integrity enforced on every official game."
            />
            <PillarCard
              accent="border-sky-500"
              eyebrow="Coach"
              eyebrowClass="text-sky-400"
              title="AI Bench Notes"
              body="Per-game coaching recommendations from your roster, stats, and equal-play rules. The decision layer nobody else offers."
            />
          </div>
        </div>
      </section>

      {/* Wedge strip */}
      <section className="bg-vault-gold px-5 py-14 text-vault-ink sm:px-8" id="bench-notes">
        <div className="mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
          <div>
            <div className="text-xs font-black uppercase tracking-[0.14em] text-vault-ink/60">
              The Coaching Decision Layer
            </div>
            <div className="mt-2 max-w-3xl text-3xl font-black uppercase leading-[1.05] sm:text-4xl">
              &ldquo;See what your bench is telling you.&rdquo;
            </div>
            <p className="mt-4 max-w-2xl text-sm font-bold leading-6 text-vault-ink/70">
              Stats apps count the game. Admin apps schedule it. AthleteVault is the
              only platform that helps coaches make the call &mdash; lineups, rotations,
              and minutes that honor your league&rsquo;s equal-play rules.
            </p>
          </div>
          <Link
            className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-md bg-vault-ink px-7 text-sm font-black uppercase tracking-wide text-white shadow-[0_14px_30px_rgba(17,19,24,.35)] transition hover:bg-black"
            href="/get-started"
          >
            Bring It to Your League
          </Link>
        </div>
      </section>

      {/* Demo league */}
      <section className="bg-vault-field py-20" id="demo">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="text-xs font-black uppercase tracking-[0.14em] text-vault-red">
            See It in Action
          </div>
          <h2 className="mt-3 text-4xl font-black uppercase leading-none">
            A real league, running live.
          </h2>
          <div className="mt-10 grid gap-6 lg:grid-cols-2">
            <article className="overflow-hidden rounded-panel border border-slate-200 bg-white shadow-[0_18px_42px_rgba(17,19,24,.10)]">
              <div className="relative flex h-44 items-end overflow-hidden bg-vault-ink p-5">
                <div className="absolute inset-0 bg-[linear-gradient(115deg,#111318_0%,#23191e_55%,#bb171e_130%)] opacity-95" />
                <div
                  aria-hidden="true"
                  className="pointer-events-none absolute inset-y-0 right-0 w-2/3 bg-[linear-gradient(90deg,rgba(255,255,255,.08)_1px,transparent_1px),linear-gradient(0deg,rgba(255,255,255,.05)_1px,transparent_1px)] bg-[length:36px_36px]"
                />
                <div className="relative z-10">
                  <span className="rounded-sm bg-vault-gold px-2.5 py-1 text-[10px] font-black uppercase tracking-wide text-vault-ink">
                    Demo League
                  </span>
                  <div className="mt-2 text-2xl font-black uppercase text-white">
                    NorthStar Hoops AAU
                  </div>
                </div>
              </div>
              <div className="p-6">
                <p className="text-sm font-bold leading-6 text-slate-600">
                  Youth basketball &middot; Summer &amp; Fall 2026 seasons &middot; live
                  registration, schedules, and coach applications &mdash; the public face
                  every AthleteVault league gets.
                </p>
                <div className="mt-5 grid gap-3 sm:inline-grid sm:grid-cols-2">
                  <Link
                    className="inline-flex min-h-11 items-center justify-center rounded-md bg-vault-ink px-5 text-sm font-black text-white shadow-[0_10px_24px_rgba(17,19,24,.22)] transition hover:bg-black"
                    href={DEMO_LEAGUE_HREF}
                  >
                    Visit the League Site
                  </Link>
                  <Link
                    className="inline-flex min-h-11 items-center justify-center rounded-md border border-slate-200 bg-white px-5 text-sm font-black text-slate-700 shadow-[0_6px_16px_rgba(17,19,24,.10)] transition hover:bg-slate-50"
                    href={`${DEMO_LEAGUE_HREF}/coach`}
                  >
                    Coach Application
                  </Link>
                </div>
                {isDemoLeagueEnabled() ? (
                  <div className="mt-5 border-t border-slate-100 pt-4">
                    <div className="text-[10px] font-black uppercase tracking-wide text-slate-400">
                      Or test drive every role — no account needed
                    </div>
                    <div className="mt-2.5 grid grid-cols-2 gap-2 sm:grid-cols-3">
                      {demoPersonas.map((persona) => (
                        <form action={enterDemoSession} className="min-w-0" key={persona.key}>
                          <input name="persona" type="hidden" value={persona.key} />
                          <button
                            className="inline-flex min-h-10 w-full items-center justify-center rounded-md border border-vault-gold/70 bg-white px-3 text-xs font-black uppercase tracking-wide text-vault-ink shadow-[0_6px_16px_rgba(17,19,24,.10)] transition hover:border-vault-red hover:text-vault-red"
                            title={persona.description}
                            type="submit"
                          >
                            {persona.label}
                          </button>
                        </form>
                      ))}
                    </div>
                  </div>
                ) : null}
              </div>
            </article>

            <article className="flex flex-col justify-between overflow-hidden rounded-panel border-2 border-dashed border-slate-300 bg-white/70 p-6">
              <div>
                <span className="rounded-sm bg-vault-red px-2.5 py-1 text-[10px] font-black uppercase tracking-wide text-white">
                  Your League Here
                </span>
                <h3 className="mt-4 text-2xl font-black uppercase leading-tight">
                  Bring your league onto AthleteVault.
                </h3>
                <p className="mt-3 text-sm font-bold leading-6 text-slate-600">
                  A one-time setup fee plus simple seasonal pricing &mdash; and we build
                  your first season with you: structure, registration, and the public
                  site, ready before tryouts.
                </p>
                <ul className="mt-5 grid gap-2.5 text-sm font-bold text-slate-700">
                  {[
                    "Your own league site with registration built in",
                    "Coach applications with background-check workflow",
                    "White-glove first-season onboarding"
                  ].map((item) => (
                    <li className="flex items-start gap-2.5" key={item}>
                      <span className="mt-1.5 h-2 w-2 shrink-0 rounded-full bg-vault-red" />
                      {item}
                    </li>
                  ))}
                </ul>
              </div>
              <div className="mt-6">
                <Link
                  className="inline-flex min-h-11 items-center justify-center rounded-md bg-vault-red px-5 text-sm font-black text-white shadow-[0_14px_30px_rgba(215,25,32,.22)] transition hover:bg-red-700"
                  href="/get-started"
                >
                  Request Access
                </Link>
              </div>
            </article>
          </div>
        </div>
      </section>

      {/* How it works */}
      <section className="bg-vault-ink py-20 text-white" id="how-it-works">
        <div className="mx-auto max-w-7xl px-5 sm:px-8">
          <div className="text-xs font-black uppercase tracking-[0.14em] text-vault-gold">
            How It Works
          </div>
          <h2 className="mt-3 text-4xl font-black uppercase leading-none">
            Three steps to opening night.
          </h2>
          <div className="mt-12 grid gap-6 md:grid-cols-3">
            <StepCard
              number="01"
              title="Sign up"
              body="Create your account and your league. We provision the workspace and your league's public site."
            />
            <StepCard
              number="02"
              title="Build the season together"
              body="Seasons, divisions, and teams — set up in the admin, with hands-on help from us for your first season."
            />
            <StepCard
              number="03"
              title="Open registration & play"
              body="Share one link or embed the form on your site. Families sign up, coaches get rosters, standings run themselves."
            />
          </div>
        </div>
      </section>

      {/* CTA band */}
      <section className="relative overflow-hidden bg-vault-red px-5 py-16 text-white sm:px-8">
        <div
          aria-hidden="true"
          className="pointer-events-none absolute inset-y-0 right-0 w-1/2 bg-[linear-gradient(90deg,rgba(255,255,255,.10)_1px,transparent_1px),linear-gradient(0deg,rgba(255,255,255,.07)_1px,transparent_1px)] bg-[length:44px_44px]"
        />
        <div className="relative z-10 mx-auto flex max-w-7xl flex-col items-start justify-between gap-6 lg:flex-row lg:items-center">
          <div>
            <h2 className="text-4xl font-black uppercase leading-none">
              Ready to run a better season?
            </h2>
            <p className="mt-3 text-sm font-bold text-red-100">
              Get in before tryouts &mdash; your first season includes white-glove setup.
            </p>
          </div>
          <Link
            className="inline-flex min-h-12 shrink-0 items-center justify-center rounded-md bg-white px-8 text-sm font-black uppercase tracking-wide text-vault-red shadow-[0_14px_30px_rgba(0,0,0,.20)] transition hover:bg-red-50"
            href="/get-started"
          >
            Get Started
          </Link>
        </div>
      </section>

      {/* Footer */}
      <footer className="bg-vault-ink px-5 pb-8 pt-14 text-white sm:px-8">
        <div className="mx-auto grid max-w-7xl gap-10 border-b border-white/10 pb-10 md:grid-cols-[2fr_1fr_1fr_1fr]">
          <div>
            <div className="flex items-center gap-3">
              <div className="grid h-9 w-9 place-items-center rounded-md bg-vault-red text-xs font-black">
                AV
              </div>
              <span className="text-lg font-black">AthleteVault</span>
            </div>
            <p className="mt-4 max-w-xs text-sm font-bold leading-6 text-slate-400">
              League management and coaching intelligence for youth basketball.
            </p>
          </div>
          <FooterColumn
            heading="Platform"
            links={[
              ["Registration & Rosters", "#platform"],
              ["Scheduling & Game Day", "#platform"],
              ["AI Bench Notes", "#bench-notes"]
            ]}
          />
          <FooterColumn
            heading="Leagues"
            links={[
              ["Demo — NorthStar Hoops", DEMO_LEAGUE_HREF],
              ["Coach Application", `${DEMO_LEAGUE_HREF}/coach`],
              ["How It Works", "#how-it-works"]
            ]}
          />
          <FooterColumn
            heading="Account"
            links={[
              ["Log In", "/login"],
              ["Get Started", "/get-started"],
              ["Pricing", "/pricing"],
              ["Parent Portal", "/login"]
            ]}
          />
        </div>
        <div className="mx-auto max-w-7xl pt-6 text-xs font-bold text-slate-500">
          &copy; 2026 AthleteVault. All rights reserved. ·{" "}
          <Link className="hover:text-white" href="/privacy">Privacy</Link> ·{" "}
          <Link className="hover:text-white" href="/terms">Terms</Link>
        </div>
      </footer>
    </main>
  );
}

function PillarCard({
  accent,
  body,
  eyebrow,
  eyebrowClass,
  title
}: {
  accent: string;
  body: string;
  eyebrow: string;
  eyebrowClass: string;
  title: string;
}) {
  return (
    <article
      className={`rounded-panel border-t-4 ${accent} bg-vault-night p-6 shadow-[0_18px_42px_rgba(0,0,0,.25)]`}
    >
      <div className={`text-[11px] font-black uppercase tracking-[0.12em] ${eyebrowClass}`}>
        {eyebrow}
      </div>
      <h3 className="mt-2.5 text-xl font-black uppercase leading-tight">{title}</h3>
      <p className="mt-3 text-sm font-bold leading-6 text-slate-400">{body}</p>
    </article>
  );
}

function StepCard({
  body,
  number,
  title
}: {
  body: string;
  number: string;
  title: string;
}) {
  return (
    <article className="rounded-panel border border-white/10 bg-vault-night p-6">
      <div className="text-4xl font-black text-vault-red">{number}</div>
      <h3 className="mt-3 text-xl font-black uppercase leading-tight">{title}</h3>
      <p className="mt-3 text-sm font-bold leading-6 text-slate-400">{body}</p>
    </article>
  );
}

function FooterColumn({
  heading,
  links
}: {
  heading: string;
  links: [string, string][];
}) {
  return (
    <div>
      <div className="text-[11px] font-black uppercase tracking-[0.12em] text-slate-500">
        {heading}
      </div>
      <ul className="mt-4 grid gap-2.5">
        {links.map(([label, href]) => (
          <li key={label}>
            <Link
              className="text-sm font-bold text-slate-300 transition hover:text-white"
              href={href}
            >
              {label}
            </Link>
          </li>
        ))}
      </ul>
    </div>
  );
}
