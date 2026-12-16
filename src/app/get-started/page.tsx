import type { Metadata } from "next";
import Link from "next/link";
import { PublicSiteHeader } from "@/components/public-site-header";

export const metadata: Metadata = {
  title: "Get Started — AthleteVault"
};

const STEPS = [
  {
    number: "01",
    title: "Create your account",
    body: "Sign up in under a minute. Your account is your identity — league access follows once your league exists."
  },
  {
    number: "02",
    title: "We build your league with you",
    body: "Seasons, divisions, teams, and your public league site — set up together in a white-glove onboarding session for your first season."
  },
  {
    number: "03",
    title: "Open registration & play",
    body: "Share one link or embed the form on your site. Families sign up, coaches get rosters, and standings run themselves."
  }
];

const INCLUDED = [
  "Your own public league site with registration built in",
  "One registration pool — review, assign, and promote to official rosters",
  "Guardian-first consent and scoped parent access",
  "Scheduling, attendance, printable scoresheets, and official results",
  "Live standings and postseason views",
  "AI Bench Notes for every head coach",
  "Coach applications with a background-check workflow"
];

export default function GetStartedPage() {
  return (
    <main className="min-h-screen bg-vault-field text-vault-ink">
      <PublicSiteHeader subtitle="Get Started" />

      <section className="mx-auto grid max-w-6xl gap-6 px-5 py-10 sm:px-8 lg:grid-cols-[minmax(0,1fr)_400px]">
        <div>
          <div className="relative overflow-hidden rounded-panel bg-vault-ink p-6 text-white shadow-[0_22px_55px_rgba(17,19,24,.13)] sm:p-8">
            <div
              aria-hidden="true"
              className="absolute inset-0 bg-cover bg-center opacity-40"
              style={{ backgroundImage: "url('/images/landing/basketball-net.avif')" }}
            />
            <div className="absolute inset-0 bg-[linear-gradient(115deg,rgba(17,19,24,.96)_0%,rgba(35,25,30,.82)_54%,rgba(187,23,30,.55)_100%)]" />
            <div
              aria-hidden="true"
              className="pointer-events-none absolute inset-y-0 right-0 hidden w-1/2 border-l border-white/10 bg-[linear-gradient(90deg,rgba(255,255,255,.12)_1px,transparent_1px),linear-gradient(0deg,rgba(255,255,255,.08)_1px,transparent_1px)] bg-[length:42px_42px] md:block"
            />
            <div className="relative z-10">
              <div className="text-xs font-black uppercase text-vault-gold">
                Bring your league onto AthleteVault
              </div>
              <h1 className="mt-3 text-4xl font-black uppercase leading-none sm:text-5xl">
                Start your league
              </h1>
              <p className="mt-4 max-w-2xl text-sm font-bold leading-6 text-slate-300">
                A one-time $100 setup fee, then just $3 per player per year —
                billed annually with no auto-renewal, and your first year
                includes white-glove onboarding. We build the league with you:
                structure, registration, and your public site, ready before
                tryouts.
              </p>
            </div>
          </div>

          <div className="mt-6 grid gap-4 sm:grid-cols-3">
            {STEPS.map((step) => (
              <article
                className="rounded-panel border border-slate-200 bg-white p-5 shadow-sm"
                key={step.number}
              >
                <div className="text-3xl font-black text-vault-red">{step.number}</div>
                <h2 className="mt-2 text-lg font-black uppercase leading-tight">
                  {step.title}
                </h2>
                <p className="mt-2 text-sm font-bold leading-6 text-slate-600">
                  {step.body}
                </p>
              </article>
            ))}
          </div>
        </div>

        <section className="rounded-panel border border-slate-200 bg-white p-5 shadow-sm sm:p-6">
          <div className="text-xs font-black uppercase text-vault-red">
            Everything included
          </div>
          <h2 className="mt-2 text-2xl font-black">One platform, whole season</h2>
          <ul className="mt-4 grid gap-2.5">
            {INCLUDED.map((item) => (
              <li className="flex items-start gap-2.5 text-sm font-bold leading-6 text-slate-700" key={item}>
                <span className="mt-2 h-2 w-2 shrink-0 rounded-full bg-vault-red" />
                {item}
              </li>
            ))}
          </ul>
          <div className="mt-6 grid gap-3">
            <Link
              className="inline-flex min-h-12 items-center justify-center rounded-md bg-vault-red px-5 text-sm font-black uppercase tracking-wide text-white shadow-[0_14px_30px_rgba(215,25,32,.25)] transition hover:bg-red-700"
              href="/sign-up?redirect_url=/start-league"
            >
              Create Your Account
            </Link>
            <Link
              className="inline-flex min-h-12 items-center justify-center rounded-md border border-slate-200 bg-white px-5 text-sm font-black text-slate-700 shadow-[0_6px_16px_rgba(17,19,24,.10)] transition hover:bg-slate-50"
              href="/l/northstar-hoops-aau"
            >
              Explore the Demo League First
            </Link>
          </div>
          <p className="mt-4 text-xs font-bold leading-5 text-slate-500">
            After you sign up, you&rsquo;ll name your league and check out — then
            we schedule your league setup together and your workspace goes live.
          </p>
        </section>
      </section>

      <footer className="px-5 pb-10 sm:px-8">
        <div className="mx-auto max-w-6xl text-xs font-bold text-slate-500">
          &copy; 2026 AthleteVault. All rights reserved. ·{" "}
          <Link className="hover:text-vault-red" href="/privacy">Privacy</Link> ·{" "}
          <Link className="hover:text-vault-red" href="/terms">Terms</Link>
        </div>
      </footer>
    </main>
  );
}
