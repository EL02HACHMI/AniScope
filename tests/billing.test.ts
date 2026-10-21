import { createHash, createHmac } from "node:crypto";
import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";
import type { BillingUser } from "../server/billing";

const mocked = vi.hoisted(() => ({
  customers: { create: vi.fn() },
  checkout: { sessions: { create: vi.fn(), retrieve: vi.fn() } },
  subscriptions: { retrieve: vi.fn(), list: vi.fn() },
  paymentIntents: { retrieve: vi.fn() },
  billingPortal: { sessions: { create: vi.fn() } },
  webhooks: { constructEvent: vi.fn() },
  database: {
    user: { findUnique: vi.fn(), findUniqueOrThrow: vi.fn(), updateMany: vi.fn() },
    billingCheckout: { upsert: vi.fn(), deleteMany: vi.fn(), updateMany: vi.fn() },
  },
}));
vi.mock("stripe", () => ({
  default: class FakeStripe {
    customers = mocked.customers;
    checkout = mocked.checkout;
    subscriptions = mocked.subscriptions;
    paymentIntents = mocked.paymentIntents;
    billingPortal = mocked.billingPortal;
    webhooks = mocked.webhooks;
  },
}));
vi.mock("../server/db", () => ({ requireDatabase: () => mocked.database }));

const accountId = "user-a";
const accountEmail = "reader@example.com";
const fakeKey = "sk_test_fake_for_unit_tests";
let users: Map<string, BillingUser>;
let pending: Map<string, Record<string, any>>;
let subscriptionStatus = "active";
let checkout: Record<string, any>;
let event: Record<string, any>;
const signedLegacyCookie = (customer = "cus_test") => {
  const payload = Buffer.from(JSON.stringify({ subscription: "sub_test", customer, expires: Date.now() + 3600000 })).toString("base64url");
  return payload + "." + createHmac("sha256", fakeKey).update("aniworth-premium:" + payload).digest("base64url");
};

