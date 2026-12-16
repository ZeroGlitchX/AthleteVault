import Link from "next/link";
import { APP_TIME_ZONE } from "@/lib/datetime";
import type { PublicLeagueSite, PublicLeagueSeason } from "@/lib/public-league";

export function LeagueSite({ site }: { site: PublicLeagueSite }) {
  const initials = site.name
    .split(/\s+/)
    .map((word) => word[0])
    .join("")
    .slice(0, 3)
    .toUpperCase();
  const enrolling = site.seasons.filter((season) => seasonAcceptsRegistrations(season));
  const primaryRegisterHref = enrolling[0]?.registrationEmbedKey
    ? `/register/${enrolling[0].registrationEmbedKey}`
    : "#programs";

  return (
    <main className="min-h-screen bg-[#eef2f7] text-vault-ink">
      <header className="sticky top-0 z-30 border-b border-white/10 bg-vault-night/95 px-5 py-3 text-white backdrop-blur sm:px-8">
        <div className="mx-auto flex max-w-6xl items-center justify-between gap-2 sm:gap-4">
          <Link className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3" href={`/l/${site.slug}`}>
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-vault-red text-sm font-black">
              {initials}
            </div>
            <div className="min-w-0">
              <div className="truncate text-base font-black leading-none">{site.name}</div>
              <div className="mt-1 truncate text-[8px] font-bold uppercase tracking-normal text-slate-300 sm:text-[10px] sm:tracking-wide">
                {site.organizationName}
              </div>
            </div>
          </Link>
          <nav className="hidden items-center gap-1 text-sm font-black text-slate-200 md:flex">
            <a className="rounded-md px-3 py-2 hover:bg-white/10" href="#programs">Programs</a>
            <a className="rounded-md px-3 py-2 hover:bg-white/10" href="#schedule">Schedule</a>
            <a className="rounded-md px-3 py-2 hover:bg-white/10" href="#coaches">Coaches</a>
          </nav>
          <div className="flex shrink-0 items-center gap-2">
            <details className="group relative md:hidden">
              <summary className="flex h-9 cursor-pointer list-none items-center justify-center gap-2 rounded-md border border-white/20 px-3 text-xs font-black uppercase text-white hover:bg-white/10 [&::-webkit-details-marker]:hidden">
                <svg aria-hidden="true" className="h-4 w-4" fill="none" viewBox="0 0 24 24">
                  <path className="group-open:hidden" d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeLinecap="round" strokeWidth="2" />
                  <path className="hidden group-open:block" d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeLinecap="round" strokeWidth="2" />
                </svg>
                <span className="sr-only">Open navigation menu</span>
              </summary>
              <nav className="absolute right-0 top-[calc(100%+0.75rem)] z-50 grid w-60 overflow-hidden rounded-lg border border-white/15 bg-vault-night p-2 text-sm font-black text-slate-100 shadow-2xl">
                <Link className="rounded-md px-4 py-3 hover:bg-white/10" href={`/l/${site.slug}`}>League Home</Link>
                <a className="rounded-md px-4 py-3 hover:bg-white/10" href="#programs">Programs</a>
                <a className="rounded-md px-4 py-3 hover:bg-white/10" href="#schedule">Schedule</a>
                <a className="rounded-md px-4 py-3 hover:bg-white/10" href="#coaches">Coaches</a>
                <Link className="rounded-md px-4 py-3 hover:bg-white/10" href="/">AthleteVault Home</Link>
                <Link className="rounded-md px-4 py-3 hover:bg-white/10 sm:hidden" href="/login">Log In</Link>
              </nav>
            </details>
            <Link
              className="hidden h-9 items-center rounded-md px-3 text-xs font-black text-slate-300 hover:text-white sm:inline-flex"
              href="/login"
            >
              Log In
            </Link>
            <Link
              className="inline-flex h-9 items-center justify-center rounded-md bg-vault-red px-4 text-sm font-black text-white shadow-[0_10px_24px_rgba(187,23,30,.28)] transition hover:bg-red-700"
              href={primaryRegisterHref}
            >
              Register
            </Link>
          </div>
        </div>
      </header>

      {/* Hero */}
      <section className="relative overflow-hidden bg-vault-night text-white">
        <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-1/2 bg-[linear-gradient(90deg,rgba(255,255,255,.10)_1px,transparent_1px),linear-gradient(0deg,rgba(255,255,255,.07)_1px,transparent_1px)] bg-[length:44px_44px] md:block" />
        <div className="absolute inset-0 bg-[linear-gradient(115deg,#111318_0%,#23191e_55%,#bb171e_130%)] opacity-95" />
        <div className="relative z-10 mx-auto max-w-6xl px-5 py-16 sm:px-8 sm:py-20">
          <div className="text-xs font-black uppercase tracking-wide text-vault-gold">
            Youth Basketball · {site.teamCount} teams
          </div>
          <h1 className="mt-3 max-w-3xl text-4xl font-black uppercase leading-[0.9] sm:text-6xl">
            {site.name}
          </h1>
          <p className="mt-5 max-w-2xl text-lg font-bold leading-8 text-slate-200">
            Competitive, equal-play youth basketball. Register your player, follow the
            schedule, and join a program that puts development and playing time first.
          </p>
          <div className="mt-8 flex flex-wrap gap-3">
            <Link
              className="inline-flex min-h-11 items-center justify-center rounded-md bg-vault-red px-6 text-sm font-black text-white shadow-[0_18px_36px_rgba(215,25,32,.28)] transition hover:bg-red-700"
              href={primaryRegisterHref}
            >
              Register a Player
            </Link>
            <Link
              className="inline-flex min-h-11 items-center justify-center rounded-md border border-white/25 bg-white/10 px-6 text-sm font-black text-white transition hover:bg-white/15"
              href={`/l/${site.slug}/coach`}
            >
              Coach With Us
            </Link>
          </div>
        </div>
      </section>

      {/* Programs / seasons */}
      <section className="mx-auto max-w-6xl px-5 py-12 sm:px-8" id="programs">
        <SectionHeading eyebrow="Programs" title="Seasons & divisions" />
        {site.seasons.length ? (
          <div className="mt-6 grid gap-4 md:grid-cols-2 lg:grid-cols-3">
            {site.seasons.map((season) => (
              <SeasonCard key={season.id} season={season} />
            ))}
          </div>
        ) : (
          <p className="mt-6 rounded-panel border border-slate-200 bg-white p-6 text-sm font-bold text-slate-500">
            No seasons are published yet. Check back soon.
          </p>
        )}
      </section>

      {/* Schedule */}
      <section className="bg-white py-12" id="schedule">
        <div className="mx-auto max-w-6xl px-5 sm:px-8">
          <SectionHeading eyebrow="Schedule" title="Upcoming games" />
          {site.upcomingGames.length ? (
            <div className="mt-6 overflow-hidden rounded-panel border border-slate-200">
              {site.upcomingGames.map((game, index) => (
                <div
                  className="flex flex-wrap items-center justify-between gap-3 border-b border-slate-100 px-4 py-3 last:border-0 sm:px-5"
                  key={index}
                >
                  <div className="min-w-0">
                    <div className="font-black text-vault-ink">
                      {game.team} <span className="text-slate-400">vs.</span> {game.opponent}
                    </div>
                    <div className="mt-0.5 text-xs font-bold text-slate-500">
                      {game.location ?? "Location TBD"}
                    </div>
                  </div>
                  <div className="shrink-0 rounded-md bg-slate-100 px-3 py-1.5 text-xs font-black text-slate-600">
                    {formatGameDate(game.startsAt)}
                  </div>
                </div>
              ))}
            </div>
          ) : (
            <p className="mt-6 rounded-panel border border-slate-200 bg-white p-6 text-sm font-bold text-slate-500">
              No upcoming games are scheduled right now.
            </p>
          )}
        </div>
      </section>

      {/* Coaches */}
      <section className="mx-auto max-w-6xl px-5 py-12 sm:px-8" id="coaches">
        <div className="overflow-hidden rounded-panel border border-slate-200 bg-vault-night text-white shadow-sm">
          <div className="grid gap-6 p-6 sm:p-9 lg:grid-cols-[1fr_320px] lg:items-center">
            <div>
              <div className="text-xs font-black uppercase tracking-wide text-vault-gold">
                Coach with {site.name}
              </div>
              <h2 className="mt-2 text-3xl font-black uppercase leading-none">
                Lead a team this season
              </h2>
              <p className="mt-4 max-w-2xl font-bold leading-7 text-slate-300">
                We&rsquo;re always looking for volunteer coaches. Apply below — every coach
                completes a background check before being placed with a team, so families
                can trust who&rsquo;s on the bench.
              </p>
            </div>
            <div className="grid gap-3">
              <Link
                className="inline-flex min-h-12 items-center justify-center rounded-md bg-vault-red px-5 text-sm font-black text-white shadow-[0_14px_30px_rgba(187,23,30,.28)] transition hover:bg-red-700"
                href={`/l/${site.slug}/coach`}
              >
                Apply to Coach
              </Link>
              <div className="rounded-md border border-white/15 bg-white/5 px-4 py-3 text-xs font-bold leading-5 text-slate-300">
                Includes a required background check before placement.
              </div>
            </div>
          </div>
        </div>
      </section>

      <footer className="border-t border-slate-200 bg-white px-5 py-8 sm:px-8">
        <div className="mx-auto flex max-w-6xl flex-wrap items-center justify-between gap-3 text-sm font-bold text-slate-500">
          <div>
            © {site.name}. Youth basketball operations.
          </div>
          <div className="flex items-center gap-3">
            <Link className="hover:text-vault-red" href="/login">Log In</Link>
            <span aria-hidden="true">·</span>
            <Link className="hover:text-vault-red" href="/privacy">Privacy</Link>
            <span aria-hidden="true">·</span>
            <span className="text-slate-400">Powered by AthleteVault</span>
          </div>
        </div>
      </footer>
    </main>
  );
}

