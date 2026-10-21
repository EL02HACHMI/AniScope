import { createHash, createHmac, randomBytes, timingSafeEqual } from "node:crypto";
import Stripe from "stripe";
import { z } from "zod";
import { env } from "./config.js";
import { AppError } from "./lib.js";
import { requireDatabase } from "./db.js";

export interface BillingUser {
  id: string;
  email: string;
  stripeCustomerId: string | null;
  premiumPurchasedAt?: Date | null;
}

const donationSchema = z.object({
  amount: z.enum(["2", "5", "10"]),
  language: z.enum(["fr", "en", "ar"]).default("en"),
});

const premiumPurchaseSchema = z.object({
  language: z.enum(["fr", "en", "ar"]).default("en"),
});

const donationPrices: Record<string, () => string> = {
  "2": () => env.STRIPE_DONATION_PRICE_2_ID,
  "5": () => env.STRIPE_DONATION_PRICE_5_ID,
  "10": () => env.STRIPE_DONATION_PRICE_10_ID,
};

let stripe: { key: string; client: Stripe } | undefined;

function requireStripe() {
  if (!env.STRIPE_SECRET_KEY)
    throw new AppError(
      503,
      "Payments are temporarily unavailable.",
      "STRIPE_NOT_CONFIGURED",
    );
  if (!stripe || stripe.key !== env.STRIPE_SECRET_KEY)
    stripe = { key: env.STRIPE_SECRET_KEY, client: new Stripe(env.STRIPE_SECRET_KEY, { apiVersion: "2026-09-30.endive", maxNetworkRetries: 2 }) };
  return stripe.client;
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
  kind: "donation" | "premium",
  status: "success" | "cancel",
) {
  // Stripe must send people back to a route the app actually serves:
  const url = new URL("/premium", env.PUBLIC_URL);
  url.searchParams.set("stripe", kind === "donation" ? `donation-${status}` : status);
  return url.toString();
}

export function stripeConfigured() {
  return Boolean(env.STRIPE_SECRET_KEY && env.STRIPE_PREMIUM_PRICE_ID && env.STRIPE_WEBHOOK_SECRET && env.AUTH_ENABLED);
}

export function configuredDonations() {
  return env.STRIPE_SECRET_KEY
    ? (["2", "5", "10"] as const).filter((amount) => Boolean(donationPrices[amount]()))
    : [];
}

export async function createDonationSession(body: unknown, browserToken: string) {
  const input = donationSchema.parse(body);
  const client = requireStripe();
  const price = requirePrice(
    donationPrices[input.amount](),
    `the ${input.amount} EUR contribution`,
  );
  return client.checkout.sessions.create({
    mode: "payment",
    line_items: [{ price, quantity: 1 }],
    success_url: returnUrl("donation", "success") + "&session_id={CHECKOUT_SESSION_ID}",
    cancel_url: returnUrl("donation", "cancel"),
    expires_at: Math.floor(Date.now() / 1000) + 3600,
    metadata: { kind: "donation", amount: input.amount, accessHash: createHash("sha256").update(browserToken).digest("hex") },
  });
}

