import Link from "next/link";

export function TeamAccessRequired() {
  return (
    <main className="min-h-screen bg-[#eef2f7] px-4 py-10 text-vault-ink">
      <section className="mx-auto max-w-xl rounded-panel border border-slate-200 bg-white p-6 shadow-[0_22px_55px_rgba(17,19,24,.1)] sm:p-8">
        <div className="text-xs font-black uppercase text-vault-red">
          Team access required
        </div>
        <h1 className="mt-2 text-3xl font-black uppercase">Workspace Unavailable</h1>
        <p className="mt-4 text-sm font-bold leading-6 text-slate-600">
          This team exists, but your account has not been assigned permission to
          manage it. Ask an organization, league, or platform administrator to grant
          the appropriate access.
        </p>
        <div className="mt-6 flex flex-wrap gap-3">
          <Link
            className="inline-flex min-h-11 items-center rounded-md bg-vault-night px-4 text-sm font-black text-white hover:bg-black"
            href="/login"
          >
            Return to Workspaces
          </Link>
          <Link
            className="inline-flex min-h-11 items-center rounded-md border border-slate-200 bg-white px-4 text-sm font-black text-slate-700 hover:bg-slate-50"
            href="/"
          >
            Public Home
          </Link>
        </div>
      </section>
    </main>
  );
}
