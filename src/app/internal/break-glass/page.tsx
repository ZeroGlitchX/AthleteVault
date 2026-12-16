import Link from "next/link";
import { redirect } from "next/navigation";
import { BreakGlassLoginForm } from "@/components/break-glass-login-form";
import {
  getBreakGlassConfiguration,
  getBreakGlassUser,
  isBreakGlassEnabled
} from "@/lib/break-glass";

export const dynamic = "force-dynamic";

export default async function BreakGlassPage() {
  if (!isBreakGlassEnabled()) {
    redirect("/login");
  }

  if (await getBreakGlassUser()) {
    redirect("/platform-admin");
  }

  return (
    <main className="min-h-screen bg-[#eef2f7] px-4 py-10 text-vault-ink">
      <section className="mx-auto max-w-md rounded-panel border border-red-200 bg-white p-6 shadow-[0_22px_55px_rgba(17,19,24,.13)]">
        <div className="text-xs font-black uppercase text-vault-red">
          Restricted emergency access
        </div>
        <h1 className="mt-2 text-3xl font-black uppercase">Break-Glass Login</h1>
        <p className="mt-3 text-sm font-bold leading-6 text-slate-600">
          Use only when the normal identity provider is unavailable. Every attempt and
          administrative change is recorded.
        </p>
        <BreakGlassLoginForm totpRequired={Boolean(getBreakGlassConfiguration()?.totpSecret)} />
        <Link
          className="mt-5 inline-flex text-sm font-black text-slate-500 hover:text-vault-red"
          href="/login"
        >
          Return to normal sign-in
        </Link>
      </section>
    </main>
  );
}