export async function createPremiumSession(
  body: unknown,
  user: BillingUser,
) {
  premiumPurchaseSchema.parse(body);
  const client = requireStripe();
  const price = requirePrice(env.STRIPE_PREMIUM_PRICE_ID, "Premium");
  if (!env.STRIPE_WEBHOOK_SECRET)
    throw new AppError(503, "The payment webhook must be configured before selling Premium.", "STRIPE_WEBHOOK_NOT_CONFIGURED");
  const prisma = requireDatabase();
  let customer = user.stripeCustomerId;
  if (!customer) {
    const created = await client.customers.create(
      { email: user.email, metadata: { aniworthUserId: user.id } },
      { idempotencyKey: `aniworth-customer:${user.id}` },
    );
    // Never replace an existing association, even if two requests race.
    await prisma.user.updateMany({ where: { id: user.id, stripeCustomerId: null }, data: { stripeCustomerId: created.id } });
    customer = (await prisma.user.findUniqueOrThrow({ where: { id: user.id } })).stripeCustomerId;
  }
  if (!customer) throw new AppError(503, "Account billing is unavailable.", "BILLING_UNAVAILABLE");
  if (user.premiumPurchasedAt || (await customerAccess(customer)).active)
    throw new AppError(409, "Your account already has Premium access.", "PREMIUM_ALREADY_ACTIVE");
  // A unique row per user and Stripe idempotency key prevent simultaneous
  // clicks/retries from opening multiple purchases, across server instances.
  await prisma.billingCheckout.deleteMany({ where: { userId: user.id, expiresAt: { lte: new Date() } } });
  const pending = await prisma.billingCheckout.upsert({
    where: { userId: user.id }, update: {},
    create: { userId: user.id, token: randomBytes(24).toString("hex"), expiresAt: new Date(Date.now() + 3600000) },
  });
  if (pending.sessionId) {
    const existing = await client.checkout.sessions.retrieve(pending.sessionId);
    if (existing.metadata?.aniworthUserId !== user.id || stripeId(existing.customer) !== customer)
      throw new AppError(403, "Checkout account does not match.", "CHECKOUT_OWNER_MISMATCH");
    if (existing.status === "open" && existing.url) return existing;
    if (existing.status === "expired") {
      await prisma.billingCheckout.deleteMany({ where: { userId: user.id, token: pending.token } });
      return createPremiumSession(body, { ...user, stripeCustomerId: customer });
    }
    throw new AppError(409, "Checkout is complete. Refresh your Premium status or open billing.", "CHECKOUT_COMPLETE");
  }
  if (pending.expiresAt.getTime() - Date.now() < 1800000)
    throw new AppError(503, "An earlier checkout is still resolving. Retry after it expires or contact support.", "CHECKOUT_PENDING");
  const session = await client.checkout.sessions.create({
    mode: "payment",
    customer,
    allow_promotion_codes: true,
    client_reference_id: user.id,
    line_items: [{ price, quantity: 1 }],
    success_url:
      returnUrl("premium", "success") + "&session_id={CHECKOUT_SESSION_ID}",
    cancel_url: returnUrl("premium", "cancel"),
    metadata: {
      kind: "premium-one-time",
      aniworthUserId: user.id,
    },
    payment_intent_data: { metadata: { product: "aniworth_premium_lifetime", aniworthUserId: user.id } },
    expires_at: Math.floor(pending.expiresAt.getTime() / 1000),
  }, { idempotencyKey: `aniworth-premium:${user.id}:${pending.token}` });
  await prisma.billingCheckout.updateMany({ where: { userId: user.id, token: pending.token }, data: { sessionId: session.id } });
  if (!session.url) throw new AppError(503, "Checkout is no longer available. Refresh your Premium status.", "CHECKOUT_UNAVAILABLE");
  return session;
}

/** @deprecated Kept for existing integrations; new code uses createPremiumSession. */
export const createSubscriptionSession = createPremiumSession;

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
  let event: Stripe.Event;
  try {
    event = client.webhooks.constructEvent(payload, signature, env.STRIPE_WEBHOOK_SECRET);
  } catch {
    throw new AppError(400, "Invalid Stripe signature.", "STRIPE_SIGNATURE_INVALID");
  }
  if (
    event.type === "checkout.session.completed" ||
    event.type === "checkout.session.async_payment_succeeded"
  ) {
    const session = event.data.object as Stripe.Checkout.Session;
    if (session.mode === "payment" && session.metadata?.kind === "premium-one-time" && session.metadata?.aniworthUserId && env.AUTH_ENABLED) {
      const user = await requireDatabase().user.findUnique({ where: { id: session.metadata.aniworthUserId } });
      if (!user || session.client_reference_id !== user.id || stripeId(session.customer) !== user.stripeCustomerId)
        throw new AppError(400, "Checkout account does not match.", "CHECKOUT_OWNER_MISMATCH");
      if (session.payment_status === "paid") {
        // Same fulfillment as the browser return. Replays perform the same
        // ownership checks/live validation; no additive credits or cached rights.
        await validateCheckout(session, user, false);
        await requireDatabase().billingCheckout.deleteMany({ where: { userId: user.id, sessionId: session.id } });
      }
    }
  }
  if (event.type === "charge.refunded") {
    const charge = event.data.object as Stripe.Charge;
    const paymentIntent = stripeId(charge.payment_intent);
    if (paymentIntent && charge.amount_refunded >= charge.amount) {
      await requireDatabase().user.updateMany({
        where: { premiumPaymentIntentId: paymentIntent },
        data: { premiumPurchasedAt: null, premiumPaymentIntentId: null },
      });
    }
  }
  if (event.type === "checkout.session.async_payment_failed")
    console.warn("Stripe checkout payment failed", {
      sessionId: (event.data.object as Stripe.Checkout.Session).id,
    });
  return { received: true };
}

