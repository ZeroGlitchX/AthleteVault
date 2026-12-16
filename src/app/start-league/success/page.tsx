import type { Metadata } from "next";
import Link from "next/link";
import {
  getOrderByCheckoutSessionId,
  markOrderPaidFromSession,
  settlePaidOrder
} from "@/lib/billing";
import { getStripe } from "@/lib/stripe";

export const metadata: Metadata = {
  title: "Payment Received — AthleteVault"
};

export const dynamic = "force-dynamic";

export default async function StartLeagueSuccessPage({
  searchParams
}: {
  searchParams: Promise<{ session_id?: string }>;
}) {
  const { session_id: sessionId } = await searchParams;

  let order = null;
  let paid = false;
  if (sessionId && /^cs_[a-zA-Z0-9_]+$/.test(sessionId)) {
    try {
      // Fallback for the window before the webhook lands: verify with Stripe
      // directly and settle the order. markOrderPaidFromSession is idempotent.
      const session = await getStripe().checkout.sessions.retrieve(sessionId);
      await markOrderPaidFromSession(session);
      order = await getOrderByCheckoutSessionId(sessionId);
      if (order?.status === "paid") {
        await settlePaidOrder(order.id);
        order = await getOrderByCheckoutSessionId(sessionId);
      }
      paid = order?.status === "paid" || order?.status === "provisioned";
    } catch (error) {
      console.error("checkout session lookup failed", error);
    }
  }

  return (
    <main className="min-h-screen bg-vault-field text-vault-ink">
      <header className="border-b border-white/10 bg-vault-ink px-5 py-3 text-white sm:px-8">
        <div className="mx-auto flex max-w-3xl items-center gap-3">
          <div className="grid h-10 w-10 shrink-0 place-items-center rounded-md bg-vault-red text-sm font-black">
            AV
          </div>
          <div className="text-lg font-black leading-none">AthleteVault</div>
        </div>
      </header>

      <section className="mx-auto max-w-3xl px-5 py-10 sm:px-8">
        {paid && order ? (
          <div className="rounded-panel border border-emerald-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="text-xs font-black uppercase tracking-wide text-emerald-700">
              Payment received
            </div>
            <h1 className="mt-2 text-3xl font-black uppercase leading-none">
              {order.order_type === "renewal"
                ? `${order.league_name} is renewed`
                : order.order_type === "add_blocks"
                  ? "Your roster capacity just grew"
                  : `${order.league_name} is on the way`}
            </h1>
            <p className="mt-4 text-sm font-bold leading-6 text-slate-600">
              {order.order_type === "renewal"
                ? "Thanks — your league is covered for another year, repriced to your current roster. A receipt is headed to your email."
                : order.order_type === "add_blocks"
                  ? "Thanks — the new block is active immediately, so you can keep rostering players. A receipt is headed to your email."
                  : "Thanks — your setup fee and first year are covered, and a receipt is headed to your email. Your league workspace is live and you're its administrator. We'll reach out within one business day to schedule your white-glove onboarding: seasons, divisions, teams, and your public league site, built with you."}
            </p>
            <div className="mt-6 flex flex-wrap gap-3">
              {order.provisioned_league_id ? (
                <Link
                  className="inline-flex min-h-11 items-center justify-center rounded-md bg-vault-red px-6 text-sm font-black uppercase tracking-wide text-white shadow-[0_14px_30px_rgba(187,23,30,.28)] transition hover:bg-red-700"
                  href={`/leagues/${order.provisioned_league_id}/admin`}
                >
                  {order.order_type === "new_league" ? "Enter Your League" : "Back to League Ops"}
                </Link>
              ) : (
                <Link
                  className="inline-flex min-h-11 items-center justify-center rounded-md bg-vault-red px-6 text-sm font-black uppercase tracking-wide text-white shadow-[0_14px_30px_rgba(187,23,30,.28)] transition hover:bg-red-700"
                  href="/login"
                >
                  Go to League Login
                </Link>
              )}
            </div>
          </div>
        ) : (
          <div className="rounded-panel border border-slate-200 bg-white p-6 shadow-sm sm:p-8">
            <div className="text-xs font-black uppercase tracking-wide text-slate-500">
              Checkout status
            </div>
            <h1 className="mt-2 text-3xl font-black uppercase leading-none">
              We couldn&rsquo;t confirm this payment yet
            </h1>
            <p className="mt-4 text-sm font-bold leading-6 text-slate-600">
              If you just paid, give it a moment and refresh — confirmation can
              take a few seconds. If this keeps happening, email{" "}
              <a className="text-vault-red underline" href="mailto:hello@athletevault.net">
                hello@athletevault.net
              </a>{" "}
              and we&rsquo;ll sort it out. You won&rsquo;t be charged twice.
            </p>
            <div className="mt-6">
              <Link
                className="inline-flex min-h-11 items-center justify-center rounded-md border border-slate-200 bg-white px-6 text-sm font-black text-slate-700 shadow-[0_6px_16px_rgba(17,19,24,.10)] transition hover:bg-slate-50"
                href="/start-league"
              >
                Back to Start Your League
              </Link>
            </div>
          </div>
        )}
      </section>
    </main>
  );
}
