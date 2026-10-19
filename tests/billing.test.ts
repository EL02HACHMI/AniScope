import { describe, it, expect, vi, beforeEach, afterEach } from "vitest";

const created: Record<string, any>[] = [];

vi.mock("stripe", () => ({
  default: class FakeStripe {
    checkout = {
      sessions: {
        create: async (params: Record<string, unknown>) => {
          created.push(params);
          return { id: "cs_test_123", url: "https://checkout.stripe.com/pay/cs_test_123" };
        },
      },
    };
    webhooks = { constructEvent: () => ({ type: "noop" }) };
  },
}));

describe("Stripe billing with configured keys (mocked SDK)", () => {
  let env: typeof import("../server/config").env;
  let billing: typeof import("../server/billing");

  beforeEach(async () => {
    vi.resetModules();
    created.length = 0;
    process.env.STRIPE_SECRET_KEY = "sk_test_fake_for_unit_tests";
    process.env.PUBLIC_URL = "https://aniworth.example";
    process.env.STRIPE_PREMIUM_PRICE_ID = "price_premium_monthly";
    process.env.STRIPE_DONATION_PRICE_2_ID = "price_don_2";
    process.env.STRIPE_DONATION_PRICE_5_ID = "price_don_5";
    process.env.STRIPE_DONATION_PRICE_10_ID = "price_don_10";
    process.env.STRIPE_WEBHOOK_SECRET = "whsec_test_fake";
    env = (await import("../server/config")).env;
    billing = await import("../server/billing");
  });

  afterEach(() => {
    for (const key of [
      "STRIPE_SECRET_KEY", "PUBLIC_URL", "STRIPE_PREMIUM_PRICE_ID",
      "STRIPE_DONATION_PRICE_2_ID", "STRIPE_DONATION_PRICE_5_ID",
      "STRIPE_DONATION_PRICE_10_ID", "STRIPE_WEBHOOK_SECRET",
    ]) delete process.env[key];
  });

  it("reports the full Stripe configuration as enabled", () => {
    expect(env.STRIPE_SECRET_KEY).toBe("sk_test_fake_for_unit_tests");
    expect(billing.stripeConfigured()).toBe(true);
  });

  it("creates a subscription checkout that returns to /premium", async () => {
    const session = await billing.createSubscriptionSession({ language: "en" });
    expect(session.id).toBe("cs_test_123");
    expect(session.url).toContain("checkout.stripe.com");
    const params = created[0];
    expect(params.mode).toBe("subscription");
    expect(params.line_items).toEqual([{ price: "price_premium_monthly", quantity: 1 }]);
    expect(String(params.success_url)).toBe("https://aniworth.example/premium?stripe=success");
    expect(String(params.cancel_url)).toBe("https://aniworth.example/premium?stripe=cancel");
    expect(params.metadata).toEqual({ kind: "premium" });
  });

  it("creates donation checkouts that return to /support", async () => {
    await billing.createDonationSession({ amount: "5" });
    const params = created[0];
    expect(params.mode).toBe("payment");
    expect(params.line_items).toEqual([{ price: "price_don_5", quantity: 1 }]);
    expect(String(params.success_url)).toContain("/support?stripe=success");
  });

  it("rejects malformed donation amounts instead of fabricating a session", async () => {
    await expect(billing.createDonationSession({ amount: "999" })).rejects.toThrow();
    await expect(billing.createDonationSession({})).rejects.toThrow();
    expect(created).toHaveLength(0);
  });

  it("fails the webhook honestly when the signature is missing", async () => {
    await expect(
      billing.handleStripeWebhook(Buffer.from("{}"), undefined),
    ).rejects.toMatchObject({ code: "STRIPE_SIGNATURE_MISSING", statusCode: 400 });
  });

  it("refuses a missing premium price with a stable error code", async () => {
    delete process.env.STRIPE_PREMIUM_PRICE_ID;
    vi.resetModules();
    env = (await import("../server/config")).env;
    billing = await import("../server/billing");
    await expect(
      billing.createSubscriptionSession({ language: "en" }),
    ).rejects.toMatchObject({ code: "STRIPE_PRICE_NOT_CONFIGURED", statusCode: 503 });
  });
});
