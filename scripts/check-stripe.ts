import "dotenv/config";
import Stripe from "stripe";

// Read-only audit: never create customers, sessions, subscriptions or payments.
// SDK errors can contain identifiers or request details: never log their text.
const key = process.env.STRIPE_SECRET_KEY || "";
const expectedCurrency = (process.env.STRIPE_CURRENCY || "eur").toLowerCase();
const keyMode = /^(?:sk|rk)_live_/.test(key)
  ? "live"
  : /^(?:sk|rk)_test_/.test(key)
    ? "test"
    : "unknown";
let failures = 0;

function result(ok: boolean, label: string, detail: string) {
  if (!ok) failures++;
  console.log(`${ok ? "PASS" : "FAIL"} ${label}: ${detail}`);
}

function safeFailure(error: unknown) {
  const status =
    error instanceof Stripe.errors.StripeError ? error.statusCode : undefined;
  return status
    ? `Stripe HTTP ${status}; response details withheld`
    : "Stripe request failed; response details withheld";
}

console.log(
  "Stripe audit: GET requests only; no payment or customer data logged.",
);
if (!key) {
  console.error(
    "FAIL API key: STRIPE_SECRET_KEY is missing. No Stripe requests executed.",
  );
  process.exit(1);
}
result(keyMode !== "unknown", "API key format", `mode=${keyMode}`);
if (keyMode === "unknown") {
  console.error("No Stripe requests executed: unrecognized secret key format.");
  process.exit(1);
}

const stripe = new Stripe(key, {
  apiVersion: "2026-09-30.endive",
  maxNetworkRetries: 1,
  timeout: 15000,
});
const expectedLive = keyMode === "live";
const modeMatches = (livemode: boolean) => livemode === expectedLive;

// Check authentication even when no Price ID is configured. A restricted key
// also needs read permission for every resource audited below.
try {
  await stripe.prices.list({ limit: 1 });
  result(true, "API authentication", `authenticated in ${keyMode} mode`);
} catch (error) {
  result(false, "API authentication", safeFailure(error));
}

type PriceCheck = { label: string; envVar: string; donationAmount?: number };
const checks: PriceCheck[] = [
  { label: "Premium monthly", envVar: "STRIPE_PREMIUM_PRICE_ID" },
  {
    label: "Donation EUR 2",
    envVar: "STRIPE_DONATION_PRICE_2_ID",
    donationAmount: 200,
  },
  {
    label: "Donation EUR 5",
    envVar: "STRIPE_DONATION_PRICE_5_ID",
    donationAmount: 500,
  },
  {
    label: "Donation EUR 10",
    envVar: "STRIPE_DONATION_PRICE_10_ID",
    donationAmount: 1000,
  },
];

for (const check of checks) {
  const id = process.env[check.envVar] || "";
  if (!id) {
    if (check.donationAmount !== undefined) {
      console.log(
        `SKIP ${check.label}: optional donation price is not configured.`,
      );
    } else {
      result(false, check.label, `${check.envVar} is missing`);
    }
    continue;
  }
  try {
    const price = await stripe.prices.retrieve(id, { expand: ["product"] });
    const product = price.product;
    const productActive =
      typeof product !== "string" && !product.deleted && product.active;
    const productModeMatches =
      typeof product !== "string" &&
      !product.deleted &&
      modeMatches(product.livemode);
    const donation = check.donationAmount !== undefined;
    const currency = donation ? "eur" : expectedCurrency;
    const correctAmount = donation
      ? price.unit_amount === check.donationAmount
      : Number.isInteger(price.unit_amount) && (price.unit_amount || 0) > 0;
    const correctBilling = donation
      ? price.type === "one_time" && !price.recurring
      : price.type === "recurring" &&
        price.recurring?.interval === "month" &&
        price.recurring.interval_count === 1 &&
        price.recurring.usage_type === "licensed";
    const ok = Boolean(
      price.active &&
      productActive &&
      productModeMatches &&
      modeMatches(price.livemode) &&
      price.currency === currency &&
      correctAmount &&
      correctBilling &&
      price.billing_scheme === "per_unit",
    );
    result(
      ok,
      check.label,
      `priceActive=${price.active}, productActive=${Boolean(productActive)}, modeMatches=${modeMatches(price.livemode) && Boolean(productModeMatches)}, ` +
        `currencyMatches=${price.currency === currency}, amountValid=${correctAmount}, billingValid=${correctBilling}; ` +
        `amount=${price.unit_amount === null ? "variable" : price.unit_amount / 100} ${price.currency.toUpperCase()}`,
    );
  } catch (error) {
    result(false, check.label, safeFailure(error));
  }
}

