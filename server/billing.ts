import { createHash, createHmac, timingSafeEqual } from "node:crypto";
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
      "Payments are temporarily unavailable.",
      "STRIPE_NOT_CONFIGURED",
    );
  return stripe;
}

function requirePrice(value: string, label: string) {
  if (!value)
    throw new AppError(
      503,
      `The price for ${label} is not configured yet.`,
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
    `the ${input.amount} EUR contribution`,
  );
  return client.checkout.sessions.create({
    mode: "payment",
    line_items: [{ price, quantity: 1 }],
    success_url: returnUrl("/support", "success"),
    cancel_url: returnUrl("/support", "cancel"),
    metadata: { kind: "donation", amount: input.amount },
  });
}

export async function createSubscriptionSession(
  body: unknown,
  browserToken?: string,
) {
  subscriptionSchema.parse(body);
  const client = requireStripe();
  const price = requirePrice(env.STRIPE_PREMIUM_PRICE_ID, "Premium");
  return client.checkout.sessions.create({
    mode: "subscription",
    allow_promotion_codes: true,
    client_reference_id: "aniworth_premium",
    line_items: [{ price, quantity: 1 }],
    success_url:
      returnUrl("/premium", "success") + "&session_id={CHECKOUT_SESSION_ID}",
    cancel_url: returnUrl("/premium", "cancel"),
    metadata: {
      kind: "premium",
      ...(browserToken
        ? {
            accessHash: createHash("sha256").update(browserToken).digest("hex"),
          }
        : {}),
    },
    subscription_data: { metadata: { product: "aniworth_premium" } },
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
      "The Stripe webhook is not configured yet.",
      "STRIPE_WEBHOOK_NOT_CONFIGURED",
    );
  if (!signature)
    throw new AppError(
      400,
      "Missing Stripe signature.",
      "STRIPE_SIGNATURE_MISSING",
    );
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

// A browser return URL is not proof of payment. These cookies carry a signed
// Stripe reference only; every access check confirms the subscription at Stripe.
export const premiumCookie = "aniworth_premium";
export const checkoutCookie = "aniworth_checkout";
export const billingCookieOptions = {
  httpOnly: true,
  secure: env.NODE_ENV === "production",
  sameSite: "lax" as const,
  path: "/",
};
interface AccessReference {
  subscription: string;
  customer: string;
  expires: number;
}
function signAccess(value: AccessReference) {
  const payload = Buffer.from(JSON.stringify(value)).toString("base64url");
  const signature = createHmac("sha256", env.STRIPE_SECRET_KEY)
    .update("aniworth-premium:" + payload)
    .digest("base64url");
  return payload + "." + signature;
}
function readAccess(token?: string): AccessReference | null {
  if (!token || !env.STRIPE_SECRET_KEY) return null;
  try {
    const [payload, signature, extra] = token.split(".");
    if (!payload || !signature || extra) return null;
    const expected = signAccess(
      JSON.parse(Buffer.from(payload, "base64url").toString()),
    ).split(".")[1];
    const a = Buffer.from(signature),
      b = Buffer.from(expected);
    if (a.length !== b.length || !timingSafeEqual(a, b)) return null;
    const value = JSON.parse(
      Buffer.from(payload, "base64url").toString(),
    ) as AccessReference;
    return typeof value.subscription === "string" &&
      typeof value.customer === "string" &&
      value.expires > Date.now()
      ? value
      : null;
  } catch {
    return null;
  }
}
async function activeSubscription(subscriptionId: string, customer: string) {
  const subscription =
    await requireStripe().subscriptions.retrieve(subscriptionId);
  const owner =
    typeof subscription.customer === "string"
      ? subscription.customer
      : subscription.customer.id;
  return (
    owner === customer &&
    ["active", "trialing"].includes(subscription.status) &&
    subscription.items.data.some(
      (item) => item.price.id === env.STRIPE_PREMIUM_PRICE_ID,
    )
  );
}
export async function premiumAccess(token?: string) {
  const reference = readAccess(token);
  if (!reference) return { active: false };
  try {
    return {
      active: await activeSubscription(
        reference.subscription,
        reference.customer,
      ),
    };
  } catch {
    throw new AppError(
      503,
      "Subscription verification is temporarily unavailable.",
      "BILLING_UNAVAILABLE",
    );
  }
}
export async function verifyPremiumCheckout(
  body: unknown,
  browserToken?: string,
) {
  const { sessionId } = z
    .object({ sessionId: z.string().regex(/^cs_[A-Za-z0-9_]+$/) })
    .parse(body);
  const client = requireStripe();
  if (!browserToken)
    throw new AppError(
      403,
      "Use the browser that started checkout.",
      "CHECKOUT_BROWSER_REQUIRED",
    );
  const session = await client.checkout.sessions.retrieve(sessionId);
  const customer =
    typeof session.customer === "string"
      ? session.customer
      : session.customer?.id;
  const subscription =
    typeof session.subscription === "string"
      ? session.subscription
      : session.subscription?.id;
  const accessHash = createHash("sha256").update(browserToken).digest("hex");
  if (
    session.mode !== "subscription" ||
    session.status !== "complete" ||
    !["paid", "no_payment_required"].includes(session.payment_status) ||
    session.metadata?.kind !== "premium" ||
    session.metadata?.accessHash !== accessHash ||
    !customer ||
    !subscription ||
    !(await activeSubscription(subscription, customer))
  ) {
    throw new AppError(
      403,
      "An active paid Premium subscription could not be verified.",
      "PREMIUM_REQUIRED",
    );
  }
  return signAccess({
    customer,
    subscription,
    expires: Date.now() + 30 * 86400000,
  });
}
export async function premiumPortal(token?: string) {
  const reference = readAccess(token);
  if (!reference)
    throw new AppError(
      403,
      "Verify your subscription before opening billing.",
      "PREMIUM_REQUIRED",
    );
  // Canceled subscribers must still be able to manage invoices and payment details.
  return requireStripe().billingPortal.sessions.create({
    customer: reference.customer,
    return_url: new URL("/premium", env.PUBLIC_URL).toString(),
  });
}
