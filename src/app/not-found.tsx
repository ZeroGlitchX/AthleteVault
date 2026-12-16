import Link from "next/link";

// App-wide fallback for notFound() calls and unmatched routes. Replaces Next's
// bare default so a 404 (e.g. opening a team's coach page you don't have access
// to) lands on a branded, navigable page instead of a blank screen.
export default function NotFound() {
  return (
    <main className="grid min-h-screen place-items-center bg-[#eef2f7] px-4 text-vault-ink">
      <section className="w-full max-w-lg rounded-panel border border-slate-200 bg-white p-8 text-center shadow-[0_22px_55px_rgba(17,19,24,.13)]">
        <div className="mx-auto grid h-12 w-12 place-items-center rounded-md bg-vault-red text-sm font-black text-white">
          AV
        </div>
        <div className="mt-5 text-xs font-black uppercase tracking-wide text-vault-red">
          Page unavailable
        </div>
        <h1 className="mt-2 text-3xl font-black uppercase leading-none">
          We couldn&apos;t open that page
        </h1>
        <p className="mt-4 text-sm font-bold leading-6 text-slate-500">
          It may have moved, or it isn&apos;t available to your current workspace. A
          team&apos;s coach pages are limited to that team&apos;s coaches — league-wide
          operations live in your League Ops console.
        </p>
        <div className="mt-6 flex flex-wrap justify-center gap-3">
          <Link
            className="inline-flex min-h-11 items-center rounded-md bg-vault-red px-5 text-sm font-black text-white shadow-[0_12px_26px_rgba(187,23,30,.22)] transition hover:bg-red-700"
            href="/workspaces"
          >
            Return to your workspaces
          </Link>
          <Link
            className="inline-flex min-h-11 items-center rounded-md border border-slate-200 bg-white px-5 text-sm font-black text-vault-ink transition hover:border-vault-red hover:text-vault-red"
            href="/"
          >
            Go home
          </Link>
        </div>
      </section>
    </main>
  );
}