const signingSecret = process.env.STRIPE_WEBHOOK_SECRET || "";
result(
  signingSecret.startsWith("whsec_"),
  "Webhook signing secret",
  signingSecret.startsWith("whsec_")
    ? "configured; endpoint-secret correspondence requires a signed delivery"
    : "STRIPE_WEBHOOK_SECRET is missing or has an invalid format",
);

let wanted = "";
try {
  const publicUrl = new URL(process.env.PUBLIC_URL || "");
  const valid =
    ["http:", "https:"].includes(publicUrl.protocol) &&
    !publicUrl.username &&
    !publicUrl.password &&
    (process.env.NODE_ENV !== "production" || publicUrl.protocol === "https:");
  if (valid) wanted = new URL("/api/v1/billing/webhook", publicUrl).toString();
  result(
    Boolean(valid),
    "Public URL",
    valid
      ? "valid; HTTPS required in production"
      : "PUBLIC_URL must be HTTP(S) without credentials, and HTTPS in production",
  );
} catch {
  result(false, "Public URL", "PUBLIC_URL is missing or invalid");
}

try {
  const endpoints = await stripe.webhookEndpoints.list({ limit: 100 });
  const required = [
    "checkout.session.completed",
    "checkout.session.async_payment_succeeded",
    "checkout.session.async_payment_failed",
  ];
  const matching = endpoints.data.filter(
    (endpoint) =>
      endpoint.status === "enabled" &&
      endpoint.url === wanted &&
      modeMatches(endpoint.livemode),
  );
  result(
    Boolean(wanted) && matching.length > 0,
    "Webhook endpoint",
    `exact URL and mode match=${Boolean(wanted) && matching.length > 0}`,
  );
  result(
    matching.some(
      (endpoint) =>
        endpoint.enabled_events.includes("*") ||
        required.every((type) => endpoint.enabled_events.includes(type)),
    ),
    "Webhook events",
    "requires checkout.session.completed, checkout.session.async_payment_succeeded and checkout.session.async_payment_failed on the matching endpoint",
  );
} catch (error) {
  result(false, "Webhook endpoint", safeFailure(error));
}

try {
  // Billing sessions use the default configuration. An unrelated active
  // configuration does not prove the customer portal will work.
  const configurations = await stripe.billingPortal.configurations.list({
    limit: 100,
    is_default: true,
  });
  const active = configurations.data.find(
    (configuration) =>
      configuration.active &&
      configuration.is_default &&
      modeMatches(configuration.livemode),
  );
  result(
    Boolean(active),
    "Billing portal",
    `active default configuration in key mode=${Boolean(active)}`,
  );
  result(
    active?.features.subscription_cancel.enabled === true,
    "Billing cancellation",
    `self-service cancellation enabled=${active?.features.subscription_cancel.enabled === true}`,
  );
} catch (error) {
  result(false, "Billing portal", safeFailure(error));
}

console.log(
  "This read-only audit does not prove a completed payment, webhook delivery or account entitlement.",
);
if (failures) {
  console.error(`Stripe configuration audit failed: ${failures} issue(s).`);
  process.exitCode = 1;
} else {
  console.log(
    "Stripe read-only configuration checks passed. Complete a sandbox checkout before accepting live subscriptions.",
  );
}
