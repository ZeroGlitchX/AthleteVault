"use server";

import { redirect } from "next/navigation";
import { getCurrentUser } from "@/lib/current-user";
import { userCanManageLeague } from "@/lib/dashboard";
import { getLeagueEntitlement } from "@/lib/entitlement";
import { query } from "@/lib/db";
import { isDemoUserId } from "@/lib/demo-league";
import { getAppBaseUrl } from "@/lib/email";
import {
  blocksForPlayerCount,
  getBillingPrices,
  getStripe,
  isBillingEnabled
} from "@/lib/stripe";

export type StartLeagueCheckoutState = {
  status: "idle" | "error";
  message: string;
};

export async function startLeagueCheckout(
  _prev: StartLeagueCheckoutState,
  formData: FormData
): Promise<StartLeagueCheckoutState> {
  const currentUser = await getCurrentUser("spectator");
  const leagueName = String(formData.get("leagueName") ?? "").trim();
  const playerCount = Number.parseInt(String(formData.get("playerCount") ?? ""), 10);

  if (leagueName.length < 3 || leagueName.length > 80) {
    return {
      status: "error",
      message: "Please enter a league name between 3 and 80 characters."
    };
  }
  if (!Number.isFinite(playerCount) || playerCount < 1 || playerCount > 10000) {
    return {
      status: "error",
      message: "Please estimate how many players your league expects (1–10,000)."
    };
  }
  if (!isBillingEnabled()) {
    return {
      status: "error",
      message: "Checkout is not available right now. Please try again later."
    };
  }
  if (isDemoUserId(currentUser.id)) {
    return {
      status: "error",
      message: "Demo accounts can't start a real league. Sign up with your own account first."
    };
  }

  const blockQuantity = blocksForPlayerCount(playerCount);
  const { setupPriceId, blockPriceId } = getBillingPrices();
  const orderResult = await query<{ id: string }>(
    `
    insert into billing_orders (purchaser_user_id, league_name, setup_price_id, block_price_id, block_quantity)
    values ($1, $2, $3, $4, $5)
    returning id
    `,
    [currentUser.id, leagueName, setupPriceId, blockPriceId, blockQuantity]
  );
  const orderId = orderResult.rows[0].id;

  let checkoutUrl = "";
  try {
    const session = await getStripe().checkout.sessions.create({
      mode: "payment",
      line_items: [
        { price: setupPriceId, quantity: 1 },
        { price: blockPriceId, quantity: blockQuantity }
      ],
      customer_email: currentUser.email,
      client_reference_id: orderId,
      metadata: {
        order_id: orderId,
        league_name: leagueName,
        purchaser_user_id: currentUser.id
      },
      success_url: `${getAppBaseUrl()}/start-league/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${getAppBaseUrl()}/start-league?canceled=1`
    });

    await query(
      "update billing_orders set stripe_checkout_session_id = $2 where id = $1",
      [orderId, session.id]
    );
    checkoutUrl = session.url ?? "";
  } catch (error) {
    console.error("stripe checkout session failed", error);
    await query("update billing_orders set status = 'canceled' where id = $1", [orderId]);
    return {
      status: "error",
      message: "We couldn't start checkout. Please try again in a moment."
    };
  }

  if (!checkoutUrl) {
    return {
      status: "error",
      message: "We couldn't start checkout. Please try again in a moment."
    };
  }
  redirect(checkoutUrl);
}

export type EntitlementCheckoutState = {
  status: "idle" | "error";
  message: string;
};

// Renewal / add-blocks checkout for an existing league (entitlement plan §6).
// Block price only — no setup fee. Renewals reprice to the current roster;
// add-blocks buy the requested quantity at full price (no pro-rating, v1).
export async function startEntitlementCheckout(
  _prev: EntitlementCheckoutState,
  formData: FormData
): Promise<EntitlementCheckoutState> {
  const currentUser = await getCurrentUser("admin");
  const leagueId = String(formData.get("leagueId") ?? "").trim();
  const kind = String(formData.get("kind") ?? "").trim();
  const requestedBlocks = Number.parseInt(String(formData.get("blocks") ?? "1"), 10);

  if (!leagueId || (kind !== "renewal" && kind !== "add_blocks")) {
    return { status: "error", message: "Choose a renewal or add-block purchase." };
  }
  if (!Number.isFinite(requestedBlocks) || requestedBlocks < 1 || requestedBlocks > 100) {
    return { status: "error", message: "Blocks must be between 1 and 100." };
  }
  if (!isBillingEnabled()) {
    return { status: "error", message: "Checkout is not available right now." };
  }
  if (isDemoUserId(currentUser.id)) {
    return { status: "error", message: "Demo accounts can't make purchases." };
  }
  if (!(await userCanManageLeague(currentUser.id, leagueId))) {
    return { status: "error", message: "You do not have permission to manage this league's billing." };
  }

  const entitlement = await getLeagueEntitlement(leagueId);
  if (!entitlement) {
    return { status: "error", message: "That league could not be found." };
  }
  if (entitlement.state === "exempt") {
    return { status: "error", message: "This league is comped — there is nothing to pay." };
  }

  const blockQuantity =
    kind === "renewal"
      ? Math.max(1, blocksForPlayerCount(entitlement.activePlayers))
      : requestedBlocks;

  const { blockPriceId, setupPriceId } = getBillingPrices();
  const orderResult = await query<{ id: string }>(
    `
    insert into billing_orders (
      purchaser_user_id, league_name, setup_price_id, block_price_id,
      block_quantity, order_type, provisioned_league_id
    )
    values ($1, $2, $3, $4, $5, $6, $7)
    returning id
    `,
    [
      currentUser.id,
      entitlement.leagueName,
      setupPriceId,
      blockPriceId,
      blockQuantity,
      kind,
      leagueId
    ]
  );
  const orderId = orderResult.rows[0].id;

  let checkoutUrl = "";
  try {
    const session = await getStripe().checkout.sessions.create({
      mode: "payment",
      line_items: [{ price: blockPriceId, quantity: blockQuantity }],
      customer_email: currentUser.email,
      client_reference_id: orderId,
      metadata: {
        order_id: orderId,
        order_type: kind,
        league_id: leagueId,
        purchaser_user_id: currentUser.id
      },
      success_url: `${getAppBaseUrl()}/start-league/success?session_id={CHECKOUT_SESSION_ID}`,
      cancel_url: `${getAppBaseUrl()}/leagues/${leagueId}/admin?billing=canceled`
    });
    await query(
      "update billing_orders set stripe_checkout_session_id = $2 where id = $1",
      [orderId, session.id]
    );
    checkoutUrl = session.url ?? "";
  } catch (error) {
    console.error("entitlement checkout session failed", error);
    await query("update billing_orders set status = 'canceled' where id = $1", [orderId]);
    return { status: "error", message: "We couldn't start checkout. Please try again in a moment." };
  }

  if (!checkoutUrl) {
    return { status: "error", message: "We couldn't start checkout. Please try again in a moment." };
  }
  redirect(checkoutUrl);
}