function SeasonCard({ season }: { season: PublicLeagueSeason }) {
  const status = seasonStatus(season);
  return (
    <article className="flex flex-col rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
      <div className="flex items-center justify-between gap-2">
        <h3 className="text-xl font-black text-vault-ink">{season.name}</h3>
        <span
          className={`inline-flex items-center rounded-full px-2.5 py-0.5 text-[10px] font-black uppercase tracking-wide ${status.className}`}
        >
          {status.label}
        </span>
      </div>
      {season.divisions.length ? (
        <div className="mt-3 flex flex-wrap gap-1.5">
          {season.divisions.map((division) => (
            <span
              className="inline-flex items-center rounded-full bg-slate-100 px-2.5 py-1 text-[11px] font-bold text-slate-600"
              key={division}
            >
              {division}
            </span>
          ))}
        </div>
      ) : (
        <p className="mt-3 text-xs font-bold text-slate-400">Divisions announced soon.</p>
      )}
      <div className="mt-5 flex-1" />
      {seasonAcceptsRegistrations(season) ? (
        <Link
          className="inline-flex min-h-10 items-center justify-center rounded-md bg-vault-red px-4 text-sm font-black text-white transition hover:bg-red-700"
          href={`/register/${season.registrationEmbedKey}`}
        >
          Register for {season.name}
        </Link>
      ) : (
        <span className="inline-flex min-h-10 items-center justify-center rounded-md bg-slate-100 px-4 text-sm font-black text-slate-400">
          Registration closed
        </span>
      )}
    </article>
  );
}

