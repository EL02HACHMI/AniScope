import "dotenv/config";
import Stripe from "stripe";

const key = process.env.STRIPE_SECRET_KEY || "";
const expectedCurrency = (process.env.STRIPE_CURRENCY || "eur").toLowerCase();

if (!key) {
  console.error("STRIPE_SECRET_KEY is not set. Add it to your environment.");
  process.exit(1);
}

const stripe = new Stripe(key, {
  apiVersion: "2026-09-30.endive",
  maxNetworkRetries: 2,
});

type Check = { label: string; envVar: string; id: string; mode: "payment" | "subscription" };

const checks: Check[] = [
  { label: "Premium subscription (monthly)", envVar: "STRIPE_PREMIUM_PRICE_ID", id: process.env.STRIPE_PREMIUM_PRICE_ID || "", mode: "subscription" },
  { label: "Donation €2", envVar: "STRIPE_DONATION_PRICE_2_ID", id: process.env.STRIPE_DONATION_PRICE_2_ID || "", mode: "payment" },
  { label: "Donation €5", envVar: "STRIPE_DONATION_PRICE_5_ID", id: process.env.STRIPE_DONATION_PRICE_5_ID || "", mode: "payment" },
  { label: "Donation €10", envVar: "STRIPE_DONATION_PRICE_10_ID", id: process.env.STRIPE_DONATION_PRICE_10_ID || "", mode: "payment" },
];

let failures = 0;

for (const check of checks) {
  if (!check.id) {
    console.warn(`⚠ ${check.label}: ${check.envVar} is empty — configure it in Render.`);
    failures++;
    continue;
  }
  try {
    const price = await stripe.prices.retrieve(check.id, { expand: ["product"] });
    const product = price.product as Stripe.Product;
    const amount = price.unit_amount ?? 0;
    const currency = (price.currency || "").toLowerCase();
    const ok =
      price.active &&
      currency === expectedCurrency &&
      (check.mode === "subscription" ? Boolean(price.recurring) : !price.recurring);
    console.log(
      `${ok ? "✓" : "✗"} ${check.label}: ${product?.name ?? "?"} — ${amount / 100} ${currency.toUpperCase()}` +
        ` · ${price.recurring ? `recurring (${price.recurring.interval})` : "one-time"}` +
        ` · active=${price.active}`,
    );
    if (!ok) {
      failures++;
      console.error(
        `  Expected mode=${check.mode}, currency=${expectedCurrency}, active=true for ${check.envVar}.`,
      );
    }
  } catch (error) {
    failures++;
    console.error(`✗ ${check.label}: price ${check.id} not found (${(error as Error).message}).`);
  }
}

// Webhook endpoints configured in the Stripe dashboard.
try {
  const endpoints = await stripe.webhookEndpoints.list({ limit: 100 });
  const publicUrl = process.env.PUBLIC_URL || "";
  const wanted = publicUrl ? `${publicUrl.replace(/\/$/, "")}/api/v1/billing/webhook` : "";
  const matching = endpoints.data.filter((e) => e.status === "enabled");
  if (matching.length === 0) {
    failures++;
    console.error("✗ No enabled webhook endpoint found in the Stripe dashboard.");
  } else {
    for (const e of matching) {
      const relevant = e.enabled_events.includes("*") ||
        (["checkout.session.completed", "checkout.session.async_payment_succeeded",
          "checkout.session.async_payment_failed"] as const).every((t) => e.enabled_events.includes(t));
      console.log(
        `${relevant ? "✓" : "✗"} Webhook ${e.id} → ${e.url} · events=${e.enabled_events.slice(0, 6).join(", ")}${e.enabled_events.length > 6 ? "…" : ""}`,
      );
      if (!relevant) {
        failures++;
        console.error("  Enable checkout.session.completed, .async_payment_succeeded and .async_payment_failed (or all-events).");
      }
      if (wanted && e.url === wanted) console.log("  URL matches PUBLIC_URL/api/v1/billing/webhook ✓");
    }
  }
} catch (error) {
  failures++;
  console.error(`✗ Could not list webhook endpoints (${(error as Error).message}).`);
}

// Live-mode sanity: secret key must be a real live/test secret, not restricted with missing permissions.
try {
  const balance = await stripe.balance.retrieve();
  const mode = key.startsWith("sk_live_") ? "live" : "test";
  const available = balance.available.reduce((sum, b) => sum + b.amount, 0);
  console.log(`✓ API key works (${mode} mode) · balance available=${available} · currency=${balance.available[0]?.currency ?? expectedCurrency}`);
} catch (error) {
  failures++;
  console.error(`✗ API key rejected by Stripe (${(error as Error).message}).`);
}

if (failures > 0) {
  console.error(`\nStripe configuration check finished with ${failures} issue(s).`);
  process.exit(1);
}
console.log("\nStripe configuration is complete: products, prices, webhooks and API key verified.");