// A browser return URL is not proof of payment. Existing subscription references
// remain signed for account recovery during the transition to one-time Premium.
export const premiumCookie = "aniworth_premium";
export const checkoutCookie = "aniworth_checkout";
export const donationCookie = "aniworth_donation";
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
async function activeSubscription(subscriptionId: string, customer: string, requireActive = true) {
  const subscription =
    await requireStripe().subscriptions.retrieve(subscriptionId);
  const owner =
    typeof subscription.customer === "string"
      ? subscription.customer
      : subscription.customer.id;
  return (
    owner === customer &&
    (!requireActive || ["active", "trialing"].includes(subscription.status)) &&
    (subscription.metadata?.product === "aniworth_premium" ||
      subscription.items.data.some((item) => item.price.id === env.STRIPE_PREMIUM_PRICE_ID))
  );
}
const stripeId = (value: string | { id: string } | null) => typeof value === "string" ? value : value?.id;

async function customerAccess(customer: string) {
  let after: string | undefined;
  let hasSubscription = false;
  do {
    const page = await requireStripe().subscriptions.list({ customer, status: "all", limit: 100, ...(after ? { starting_after: after } : {}) });
    const legacy = page.data.filter((subscription) =>
      stripeId(subscription.customer) === customer &&
      subscription.metadata?.product === "aniworth_premium",
    );
    hasSubscription ||= legacy.length > 0;
    if (legacy.some((subscription) => ["active", "trialing"].includes(subscription.status)))
      return { active: true, hasSubscription: true };
    after = page.has_more ? page.data.at(-1)?.id : undefined;
  } while (after);
  return { active: false, hasSubscription };
}

export async function premiumAccess(user: BillingUser | null, legacyToken?: string) {
  const base = {
    active: Boolean(user?.premiumPurchasedAt),
    authenticated: Boolean(user),
    authenticationRequired: true,
    hasSubscription: false,
    legacyAvailable: Boolean(readAccess(legacyToken)),
  };
  if (user?.premiumPurchasedAt || !user?.stripeCustomerId) return base;
  try {
    return { ...base, ...await customerAccess(user.stripeCustomerId) };
  } catch {
    throw new AppError(
      503,
      "Billing verification is temporarily unavailable.",
      "BILLING_UNAVAILABLE",
    );
  }
}
export async function verifyPremiumCheckout(
  body: unknown,
  user: BillingUser,
  browserToken?: string,
) {
  const { sessionId } = z
    .object({ sessionId: z.string().regex(/^cs_[A-Za-z0-9_]+$/) })
    .parse(body);
  const client = requireStripe();
  const session = await client.checkout.sessions.retrieve(sessionId);
  if (!session.metadata?.aniworthUserId) {
    // Transitional browser-bound checkout: the old browser secret remains
    // necessary. Email/session ID alone can never claim a paid customer.
    if (!browserToken || session.metadata?.accessHash !== createHash("sha256").update(browserToken).digest("hex"))
      throw new AppError(403, "Use the browser that started this previous checkout.", "CHECKOUT_BROWSER_REQUIRED");
    const customer = stripeId(session.customer), subscription = stripeId(session.subscription);
    if (session.mode !== "subscription" || session.status !== "complete" ||
      !["paid", "no_payment_required"].includes(session.payment_status) || session.metadata?.kind !== "premium" ||
      !customer || !subscription || !(await activeSubscription(subscription, customer)))
      throw new AppError(403, "No paid Premium subscription could be verified.", "PREMIUM_REQUIRED");
    await attachCustomer(user, customer);
  } else {
    await validateCheckout(session, user);
    await requireDatabase().billingCheckout.deleteMany({ where: { userId: user.id, sessionId } });
  }
  const refreshed = await requireDatabase().user.findUniqueOrThrow({ where: { id: user.id } });
  return premiumAccess(refreshed);
}

