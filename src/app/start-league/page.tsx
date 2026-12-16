import type { Metadata } from "next";
import Link from "next/link";
import { redirect } from "next/navigation";
import { StartLeagueCheckoutForm } from "@/components/start-league-checkout-form";
import { getOptionalCurrentUser } from "@/lib/current-user";
import { getBillingPrices, getStripe, isBillingEnabled } from "@/lib/stripe";

export const metadata: Metadata = {
  title: "Start Your League — AthleteVault"
};

export const dynamic = "force-dynamic";

type BillingAmounts = { setupCents: number; blockCents: number };

async function loadBillingAmounts(): Promise<BillingAmounts | null> {
  const { setupPriceId, blockPriceId } = getBillingPrices();
  try {
    const stripe = getStripe();
    const [setup, block] = await Promise.all([
      stripe.prices.retrieve(setupPriceId),
      stripe.prices.retrieve(blockPriceId)
    ]);
    return {
      setupCents: setup.unit_amount ?? 0,
      blockCents: block.unit_amount ?? 0
    };
  } catch (error) {
    console.error("stripe price lookup failed", error);
    return null;
  }
}

export default async function StartLeaguePage({
  searchParams
}: {
  searchParams: Promise<{ canceled?: string }>;
}) {
  const currentUser = await getOptionalCurrentUser("spectator");
  if (!currentUser) {
    redirect("/sign-up?redirect_url=/start-league");
  }

  const billingEnabled = isBillingEnabled();
  const amounts = billingEnabled ? await loadBillingAmounts() : null;
  const { canceled } = await searchParams;

  return (
    <main className="min-h-screen bg-vault-field text-vault-ink">
      <header className="border-b border-white/10 bg-vault-ink px-5 py-3 text-white sm:px-8">
        <div className="mx-auto flex max-w-3xl items-center justify-between gap-4">
          <Link className="flex min-w-0 items-center gap-3" href="/">
            <div className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-vault-red text-sm font-black">
              AV
            </div>
            <div className="min-w-0">
              <div className="truncate text-lg font-black leading-none">AthleteVault</div>
              <div className="mt-1 text-[10px] font-bold uppercase tracking-wide text-slate-300">
                Start Your League
              </div>
            </div>
          </Link>
          <Link className="text-sm font-black text-slate-300 hover:text-white" href="/get-started">
            What&rsquo;s Included
          </Link>
        </div>
      </header>

      <section className="mx-auto max-w-3xl px-5 py-10 sm:px-8">
        <div className="rounded-panel border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
          <div className="text-xs font-black uppercase text-vault-red">
            Signed in as {currentUser.name}
          </div>
          <h1 className="mt-2 text-3xl font-black uppercase leading-none">
            Name your league
          </h1>
          <p className="mt-3 text-sm font-bold leading-6 text-slate-600">
            One payment covers your one-time setup fee and your first year —
            just $3 per player, billed in blocks of 100 (partial blocks are
            free). After checkout we schedule your white-glove onboarding and
            build the league with you. No auto-renewal, ever.
          </p>

          {canceled ? (
            <p className="mt-4 rounded-md border border-amber-200 bg-amber-50 p-3 text-sm font-bold text-amber-800" role="status">
              Checkout was canceled — no charge was made. Pick up where you left off whenever you&rsquo;re ready.
            </p>
          ) : null}

          {billingEnabled && amounts ? (
            <>
              <StartLeagueCheckoutForm
                blockCents={amounts.blockCents}
                setupCents={amounts.setupCents}
              />
              <p className="mt-4 text-xs font-bold leading-5 text-slate-400">
                Payments are processed securely by Stripe. You&rsquo;ll get a receipt
                by email, and next year is billed only if you renew — no
                auto-charges.
              </p>
            </>
          ) : (
            <p className="mt-6 rounded-md border border-slate-200 bg-slate-50 p-4 text-sm font-bold leading-6 text-slate-600">
              Online checkout isn&rsquo;t available right now. Email{" "}
              <a className="text-vault-red underline" href="mailto:hello@athletevault.net">
                hello@athletevault.net
              </a>{" "}
              and we&rsquo;ll get your league set up directly.
            </p>
          )}
        </div>
      </section>
    </main>
  );
}
