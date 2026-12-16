import Link from "next/link";
import { PublicSiteHeader } from "@/components/public-site-header";

// Shared shell for the public legal documents (/privacy, /terms).

export function LegalPage({
  title,
  lastUpdated,
  children
}: {
  title: string;
  lastUpdated: string;
  children: React.ReactNode;
}) {
  return (
    <main className="min-h-screen bg-vault-field text-vault-ink">
      <PublicSiteHeader subtitle={title} />

      <article className="mx-auto max-w-3xl px-5 py-10 sm:px-8">
        <h1 className="text-4xl font-black uppercase leading-none">{title}</h1>
        <p className="mt-2 text-xs font-bold uppercase tracking-wide text-slate-500">
          Last updated: {lastUpdated}
        </p>
        <div className="mt-8 grid gap-8">{children}</div>
      </article>

      <footer className="px-5 pb-10 sm:px-8">
        <div className="mx-auto max-w-3xl border-t border-slate-200 pt-6 text-xs font-bold text-slate-500">
          &copy; 2026 AthleteVault. All rights reserved. ·{" "}
          <Link className="hover:text-vault-red" href="/privacy">
            Privacy Policy
          </Link>{" "}
          ·{" "}
          <Link className="hover:text-vault-red" href="/terms">
            Terms of Service
          </Link>
        </div>
      </footer>
    </main>
  );
}

export function LegalSection({
  heading,
  children
}: {
  heading: string;
  children: React.ReactNode;
}) {
  return (
    <section>
      <h2 className="text-xl font-black uppercase leading-tight">{heading}</h2>
      <div className="mt-3 grid gap-3 text-[15px] font-medium leading-7 text-slate-700">
        {children}
      </div>
    </section>
  );
}

export function LegalList({ items }: { items: React.ReactNode[] }) {
  return (
    <ul className="grid gap-2">
      {items.map((item, index) => (
        <li className="flex items-start gap-2.5" key={index}>
          <span className="mt-[11px] h-1.5 w-1.5 shrink-0 rounded-full bg-vault-red" />
          <span>{item}</span>
        </li>
      ))}
    </ul>
  );
}
