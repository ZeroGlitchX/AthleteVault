import Link from "next/link";

export default function OfflinePage() {
  return (
    <main className="grid min-h-screen place-items-center bg-[#eef2f7] px-5 py-10 text-vault-ink">
      <section className="w-full max-w-lg rounded-panel border border-slate-200 bg-white p-6 text-center shadow-[0_18px_45px_rgba(17,19,24,.12)] sm:p-8">
        <div className="mx-auto grid h-14 w-14 place-items-center rounded-xl bg-vault-red text-lg font-black text-white">
          AV
        </div>
        <div className="mt-6 text-xs font-black uppercase tracking-[.12em] text-vault-red">
          Offline
        </div>
        <h1 className="mt-2 text-3xl font-black uppercase">
          The bench lost its signal.
        </h1>
        <p className="mt-4 text-sm font-bold leading-6 text-slate-600">
          Reconnect to open team, roster, schedule, or coaching data. AthleteVault
          does not cache private player information in the offline shell.
        </p>
        <Link
          className="mt-6 inline-flex min-h-11 items-center justify-center rounded-md bg-vault-night px-5 text-sm font-black text-white"
          href="/"
        >
          Try Again
        </Link>
      </section>
    </main>
  );
}