describe("Stripe account billing with mocked SDK and database (no real charges or network)", () => {
  let env: typeof import("../server/config").env;
  let billing: typeof import("../server/billing");
  const account = () => ({ ...users.get(accountId)! });

  beforeEach(async () => {
    vi.resetModules();
    vi.resetAllMocks();
    users = new Map([[accountId, { id: accountId, email: accountEmail, stripeCustomerId: "cus_test" }]]);
    pending = new Map();
    subscriptionStatus = "active";
    checkout = {
      id: "cs_test_123", mode: "payment", status: "complete", payment_status: "paid",
      customer: "cus_test", payment_intent: "pi_test", client_reference_id: accountId,
      metadata: { kind: "premium-one-time", aniworthUserId: accountId },
    };
    event = { type: "noop" };
    for (const [name, value] of Object.entries({
      STRIPE_SECRET_KEY: fakeKey,
      PUBLIC_URL: "https://aniworth.example",
      STRIPE_PREMIUM_PRICE_ID: "price_premium_lifetime",
      STRIPE_DONATION_PRICE_2_ID: "price_don_2",
      STRIPE_DONATION_PRICE_5_ID: "price_don_5",
      STRIPE_DONATION_PRICE_10_ID: "price_don_10",
      STRIPE_WEBHOOK_SECRET: "whsec_test_fake",
      AUTH_ENABLED: "true",
      SESSION_SECRET: "test-session-secret-at-least-thirty-two-characters",
      DATABASE_URL: "postgresql://mock:mock@127.0.0.1:5432/mock",
    })) vi.stubEnv(name, value);

    mocked.database.user.findUnique.mockImplementation(async ({ where }) => users.get(where.id) ?? null);
    mocked.database.user.findUniqueOrThrow.mockImplementation(async ({ where }) => {
      const user = users.get(where.id);
      if (!user) throw new Error("Mock account not found");
      return { ...user };
    });
    mocked.database.user.updateMany.mockImplementation(async ({ where, data }) => {
      const user = users.get(where.id);
      if (!user || (where.stripeCustomerId !== undefined && user.stripeCustomerId !== where.stripeCustomerId) ||
        (where.premiumPurchasedAt === null && user.premiumPurchasedAt != null)) return { count: 0 };
      if (data.stripeCustomerId && [...users.values()].some((entry) => entry.id !== user.id && entry.stripeCustomerId === data.stripeCustomerId))
        throw { code: "P2002" };
      users.set(user.id, { ...user, ...data });
      return { count: 1 };
    });
    mocked.database.billingCheckout.upsert.mockImplementation(async ({ where, create }) => {
      if (!pending.has(where.userId)) pending.set(where.userId, create);
      return pending.get(where.userId);
    });
    mocked.database.billingCheckout.deleteMany.mockImplementation(async ({ where }) => {
      const row = pending.get(where.userId);
      if (!row || (where.sessionId && where.sessionId !== row.sessionId) || (where.token && where.token !== row.token) ||
        (where.expiresAt && row.expiresAt > where.expiresAt.lte)) return { count: 0 };
      return { count: Number(pending.delete(where.userId)) };
    });
    mocked.database.billingCheckout.updateMany.mockImplementation(async ({ where, data }) => {
      const row = pending.get(where.userId);
      if (!row || row.token !== where.token) return { count: 0 };
      pending.set(where.userId, { ...row, ...data });
      return { count: 1 };
    });
    mocked.customers.create.mockResolvedValue({ id: "cus_test" });
    mocked.checkout.sessions.create.mockResolvedValue({ id: "cs_test_123", url: "https://checkout.stripe.com/pay/cs_test_123" });
    mocked.checkout.sessions.retrieve.mockImplementation(async () => checkout);
    const subscription = (customer = "cus_test") => ({
      id: "sub_test", customer, status: subscriptionStatus,
      metadata: { product: "aniworth_premium" },
      items: { data: [{ price: { id: "price_premium_monthly" } }] },
    });
    mocked.subscriptions.retrieve.mockImplementation(async () => subscription());
    mocked.subscriptions.list.mockImplementation(async ({ customer }) => ({ data: [subscription(customer)], has_more: false }));
    mocked.paymentIntents.retrieve.mockResolvedValue({ status: "succeeded", latest_charge: "ch_test" });
    mocked.billingPortal.sessions.create.mockResolvedValue({ url: "https://billing.stripe.com/test-portal" });
    mocked.webhooks.constructEvent.mockImplementation((_payload, signature) => {
      if (signature === "invalid") throw new Error("Invalid signature");
      return event;
    });
    env = (await import("../server/config")).env;
    billing = await import("../server/billing");
  });

  afterEach(() => { vi.unstubAllEnvs(); });

  it("requires account and webhook configuration for Premium while donations remain independent", async () => {
    expect(billing.stripeConfigured()).toBe(true);
    env.AUTH_ENABLED = false;
    expect(billing.stripeConfigured()).toBe(false);
    env.STRIPE_PREMIUM_PRICE_ID = "";
    env.STRIPE_WEBHOOK_SECRET = "";
    await billing.createDonationSession({ amount: "5" }, "browser-token-test");
    const params = mocked.checkout.sessions.create.mock.calls[0][0];
    expect(params.mode).toBe("payment");
    expect(params.line_items).toEqual([{ price: "price_don_5", quantity: 1 }]);
    expect(params.metadata).toEqual({
      kind: "donation",
      amount: "5",
      accessHash: createHash("sha256").update("browser-token-test").digest("hex"),
    });
    expect(params.success_url).toBe("https://aniworth.example/premium?stripe=donation-success&session_id={CHECKOUT_SESSION_ID}");
  });

  it("creates a customer once and binds one-time checkout metadata to the logged-in account", async () => {
    users.set(accountId, { ...account(), stripeCustomerId: null });
    subscriptionStatus = "canceled";
    const session = await billing.createSubscriptionSession({ language: "en" }, account());
    expect(session.id).toBe("cs_test_123");
    expect(users.get(accountId)?.stripeCustomerId).toBe("cus_test");
    expect(mocked.customers.create).toHaveBeenCalledWith(
      { email: accountEmail, metadata: { aniworthUserId: accountId } },
      { idempotencyKey: `aniworth-customer:${accountId}` },
    );
    const [params, options] = mocked.checkout.sessions.create.mock.calls[0];
    expect(params).toMatchObject({
      mode: "payment", customer: "cus_test", client_reference_id: accountId,
      line_items: [{ price: "price_premium_lifetime", quantity: 1 }],
      metadata: { kind: "premium-one-time", aniworthUserId: accountId },
      payment_intent_data: { metadata: { product: "aniworth_premium_lifetime", aniworthUserId: accountId } },
      success_url: "https://aniworth.example/premium?stripe=success&session_id={CHECKOUT_SESSION_ID}",
      cancel_url: "https://aniworth.example/premium?stripe=cancel",
    });
    expect(options.idempotencyKey).toBe(`aniworth-premium:${accountId}:${pending.get(accountId)!.token}`);
    expect(pending.get(accountId)?.sessionId).toBe(session.id);
  });

  it("reuses pending checkout's idempotency key across retries instead of creating duplicate subscriptions", async () => {
    subscriptionStatus = "canceled";
    await billing.createSubscriptionSession({}, account());
    // Simulate an interrupted local write after Stripe created the session:
    // retrying must retain the persisted Stripe idempotency key.
    pending.get(accountId)!.sessionId = null;
    await billing.createSubscriptionSession({}, account());
    const calls = mocked.checkout.sessions.create.mock.calls;
    expect(calls).toHaveLength(2);
    expect(calls[0][1].idempotencyKey).toBe(calls[1][1].idempotencyKey);
    expect(calls[0][0].expires_at).toBe(calls[1][0].expires_at);
    expect(mocked.customers.create).not.toHaveBeenCalled();
    expect(pending.size).toBe(1);
  });

  it("returns the existing open checkout without creating a second Stripe session", async () => {
    subscriptionStatus = "canceled";
    await billing.createSubscriptionSession({}, account());
    mocked.checkout.sessions.retrieve.mockResolvedValue({ ...checkout, status: "open", url: "https://checkout.stripe.com/existing" });
    expect((await billing.createSubscriptionSession({}, account())).url).toBe("https://checkout.stripe.com/existing");
    expect(mocked.checkout.sessions.create).toHaveBeenCalledTimes(1);
  });

  it("rejects completed or foreign pending sessions and only replaces expired checkout", async () => {
    subscriptionStatus = "canceled";
    await billing.createSubscriptionSession({}, account());
    await expect(billing.createSubscriptionSession({}, account())).rejects.toMatchObject({ code: "CHECKOUT_COMPLETE", statusCode: 409 });
    mocked.checkout.sessions.retrieve.mockResolvedValue({ ...checkout, customer: "cus_other", status: "open", url: "https://checkout.stripe.com/foreign" });
    await expect(billing.createSubscriptionSession({}, account())).rejects.toMatchObject({ code: "CHECKOUT_OWNER_MISMATCH", statusCode: 403 });
    mocked.checkout.sessions.retrieve.mockResolvedValue({ ...checkout, status: "expired" });
    await billing.createSubscriptionSession({}, account());
    const calls = mocked.checkout.sessions.create.mock.calls;
    expect(calls).toHaveLength(2);
    expect(calls[0][1].idempotencyKey).not.toBe(calls[1][1].idempotencyKey);
  });

  it("does not recreate an uncertain old checkout when Stripe's minimum expiry window cannot be met", async () => {
    subscriptionStatus = "canceled";
    pending.set(accountId, { userId: accountId, token: "uncertain", expiresAt: new Date(Date.now() + 900000) });
    await expect(billing.createSubscriptionSession({}, account())).rejects.toMatchObject({ code: "CHECKOUT_PENDING", statusCode: 503 });
    expect(mocked.checkout.sessions.create).not.toHaveBeenCalled();
  });

  it("prevents a duplicate purchase when the account already has Premium access", async () => {
    users.set(accountId, { ...account(), premiumPurchasedAt: new Date() });
    await expect(billing.createSubscriptionSession({}, account())).rejects.toMatchObject({ statusCode: 409, code: "PREMIUM_ALREADY_ACTIVE" });
    expect(mocked.checkout.sessions.create).not.toHaveBeenCalled();
  });

  it("refuses missing price and webhook configuration before opening a subscription", async () => {
    env.STRIPE_PREMIUM_PRICE_ID = "";
    await expect(billing.createSubscriptionSession({}, account())).rejects.toMatchObject({ statusCode: 503, code: "STRIPE_PRICE_NOT_CONFIGURED" });
    env.STRIPE_PREMIUM_PRICE_ID = "price_premium_lifetime";
    env.STRIPE_WEBHOOK_SECRET = "";
    await expect(billing.createSubscriptionSession({}, account())).rejects.toMatchObject({ statusCode: 503, code: "STRIPE_WEBHOOK_NOT_CONFIGURED" });
    expect(mocked.checkout.sessions.create).not.toHaveBeenCalled();
  });

  it("rejects malformed donation amounts before calling Stripe", async () => {
    await expect(billing.createDonationSession({ amount: "999" }, "browser-token-test")).rejects.toThrow();
    await expect(billing.createDonationSession({}, "browser-token-test")).rejects.toThrow();
    expect(mocked.checkout.sessions.create).not.toHaveBeenCalled();
  });

  it("never grants anonymous access from a forged or even valid legacy cookie alone", async () => {
    for (const token of [undefined, "active", signedLegacyCookie(), signedLegacyCookie() + "tampered"])
      expect(await billing.premiumAccess(null, token)).toMatchObject({ active: false, authenticated: false, authenticationRequired: true });
    expect(mocked.subscriptions.list).not.toHaveBeenCalled();
  });

  it("confirms ownership and paid status before verifying checkout, then live-checks access", async () => {
    expect(await billing.verifyPremiumCheckout({ sessionId: "cs_test_123" }, account())).toMatchObject({ active: true, authenticated: true });
    expect(mocked.paymentIntents.retrieve).toHaveBeenCalledWith("pi_test", { expand: ["latest_charge"] });
    expect(users.get(accountId)?.premiumPurchasedAt).toBeInstanceOf(Date);
    subscriptionStatus = "canceled";
    users.set(accountId, { ...account(), premiumPurchasedAt: null, stripeCustomerId: null });
    expect(await billing.premiumAccess(account())).toMatchObject({ active: false, authenticated: true });
  });

  it("rejects another account's checkout even when its URL and session ID are known", async () => {
    const other = { id: "user-b", email: "other@example.com", stripeCustomerId: "cus_other" };
    users.set(other.id, other);
    await expect(billing.verifyPremiumCheckout({ sessionId: "cs_test_123" }, other)).rejects.toMatchObject({ statusCode: 403, code: "PREMIUM_REQUIRED" });
    expect(users.get(other.id)?.stripeCustomerId).toBe("cus_other");
  });

  it("rejects incomplete, unpaid and mismatching customer checkout sessions", async () => {
    for (const patch of [{ status: "open" }, { payment_status: "unpaid" }, { customer: "cus_other" }]) {
      const original = { ...checkout };
      Object.assign(checkout, patch);
      await expect(billing.verifyPremiumCheckout({ sessionId: "cs_test_123" }, account())).rejects.toMatchObject({ code: "PREMIUM_REQUIRED" });
      checkout = original;
    }
  });

  it("fails closed when Stripe's subscription API is unavailable", async () => {
    mocked.subscriptions.list.mockRejectedValue(new Error("Unavailable"));
    await expect(billing.premiumAccess(account())).rejects.toMatchObject({ statusCode: 503, code: "BILLING_UNAVAILABLE" });
  });

  it("keeps the billing portal available to canceled subscribers and uses the stored customer only", async () => {
    subscriptionStatus = "canceled";
    expect((await billing.premiumPortal(account())).url).toContain("billing.stripe.com");
    expect(mocked.billingPortal.sessions.create).toHaveBeenCalledWith({ customer: "cus_test", return_url: "https://aniworth.example/premium" });
    await billing.premiumPortal({ ...account(), stripeCustomerId: "cus_forged_stale" });
    expect(mocked.billingPortal.sessions.create.mock.lastCall?.[0].customer).toBe("cus_test");
  });

  it("rejects unsigned or invalid webhook payloads before processing fulfillment", async () => {
    await expect(billing.handleStripeWebhook(Buffer.from("{}"), undefined)).rejects.toMatchObject({ statusCode: 400, code: "STRIPE_SIGNATURE_MISSING" });
    await expect(billing.handleStripeWebhook(Buffer.from("{}"), "invalid")).rejects.toMatchObject({ statusCode: 400, code: "STRIPE_SIGNATURE_INVALID" });
    expect(mocked.database.billingCheckout.deleteMany).not.toHaveBeenCalled();
  });

  it("safely handles repeated signed completion webhooks and rejects a mismatching owner", async () => {
    pending.set(accountId, { userId: accountId, sessionId: checkout.id, token: "pending", expiresAt: new Date(Date.now() + 3600000) });
    event = { type: "checkout.session.completed", data: { object: checkout } };
    expect(await billing.handleStripeWebhook(Buffer.from("fixture"), "valid-test-signature")).toEqual({ received: true });
    expect(pending.size).toBe(0);
    expect(await billing.handleStripeWebhook(Buffer.from("fixture"), "valid-test-signature")).toEqual({ received: true });
    expect(mocked.database.user.updateMany).toHaveBeenCalledTimes(2);
    expect(users.get(accountId)?.premiumPurchasedAt).toBeInstanceOf(Date);
    checkout.customer = "cus_wrong_owner";
    await expect(billing.handleStripeWebhook(Buffer.from("fixture"), "valid-test-signature")).rejects.toMatchObject({ statusCode: 400, code: "CHECKOUT_OWNER_MISMATCH" });
  });

  it("requires the original browser secret when attaching a legacy checkout to a new account", async () => {
    users.set(accountId, { ...account(), stripeCustomerId: null });
    checkout = { ...checkout, mode: "subscription", subscription: "sub_test", metadata: { kind: "premium", accessHash: createHash("sha256").update("original-browser-token").digest("hex") } };
    await expect(billing.verifyPremiumCheckout({ sessionId: checkout.id }, account(), "other-browser")).rejects.toMatchObject({ code: "CHECKOUT_BROWSER_REQUIRED" });
    expect(await billing.verifyPremiumCheckout({ sessionId: checkout.id }, account(), "original-browser-token")).toMatchObject({ active: true });
    expect(users.get(accountId)?.stripeCustomerId).toBe("cus_test");
  });

  it("restores a signed legacy subscription to one account without replacing an existing billing owner", async () => {
    users.set(accountId, { ...account(), stripeCustomerId: null });
    expect(await billing.restoreLegacyPremium(account(), signedLegacyCookie())).toMatchObject({ active: true });
    const other = { id: "user-b", email: "other@example.com", stripeCustomerId: null };
    users.set(other.id, other);
    await expect(billing.restoreLegacyPremium(other, signedLegacyCookie())).rejects.toMatchObject({ code: "BILLING_ALREADY_LINKED" });
    users.set(accountId, { ...account(), stripeCustomerId: "cus_existing_different" });
    await expect(billing.restoreLegacyPremium(account(), signedLegacyCookie())).rejects.toMatchObject({ code: "BILLING_ALREADY_LINKED" });
    await expect(billing.restoreLegacyPremium(account(), signedLegacyCookie() + "tampered")).rejects.toMatchObject({ code: "PREMIUM_REQUIRED" });
  });
});
