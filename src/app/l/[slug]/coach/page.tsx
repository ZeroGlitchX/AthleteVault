import Link from "next/link";
import { notFound } from "next/navigation";
import { CoachApplicationForm } from "@/components/coach-application-form";
import { getPublicLeagueSite } from "@/lib/public-league";

export const dynamic = "force-dynamic";

export default async function CoachApplyPage({
  params
}: {
  params: Promise<{ slug: string }>;
}) {
  const { slug } = await params;
  const site = await getPublicLeagueSite(slug);

  if (!site) {
    notFound();
  }

  return (
    <main className="min-h-screen bg-[#eef2f7] text-vault-ink">
      <header className="border-b border-white/10 bg-vault-night px-5 py-3 text-white sm:px-8">
        <div className="mx-auto flex max-w-4xl items-center justify-between gap-4">
          <Link className="text-sm font-black hover:text-vault-gold" href={`/l/${site.slug}`}>
            ← {site.name}
          </Link>
          <Link className="text-xs font-black text-slate-300 hover:text-white" href="/login">
            Log In
          </Link>
        </div>
      </header>

      <section className="mx-auto max-w-4xl px-5 py-10 sm:px-8">
        <div className="text-xs font-black uppercase tracking-wide text-vault-red">
          Coach application
        </div>
        <h1 className="mt-2 text-3xl font-black uppercase leading-none sm:text-4xl">
          Coach with {site.name}
        </h1>
        <p className="mt-4 max-w-2xl text-sm font-bold leading-7 text-slate-600">
          Tell us about yourself. After you apply, we&rsquo;ll start your background check —
          every coach is screened before being placed with a team. A league administrator
          reviews each application.
        </p>

        <div className="mt-8">
          <CoachApplicationForm leagueName={site.name} slug={site.slug} />
        </div>
      </section>
    </main>
  );
}
