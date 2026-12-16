#!/usr/bin/env node
// One-time (per Stripe mode) product/price bootstrap for league onboarding.
// Prints the env lines to add to .env. Safe to re-run: finds existing
// products by name before creating anything.
//
//   npm run stripe:bootstrap            # uses STRIPE_SECRET_KEY from .env
//
// Pricing model: $100 one-time setup + $300/year per full 100-player block
// (partial blocks free, one-block minimum) — checkout sets the quantity.

import Stripe from "stripe";

const SETUP_PRODUCT = "AthleteVault League Setup";
const BLOCK_PRODUCT = "AthleteVault Annual — 100 Player Block";
const SETUP_AMOUNT_CENTS = 10000;
const BLOCK_AMOUNT_CENTS = 30000; // $300/yr per full block of 100 players ($3/player)

const secretKey = process.env.STRIPE_SECRET_KEY;
if (!secretKey) {
  console.error("STRIPE_SECRET_KEY is not set (run with node --env-file=.env).");
  process.exit(1);
}
const stripe = new Stripe(secretKey);

async function ensureProductWithPrice(name, amountCents) {
  const search = await stripe.products.search({ query: `name:"${name}" AND active:"true"` });
  let product = search.data[0];
  if (!product) {
    product = await stripe.products.create({ name });
    console.error(`created product: ${name} (${product.id})`);
  } else {
    console.error(`found product:   ${name} (${product.id})`);
  }

  const prices = await stripe.prices.list({ product: product.id, active: true, limit: 10 });
  let price = prices.data.find(
    (p) => p.unit_amount === amountCents && p.currency === "usd" && !p.recurring
  );
  if (!price) {
    price = await stripe.prices.create({
      product: product.id,
      unit_amount: amountCents,
      currency: "usd"
    });
    console.error(`created price:   $${(amountCents / 100).toFixed(2)} (${price.id})`);
  } else {
    console.error(`found price:     $${(amountCents / 100).toFixed(2)} (${price.id})`);
  }
  return price.id;
}

const mode = secretKey.startsWith("sk_live") ? "LIVE" : "test";
console.error(`Bootstrapping Stripe products in ${mode} mode...\n`);

const setupPriceId = await ensureProductWithPrice(SETUP_PRODUCT, SETUP_AMOUNT_CENTS);
const blockPriceId = await ensureProductWithPrice(BLOCK_PRODUCT, BLOCK_AMOUNT_CENTS);

console.error("\nAdd these to .env:\n");
console.log(`STRIPE_PRICE_SETUP=${setupPriceId}`);
console.log(`STRIPE_PRICE_BLOCK=${blockPriceId}`);
