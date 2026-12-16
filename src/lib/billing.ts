import "server-only";
import { randomUUID } from "node:crypto";
import type Stripe from "stripe";
import { getPool, query } from "@/lib/db";
import { pickFreeLeagueSlug } from "@/lib/public-league";
import {
  buildLeagueProvisionedEmail,
  buildLeaguePurchaseNoticeEmail,
  getAppBaseUrl,
  sendEmail
} from "@/lib/email";

// Deliberately NOT a server action: callers must hold a Stripe-verified
// session (webhook signature or a sessions.retrieve by id) before marking
// an order paid.

// Paid self-serve leagues land on the club plan with an active subscription.
const PAID_PLAN_ID = "club";

export type BillingOrder = {
  id: string;
  league_name: string;
  status: "pending" | "paid" | "provisioned" | "canceled";
  order_type: "new_league" | "renewal" | "add_blocks";
  amount_total: number | null;
  currency: string | null;
  provisioned_league_id: string | null;
};

// Idempotent: flips a pending order to paid exactly once, from either the
// webhook or the success-page fallback — whichever sees the session first.
export async function markOrderPaidFromSession(
  session: Stripe.Checkout.Session
): Promise<boolean> {
  if (session.payment_status !== "paid") {
    return false;
  }
  const result = await query(
    `
    update billing_orders
    set status = 'paid',
        paid_at = now(),
        stripe_payment_intent_id = $2,
        stripe_customer_id = $3,
        amount_total = $4,
        currency = $5
    where stripe_checkout_session_id = $1
      and status = 'pending'
    `,
    [
      session.id,
      typeof session.payment_intent === "string"
        ? session.payment_intent
        : session.payment_intent?.id ?? null,
      typeof session.customer === "string" ? session.customer : session.customer?.id ?? null,
      session.amount_total,
      session.currency
    ]
  );
  return (result.rowCount ?? 0) > 0;
}

export async function getOrderByCheckoutSessionId(
  sessionId: string
): Promise<BillingOrder | null> {
  const result = await query<BillingOrder>(
    `
    select id::text, league_name, status, order_type, amount_total, currency, provisioned_league_id
    from billing_orders
    where stripe_checkout_session_id = $1
    `,
    [sessionId]
  );
  return result.rows[0] ?? null;
}

// Creates the league shell for a paid order: operator organization, league,
// active club subscription, and a league_admin membership for the purchaser.
// Row-locked and keyed on the paid -> provisioned transition, so the webhook
// and the success page can both call it; one provisions, the other no-ops.
export async function provisionPaidOrder(orderId: string): Promise<string | null> {
  const client = await getPool().connect();
  let leagueId = "";
  let purchaser: { id: string; name: string; email: string } | null = null;
  let leagueName = "";
  let amountLabel = "";

  try {
    await client.query("begin");
    const orderResult = await client.query<{
      purchaser_user_id: string;
      league_name: string;
      status: string;
      provisioned_league_id: string | null;
      amount_total: number | null;
      currency: string | null;
      block_quantity: number;
    }>(
      "select purchaser_user_id, league_name, status, provisioned_league_id, amount_total, currency, block_quantity from billing_orders where id = $1 for update",
      [orderId]
    );
    const order = orderResult.rows[0];
    if (!order || order.status !== "paid") {
      await client.query("rollback");
      return order?.provisioned_league_id ?? null;
    }

    const purchaserResult = await client.query<{ id: string; name: string; email: string }>(
      "select id, name, email from users where id = $1 and not is_minor",
      [order.purchaser_user_id]
    );
    purchaser = purchaserResult.rows[0] ?? null;
    if (!purchaser) {
      throw new Error("Purchaser account is unavailable for league provisioning.");
    }
    const blockQuantity = Math.max(1, order.block_quantity);

    // Unlike the manual platform-admin flow, a name collision must not strand
    // a paid order — suffix until free.
    leagueName = order.league_name;
    for (let attempt = 2; attempt < 50; attempt += 1) {
      const duplicate = await client.query(
        "select 1 from leagues where lower(name) = lower($1) limit 1",
        [leagueName]
      );
      if (!duplicate.rows[0]) {
        break;
      }
      leagueName = `${order.league_name} ${attempt}`;
    }
    const slug = await pickFreeLeagueSlug(client, leagueName);

    const organizationId = `org_${randomUUID()}`;
    leagueId = `l_${randomUUID().replace(/-/g, "_")}`;
    await client.query(
      "insert into organizations (id, name, type) values ($1, $2, 'league_operator')",
      [organizationId, `${leagueName} Operator`]
    );
    await client.query(
      "insert into leagues (id, organization_id, name, slug, rules) values ($1, $2, $3, $4, '{}'::jsonb)",
      [leagueId, organizationId, leagueName, slug]
    );
    await client.query(
      `
      insert into account_subscriptions (
        organization_id, plan_id, subscription_status, paid_through, purchased_blocks, updated_at
      )
      values ($1, $2, 'active', now() + interval '1 year', $3, now())
      `,
      [organizationId, PAID_PLAN_ID, blockQuantity]
    );
    await client.query(
      "insert into memberships (user_id, scope_type, scope_id, role) values ($1, 'league', $2, 'league_admin')",
      [purchaser.id, leagueId]
    );
    await client.query(
      `
      insert into platform_admin_audit_events (
        changed_by_user_id, target_user_id, action_type, scope_type, scope_id, role
      )
      values ($1, $1, 'league_created', 'league', $2, 'league_admin')
      `,
      [purchaser.id, leagueId]
    );
    await client.query(
      "update billing_orders set status = 'provisioned', provisioned_league_id = $2 where id = $1",
      [orderId, leagueId]
    );
    await client.query("commit");
    amountLabel = order.amount_total
      ? ((order.amount_total ?? 0) / 100).toLocaleString("en-US", {
          style: "currency",
          currency: (order.currency ?? "usd").toUpperCase()
        })
      : "—";
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }

  await sendProvisioningEmailsBestEffort({
    leagueId,
    leagueName,
    purchaser,
    amountLabel
  });
  return leagueId;
}

