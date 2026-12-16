import type Stripe from "stripe";
import {
  getOrderByCheckoutSessionId,
  markOrderPaidFromSession,
  settlePaidOrder
} from "@/lib/billing";
import { query } from "@/lib/db";
import { getStripe, getStripeWebhookSecret } from "@/lib/stripe";

export const dynamic = "force-dynamic";

export async function POST(request: Request) {
  const webhookSecret = getStripeWebhookSecret();
  if (!webhookSecret || !process.env.STRIPE_SECRET_KEY) {
    return Response.json({ error: "webhook_not_configured" }, { status: 503 });
  }

  const signature = request.headers.get("stripe-signature");
  if (!signature) {
    return Response.json({ error: "missing_signature" }, { status: 400 });
  }

  const rawBody = await request.text();
  let event: Stripe.Event;
  try {
    event = await getStripe().webhooks.constructEventAsync(rawBody, signature, webhookSecret);
  } catch {
    return Response.json({ error: "invalid_signature" }, { status: 400 });
  }

  // Stripe retries until it sees a 2xx. The primary-key insert makes replays
  // of successfully processed events no-ops, while retries of failed ones
  // fall through and get another processing attempt.
  const inserted = await query(
    `
    insert into stripe_events (id, type, payload)
    values ($1, $2, $3)
    on conflict (id) do nothing
    `,
    [event.id, event.type, JSON.stringify(event)]
  );
  if ((inserted.rowCount ?? 0) === 0) {
    const prior = await query<{ succeeded: boolean }>(
      `
      select (processed_at is not null and processing_error is null) as succeeded
      from stripe_events
      where id = $1
      `,
      [event.id]
    );
    if (prior.rows[0]?.succeeded) {
      return Response.json({ received: true, duplicate: true });
    }
  }

  let processingError: string | null = null;
  try {
    switch (event.type) {
      case "checkout.session.completed":
      case "checkout.session.async_payment_succeeded": {
        await markOrderPaidFromSession(event.data.object);
        // Settle regardless of who won the paid flip; it no-ops once done.
        // new_league orders provision a shell; renewal/add_blocks apply
        // entitlement (docs/entitlement_capacity_plan.md §6).
        const order = await getOrderByCheckoutSessionId(event.data.object.id);
        if (order && order.status === "paid") {
          await settlePaidOrder(order.id);
        }
        break;
      }
      case "checkout.session.expired": {
        await query(
          `
          update billing_orders
          set status = 'canceled'
          where stripe_checkout_session_id = $1
            and status = 'pending'
          `,
          [event.data.object.id]
        );
        break;
      }
      default:
        break;
    }
  } catch (error) {
    processingError = error instanceof Error ? error.message : "unknown_error";
  }

  await query(
    "update stripe_events set processed_at = now(), processing_error = $2 where id = $1",
    [event.id, processingError]
  );

  if (processingError) {
    // Non-2xx so Stripe retries; the event row keeps the failure for triage.
    return Response.json({ error: "processing_failed" }, { status: 500 });
  }
  return Response.json({ received: true });
}
