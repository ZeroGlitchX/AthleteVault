import Link from "next/link";
import { RegistrationEmbedForm } from "@/components/registration-embed-form";
import { query } from "@/lib/db";

export const dynamic = "force-dynamic";

type SeasonRow = {
  season_id: string;
  season_name: string;
  season_status: string;
  registration_open: boolean;
  league_slug: string | null;
  league_name: string | null;
};

export default async function RegisterPage({
  params
}: {
  params: Promise<{ key: string }>;
}) {
  const { key } = await params;

  const result = await query<SeasonRow>(
    `
    select
      s.id as season_id,
      s.name as season_name,
      s.status as season_status,
      s.registration_open,
      l.slug as league_slug,
      l.name as league_name
    from seasons s
    left join leagues l on l.id = s.league_id
    where s.registration_embed_key = $1
    limit 1
    `,
    [key]
  );
  const row = result.rows[0];

  const valid = Boolean(row && row.league_name);
  const open =
    valid &&
    row!.registration_open &&
    row!.season_status !== "closed" &&
    row!.season_status !== "archived";

  const leagueName = row?.league_name ?? "this league";
  const leagueSiteHref = row?.league_slug ? `/l/${row.league_slug}` : null;

  return (
    <main className="min-h-screen bg-[#eef2f7] text-vault-ink">
      <header className="border-b border-white/10 bg-vault-night px-5 py-3 text-white sm:px-8">
        <div className="mx-auto flex max-w-2xl items-center justify-between gap-4">
          <Link
            className="text-sm font-black hover:text-vault-gold"
            href={leagueSiteHref ?? "/"}
          >
            ← {leagueSiteHref ? leagueName : "AthleteVault"}
          </Link>
          <Link className="text-xs font-black text-slate-300 hover:text-white" href="/login">
            Log In
          </Link>
        </div>
      </header>

      <div className="mx-auto max-w-2xl px-5 py-10 sm:px-8">
        <header className="mb-6">
          <div className="text-xs font-black uppercase tracking-wide text-vault-red">
            Player Registration
          </div>
          <h1 className="mt-1 text-3xl font-black leading-tight">
            {valid ? leagueName : "Registration"}
          </h1>
          {valid ? (
            <p className="mt-1 text-sm font-bold text-slate-500">{row!.season_name}</p>
          ) : null}
        </header>

        <section className="rounded-panel border border-slate-200 bg-white p-6 shadow-[0_12px_28px_rgba(17,19,24,.06)] sm:p-8">
          {!valid ? (
            <StatusNote
              title="This registration link isn’t valid"
              body="Double-check the link from your league. If registration has ended, the league may have closed it."
            />
          ) : !open ? (
            <StatusNote
              title="Registration is closed"
              body={`Registration for ${leagueName} — ${row!.season_name} isn’t open right now. Reach out to the league if you think this is a mistake.`}
            />
          ) : (
            <RegistrationEmbedForm embedKey={key} leagueName={leagueName} />
          )}
        </section>

        <p className="mt-6 text-center text-xs font-bold text-slate-400">
          Powered by AthleteVault ·{" "}
          <Link className="hover:text-vault-red" href="/privacy">
            Privacy Policy
          </Link>
        </p>
      </div>
    </main>
  );
}

function StatusNote({ title, body }: { title: string; body: string }) {
  return (
    <div className="text-center">
      <div className="text-lg font-black text-vault-ink">{title}</div>
      <p className="mt-2 text-sm font-bold leading-6 text-slate-500">{body}</p>
    </div>
  );
}