function SectionHeading({ eyebrow, title }: { eyebrow: string; title: string }) {
  return (
    <div>
      <div className="text-xs font-black uppercase tracking-wide text-vault-red">{eyebrow}</div>
      <h2 className="mt-1 text-3xl font-black uppercase leading-none text-vault-ink">{title}</h2>
    </div>
  );
}

// The registration CTA requires the season's registration window to actually be
// open — season status alone isn't enough (the intake API enforces both, so a
// status-only check would render a button that leads to a closed form).
function seasonAcceptsRegistrations(season: PublicLeagueSeason) {
  return Boolean(
    season.registrationEmbedKey && season.registrationOpen && season.status !== "closed"
  );
}

function seasonStatus(season: PublicLeagueSeason) {
  if (season.status === "closed") {
    return { label: "Closed", className: "bg-slate-100 text-slate-500" };
  }

  if (seasonAcceptsRegistrations(season)) {
    return { label: "Enrolling", className: "bg-vault-gold text-vault-night" };
  }

  // Registration is shut but the season itself is open: use the season dates to
  // say the honest thing — a season already underway is "In season", not
  // "Coming soon".
  const today = new Date().toISOString().slice(0, 10);
  if (season.startsOn && season.startsOn <= today && (!season.endsOn || season.endsOn >= today)) {
    return { label: "In season", className: "bg-emerald-100 text-emerald-700" };
  }
  if (season.startsOn && season.startsOn > today) {
    return { label: "Coming soon", className: "bg-slate-100 text-slate-500" };
  }
  return { label: "Registration closed", className: "bg-slate-100 text-slate-500" };
}

function formatGameDate(value: string) {
  return new Intl.DateTimeFormat("en-US", {
    weekday: "short",
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: APP_TIME_ZONE
  }).format(new Date(value));
}
