import Link from "next/link";
import { APP_TIME_ZONE } from "@/lib/datetime";
import { claimScorekeeperAccess } from "@/lib/actions/scorekeeper-access";
import { getScorekeeperAccessData } from "@/lib/scorekeeper-access";

export const dynamic = "force-dynamic";

export default async function ScorekeeperAccessPage({
  params
}: {
  params: Promise<{ token: string }>;
}) {
  const { token } = await params;
  const data = await getScorekeeperAccessData(token);

  return (
    <main className="min-h-screen bg-[#eef2f7]">
      <header className="border-b border-white/10 bg-vault-night px-6 py-4 text-white">
        <div className="mx-auto flex max-w-7xl items-center justify-between gap-4">
          <Link className="flex min-w-0 items-center gap-3" href="/">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-vault-red text-sm font-black">
              AV
            </div>
            <div className="min-w-0">
              <div className="truncate text-lg font-black leading-none">AthleteVault</div>
              <div className="mt-1 text-xs font-bold uppercase text-slate-300">
                GameDay Access
              </div>
            </div>
          </Link>
          <div className="hidden text-sm font-bold text-slate-300 sm:block">
            Scorekeeper Link
          </div>
        </div>
      </header>

      <section className="mx-auto grid max-w-4xl gap-5 px-4 py-8 sm:px-6">
        <section className="relative overflow-hidden rounded-panel bg-[linear-gradient(115deg,#111318_0%,#23191e_54%,#bb171e_100%)] p-6 text-white shadow-[0_22px_55px_rgba(17,19,24,.13)] sm:p-8">
          <div className="pointer-events-none absolute inset-y-0 right-0 hidden w-1/2 border-l border-white/10 bg-[linear-gradient(90deg,rgba(255,255,255,.12)_1px,transparent_1px),linear-gradient(0deg,rgba(255,255,255,.08)_1px,transparent_1px)] bg-[length:42px_42px] md:block" />
          <div className="relative z-10">
            <div className="text-xs font-black uppercase text-vault-gold">
              Scorekeeper Claim
            </div>
            <h1 className="mt-3 text-4xl font-black uppercase leading-none sm:text-5xl">
              GameDay Table Access
            </h1>
            <p className="mt-4 max-w-2xl text-slate-300">
              Claim limited scorekeeper access for this game only. This does not grant coach,
              roster, parent, or admin permissions.
            </p>
          </div>
        </section>

        <article className="rounded-panel border border-slate-200 bg-white p-5 shadow-sm">
          {data.gameId ? (
            <div>
              <div className="text-xs font-black uppercase text-slate-500">Game</div>
              <h2 className="mt-2 text-2xl font-black">
                {data.teamName} vs. {data.opponent}
              </h2>
              <div className="mt-3 grid gap-2 text-sm font-bold text-slate-600 sm:grid-cols-2">
                <Signal label="Tipoff" value={formatDateTime(data.startsAt)} />
                <Signal label="Link expires" value={formatDateTime(data.expiresAt)} />
              </div>
            </div>
          ) : null}

          {data.available ? (
            <form action={claimScorekeeperAccess} className="mt-5">
              <input name="token" type="hidden" value={data.token} />
              <button
                className="min-h-11 rounded-md bg-vault-red px-5 text-sm font-black text-white transition hover:bg-[#a70f15]"
                type="submit"
              >
                Claim Scorekeeper Access
              </button>
            </form>
          ) : (
            <div className="mt-5 rounded-md border border-red-100 bg-red-50 p-4">
              <div className="text-sm font-black text-vault-red">
                {data.unavailableReason ?? "This scorekeeper link is not available."}
              </div>
              {data.scorekeeperName ? (
                <p className="mt-2 text-sm font-bold text-slate-600">
                  Claimed by {data.scorekeeperName}.
                </p>
              ) : null}
            </div>
          )}
        </article>
      </section>
    </main>
  );
}

function Signal({ label, value }: { label: string; value: string }) {
  return (
    <div className="flex items-center justify-between gap-4 border-b border-slate-100 pb-2 last:border-0 last:pb-0">
      <span className="font-bold text-slate-500">{label}</span>
      <span className="text-right font-black">{value}</span>
    </div>
  );
}

function formatDateTime(value: string | null) {
  if (!value) {
    return "Unavailable";
  }

  return new Intl.DateTimeFormat("en-US", {
    month: "short",
    day: "numeric",
    hour: "numeric",
    minute: "2-digit",
    timeZone: APP_TIME_ZONE
  }).format(new Date(value));
}