async function validateCheckout(session: Stripe.Checkout.Session, user: BillingUser, requireActive = true) {
  const customer =
    typeof session.customer === "string"
      ? session.customer
      : session.customer?.id;
  if (session.mode === "payment") {
    const paymentIntentId = stripeId(session.payment_intent);
    if (
      session.mode !== "payment" ||
      session.status !== "complete" ||
      session.payment_status !== "paid" ||
      session.metadata?.kind !== "premium-one-time" ||
      session.metadata?.aniworthUserId !== user.id ||
      session.client_reference_id !== user.id ||
      customer !== user.stripeCustomerId ||
      !customer ||
      !paymentIntentId
    ) throw new AppError(403, "A completed one-time Premium purchase could not be verified.", "PREMIUM_REQUIRED");
    const payment = await requireStripe().paymentIntents.retrieve(paymentIntentId, {
      expand: ["latest_charge"],
    });
    const latestCharge = payment.latest_charge;
    const fullyRefunded =
      typeof latestCharge !== "string" &&
      latestCharge !== null &&
      latestCharge.amount_refunded >= latestCharge.amount;
    if (payment.status !== "succeeded" || fullyRefunded)
      throw new AppError(403, "This Premium payment is not eligible for account access.", "PREMIUM_REQUIRED");
    await requireDatabase().user.updateMany({
      where: { id: user.id, premiumPurchasedAt: null },
      data: { premiumPurchasedAt: new Date(), premiumPaymentIntentId: paymentIntentId },
    });
    return;
  }
  const subscription = typeof session.subscription === "string" ? session.subscription : session.subscription?.id;
  if (
    session.mode !== "subscription" ||
    session.status !== "complete" ||
    !["paid", "no_payment_required"].includes(session.payment_status) ||
    session.metadata?.kind !== "premium" ||
    session.metadata?.aniworthUserId !== user.id ||
    session.client_reference_id !== user.id ||
    customer !== user.stripeCustomerId ||
    !customer ||
    !subscription ||
    !(await activeSubscription(subscription, customer, requireActive))
  ) {
    throw new AppError(
      403,
      "An active paid Premium subscription could not be verified.",
      "PREMIUM_REQUIRED",
    );
  }
}

async function attachCustomer(user: BillingUser, customer: string) {
  const prisma = requireDatabase();
  // Read fresh data: an older request/user object must not replace ownership.
  const current = await prisma.user.findUniqueOrThrow({ where: { id: user.id } });
  if (current.stripeCustomerId && current.stripeCustomerId !== customer)
    throw new AppError(409, "This account already has a different billing profile. Contact support.", "BILLING_ALREADY_LINKED");
  if (current.stripeCustomerId === customer) return;
  try {
    const result = await prisma.user.updateMany({ where: { id: user.id, stripeCustomerId: null }, data: { stripeCustomerId: customer } });
    if (!result.count) throw new AppError(409, "Billing changed. Refresh your account.", "BILLING_ALREADY_LINKED");
  } catch (error) {
    if ((error as { code?: string }).code === "P2002")
      throw new AppError(409, "This subscription is already linked to an account.", "BILLING_ALREADY_LINKED");
    throw error;
  }
}

export async function restoreLegacyPremium(user: BillingUser, token?: string) {
  const reference = readAccess(token);
  if (!reference || !(await activeSubscription(reference.subscription, reference.customer)))
    throw new AppError(403, "No previous active Premium subscription could be verified on this browser.", "PREMIUM_REQUIRED");
  await attachCustomer(user, reference.customer);
  const refreshed = await requireDatabase().user.findUniqueOrThrow({ where: { id: user.id } });
  return premiumAccess(refreshed);
}

export async function premiumPortal(user: BillingUser) {
  const current = await requireDatabase().user.findUniqueOrThrow({ where: { id: user.id } });
  if (!current.stripeCustomerId)
    throw new AppError(
      403,
      "Verify your subscription before opening billing.",
      "PREMIUM_REQUIRED",
    );
  // Canceled subscribers must still be able to manage invoices and payment details.
  return requireStripe().billingPortal.sessions.create({
    customer: current.stripeCustomerId,
    return_url: new URL("/premium", env.PUBLIC_URL).toString(),
  });
}

export async function verifyDonationCheckout(body: unknown, browserToken?: string) {
  const { sessionId } = z.object({ sessionId: z.string().regex(/^cs_[A-Za-z0-9_]+$/) }).parse(body);
  if (!browserToken) throw new AppError(403, "Use the browser that started this contribution.", "CHECKOUT_BROWSER_REQUIRED");
  const session = await requireStripe().checkout.sessions.retrieve(sessionId);
  const hash = createHash("sha256").update(browserToken).digest("hex");
  if (session.mode !== "payment" || session.metadata?.kind !== "donation" || session.metadata?.accessHash !== hash)
    throw new AppError(403, "This contribution could not be verified for this browser.", "CHECKOUT_OWNER_MISMATCH");
  return { paid: session.status === "complete" && session.payment_status === "paid", pending: session.status === "complete" && session.payment_status === "unpaid" };
}
