import Stripe from "stripe";
import { z } from "zod";
import { env } from "./config.js";
import { AppError } from "./lib.js";

const donationSchema = z.object({
  amount: z.enum(["2", "5", "10"]),
  language: z.enum(["fr", "en", "ar"]).default("en"),
});

const subscriptionSchema = z.object({
  language: z.enum(["fr", "en", "ar"]).default("en"),
});

const donationPrices: Record<string, () => string> = {
  "2": () => env.STRIPE_DONATION_PRICE_2_ID,
  "5": () => env.STRIPE_DONATION_PRICE_5_ID,
  "10": () => env.STRIPE_DONATION_PRICE_10_ID,
};

const stripe = env.STRIPE_SECRET_KEY
  ? new Stripe(env.STRIPE_SECRET_KEY, {
      apiVersion: "2026-09-30.endive",
      maxNetworkRetries: 2,
    })
  : null;

function requireStripe() {
  if (!stripe)
    throw new AppError(
      503,
      "Paiements temporairement indisponibles.",
      "STRIPE_NOT_CONFIGURED",
    );
  return stripe;
}

function requirePrice(value: string, label: string) {
  if (!value)
    throw new AppError(
      503,
      `${label} n'est pas encore configuré.`,
      "STRIPE_PRICE_NOT_CONFIGURED",
    );
  return value;
}

function returnUrl(
  path: "/support" | "/premium",
  status: "success" | "cancel",
) {
  const url = new URL(path, env.PUBLIC_URL);
  url.searchParams.set("stripe", status);
  return url.toString();
}

export function stripeConfigured() {
  return Boolean(
    stripe &&
      env.STRIPE_DONATION_PRICE_2_ID &&
      env.STRIPE_DONATION_PRICE_5_ID &&
      env.STRIPE_DONATION_PRICE_10_ID &&
      env.STRIPE_PREMIUM_PRICE_ID,
  );
}

export async function createDonationSession(body: unknown) {
  const input = donationSchema.parse(body);
  const client = requireStripe();
  const price = requirePrice(
    donationPrices[input.amount](),
    `La contribution de ${input.amount} EUR`,
  );
  return client.checkout.sessions.create({
    mode: "payment",
    line_items: [{ price, quantity: 1 }],
    success_url: returnUrl("/support", "success"),
    cancel_url: returnUrl("/support", "cancel"),
    metadata: { kind: "donation", amount: input.amount },
    integration_identifier: `aniworth_donation_${Math.random()
      .toString(36)
      .slice(2, 10)}`,
  });
}

export async function createSubscriptionSession(body: unknown) {
  const input = subscriptionSchema.parse(body);
  const client = requireStripe();
  const price = requirePrice(env.STRIPE_PREMIUM_PRICE_ID, "Premium");
  return client.checkout.sessions.create({
    mode: "subscription",
    allow_promotion_codes: true,
    client_reference_id: "aniworth_premium",
    line_items: [{ price, quantity: 1 }],
    success_url: returnUrl("/premium", "success"),
    cancel_url: returnUrl("/premium", "cancel"),
    metadata: { kind: "premium" },
    subscription_data: { metadata: { product: "aniworth_premium" } },
    integration_identifier: `aniworth_premium_${Math.random()
      .toString(36)
      .slice(2, 10)}`,
  });
}

export async function handleStripeWebhook(
  payload: Buffer,
  signature: string | undefined,
) {
  const client = requireStripe();
  if (!env.STRIPE_WEBHOOK_SECRET)
    throw new AppError(
      503,
      "Le webhook Stripe n'est pas encore configuré.",
      "STRIPE_WEBHOOK_NOT_CONFIGURED",
    );
  if (!signature)
    throw new AppError(400, "Signature Stripe manquante.", "STRIPE_SIGNATURE_MISSING");
  const event = client.webhooks.constructEvent(
    payload,
    signature,
    env.STRIPE_WEBHOOK_SECRET,
  );
  if (
    event.type === "checkout.session.completed" ||
    event.type === "checkout.session.async_payment_succeeded"
  ) {
    const session = event.data.object as Stripe.Checkout.Session;
    if (session.payment_status !== "unpaid")
      console.info("Stripe checkout fulfilled", {
        sessionId: session.id,
        kind: session.metadata?.kind || "unknown",
      });
  }
  if (event.type === "checkout.session.async_payment_failed")
    console.warn("Stripe checkout payment failed", {
      sessionId: (event.data.object as Stripe.Checkout.Session).id,
    });
  return { received: true };
}
