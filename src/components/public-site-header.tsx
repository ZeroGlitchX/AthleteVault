import Link from "next/link";

const publicLinks = [
  ["Platform", "/#platform"],
  ["Bench Notes", "/#bench-notes"],
  ["Demo League", "/#demo"],
  ["How It Works", "/#how-it-works"]
] as const;

export function PublicSiteHeader({ subtitle }: { subtitle?: string }) {
  return (
    <header className="sticky top-0 z-30 border-b border-white/10 bg-vault-ink/95 px-5 py-3 text-white backdrop-blur sm:px-8">
      <div className="mx-auto flex max-w-7xl items-center justify-between gap-2 sm:gap-4">
        <Link className="flex min-w-0 flex-1 items-center gap-2 sm:gap-3" href="/">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-vault-red text-sm font-black">
            AV
          </div>
          <div className="min-w-0">
            <div className="truncate text-lg font-black leading-none">AthleteVault</div>
            <div className="mt-1 truncate text-[8px] font-bold uppercase tracking-normal text-slate-300 sm:text-[10px] sm:tracking-wide">
              {subtitle ?? "League Management · Coaching Intelligence"}
            </div>
          </div>
        </Link>

        <nav className="hidden items-center gap-1 text-sm font-black text-slate-200 lg:flex">
          {publicLinks.map(([label, href]) => (
            <Link className="rounded-md px-3 py-2 hover:bg-white/10" href={href} key={href}>
              {label}
            </Link>
          ))}
          <Link className="rounded-md px-3 py-2 hover:bg-white/10" href="/pricing">
            Pricing
          </Link>
        </nav>

        <div className="flex shrink-0 items-center gap-2">
          <details className="group relative lg:hidden">
            <summary className="flex h-10 cursor-pointer list-none items-center justify-center gap-2 rounded-md border border-white/20 px-3 text-xs font-black uppercase tracking-wide text-white transition hover:bg-white/10 focus-visible:outline focus-visible:outline-2 focus-visible:outline-offset-2 focus-visible:outline-vault-gold [&::-webkit-details-marker]:hidden">
              <svg aria-hidden="true" className="h-4 w-4" fill="none" viewBox="0 0 24 24">
                <path className="group-open:hidden" d="M4 7h16M4 12h16M4 17h16" stroke="currentColor" strokeLinecap="round" strokeWidth="2" />
                <path className="hidden group-open:block" d="m6 6 12 12M18 6 6 18" stroke="currentColor" strokeLinecap="round" strokeWidth="2" />
              </svg>
              <span className="hidden sm:inline">Menu</span>
              <span className="sr-only sm:hidden">Open navigation menu</span>
            </summary>
            <nav className="absolute right-0 top-[calc(100%+0.75rem)] z-50 grid w-64 overflow-hidden rounded-lg border border-white/15 bg-vault-ink p-2 text-sm font-black text-slate-100 shadow-2xl">
              <Link className="rounded-md px-4 py-3 hover:bg-white/10" href="/">Home</Link>
              {publicLinks.map(([label, href]) => (
                <Link className="rounded-md px-4 py-3 hover:bg-white/10" href={href} key={href}>
                  {label}
                </Link>
              ))}
              <Link className="rounded-md px-4 py-3 hover:bg-white/10" href="/pricing">Pricing</Link>
              <Link className="rounded-md px-4 py-3 hover:bg-white/10 sm:hidden" href="/login">Log In</Link>
            </nav>
          </details>
          <Link className="hidden h-10 items-center justify-center rounded-md px-3 text-sm font-black text-slate-300 hover:text-white sm:inline-flex" href="/login">
            Log In
          </Link>
          <Link className="inline-flex h-10 items-center justify-center whitespace-nowrap rounded-md bg-vault-red px-3 text-xs font-black text-white shadow-[0_14px_30px_rgba(215,25,32,.25)] transition hover:bg-red-700 sm:px-4" href="/get-started">
            Get Started
          </Link>
        </div>
      </div>
    </header>
  );
}
