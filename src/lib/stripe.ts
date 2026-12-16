import Stripe from "stripe";

// Server-side Stripe access. Checkout is disabled (pages explain why) until
// the secret key and both price ids are configured — see scripts/stripe-bootstrap.mjs.

let cachedClient: Stripe | null = null;

export function getStripe(): Stripe {
  const secretKey = process.env.STRIPE_SECRET_KEY;
  if (!secretKey) {
    throw new Error("STRIPE_SECRET_KEY is not configured.");
  }
  if (!cachedClient) {
    cachedClient = new Stripe(secretKey, { timeout: 15000 });
  }
  return cachedClient;
}

export function getBillingPrices() {
  return {
    setupPriceId: process.env.STRIPE_PRICE_SETUP ?? "",
    blockPriceId: process.env.STRIPE_PRICE_BLOCK ?? ""
  };
}

export function isBillingEnabled(): boolean {
  const { setupPriceId, blockPriceId } = getBillingPrices();
  return Boolean(process.env.STRIPE_SECRET_KEY && setupPriceId && blockPriceId);
}

// $300/year per full 100-player block; partial blocks ride free, minimum one.
export const PLAYERS_PER_BLOCK = 100;

export function blocksForPlayerCount(playerCount: number): number {
  return Math.max(1, Math.floor(playerCount / PLAYERS_PER_BLOCK));
}

export function getStripeWebhookSecret(): string {
  return process.env.STRIPE_WEBHOOK_SECRET ?? "";
}