async function sendProvisioningEmailsBestEffort(opts: {
  leagueId: string;
  leagueName: string;
  purchaser: { id: string; name: string; email: string };
  amountLabel: string;
}) {
  try {
    const ready = buildLeagueProvisionedEmail({
      leagueName: opts.leagueName,
      adminUrl: `${getAppBaseUrl()}/leagues/${opts.leagueId}/admin`
    });
    await sendEmail({
      to: opts.purchaser.email,
      subject: ready.subject,
      html: ready.html,
      text: ready.text
    });

    const adminsResult = await query<{ email: string }>(
      `
      select distinct u.email
      from platform_roles pr
      join users u on u.id = pr.user_id
      where pr.role = 'platform_super_admin'
        and u.id <> $1
      `,
      [opts.purchaser.id]
    );
    const notice = buildLeaguePurchaseNoticeEmail({
      leagueName: opts.leagueName,
      purchaserName: opts.purchaser.name,
      purchaserEmail: opts.purchaser.email,
      amountLabel: opts.amountLabel
    });
    for (const admin of adminsResult.rows) {
      await sendEmail({
        to: admin.email,
        subject: notice.subject,
        html: notice.html,
        text: notice.text
      });
    }
  } catch (error) {
    console.error("provisioning emails failed", error);
  }
}

// Applies a paid renewal / add-blocks order to the league's subscription.
// Row-locked on the paid -> provisioned transition (same ladder as
// provisioning) so the webhook and success page can both call it safely.
export async function applyEntitlementOrder(orderId: string): Promise<boolean> {
  const client = await getPool().connect();
  try {
    await client.query("begin");
    const orderResult = await client.query<{
      status: string;
      order_type: "new_league" | "renewal" | "add_blocks";
      provisioned_league_id: string | null;
      block_quantity: number;
    }>(
      "select status, order_type, provisioned_league_id, block_quantity from billing_orders where id = $1 for update",
      [orderId]
    );
    const order = orderResult.rows[0];
    if (!order || order.status !== "paid" || order.order_type === "new_league") {
      await client.query("rollback");
      return false;
    }
    if (!order.provisioned_league_id) {
      throw new Error("Entitlement order is missing its league.");
    }
    const orgResult = await client.query<{ organization_id: string }>(
      "select organization_id from leagues where id = $1",
      [order.provisioned_league_id]
    );
    const organizationId = orgResult.rows[0]?.organization_id;
    if (!organizationId) {
      throw new Error("Entitlement order league has no organization.");
    }
    const blocks = Math.max(1, order.block_quantity);

    if (order.order_type === "renewal") {
      await client.query(
        `
        update account_subscriptions
        set paid_through = greatest(coalesce(paid_through, now()), now()) + interval '1 year',
            purchased_blocks = $2,
            subscription_status = 'active',
            updated_at = now()
        where organization_id = $1
        `,
        [organizationId, blocks]
      );
    } else {
      await client.query(
        `
        update account_subscriptions
        set purchased_blocks = purchased_blocks + $2,
            updated_at = now()
        where organization_id = $1
        `,
        [organizationId, blocks]
      );
    }
    await client.query(
      `
      insert into commercial_audit_events (
        organization_id, changed_by_user_id, action_type, new_values
      )
      values ($1, null, 'subscription_activated', $2::jsonb)
      `,
      [
        organizationId,
        JSON.stringify({ order_id: orderId, order_type: order.order_type, blocks })
      ]
    );
    await client.query(
      "update billing_orders set status = 'provisioned' where id = $1",
      [orderId]
    );
    await client.query("commit");
    return true;
  } catch (error) {
    await client.query("rollback");
    throw error;
  } finally {
    client.release();
  }
}

// Dispatch for a paid order: new leagues provision, entitlement orders apply.
export async function settlePaidOrder(orderId: string): Promise<void> {
  const typeResult = await query<{ order_type: string }>(
    "select order_type from billing_orders where id = $1",
    [orderId]
  );
  if (typeResult.rows[0]?.order_type === "new_league") {
    await provisionPaidOrder(orderId);
  } else {
    await applyEntitlementOrder(orderId);
  }
}
