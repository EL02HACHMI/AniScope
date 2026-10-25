import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { db } from "../server/db";
import { env } from "../server/config";
import { buildApp } from "../server/app";

// PostgreSQL/session persistence is real; every Stripe call is an explicit fake.
const stripe = vi.hoisted(() => ({
  sessions: new Map<string, any>(),
  idempotency: new Map<string, any>(),
  subscriptions: new Map<string, any>(),
  paymentIntents: new Map<string, any>(),
  portals: [] as string[],
  outage: false,
}));
vi.mock("stripe", () => ({ default: class {
  customers = { create: async (params: any) => ({ id: `cus_${params.metadata.aniworthUserId}` }) };
  checkout = { sessions: {
    create: async (params: any, options: any) => {
      if (stripe.idempotency.has(options.idempotencyKey)) return stripe.idempotency.get(options.idempotencyKey);
      const id = `cs_test_${stripe.sessions.size + 1}`;
      const session = { ...params, id, url: `https://checkout.stripe.com/test/${id}`, status: "open", payment_status: "unpaid" };
      stripe.sessions.set(id, session); stripe.idempotency.set(options.idempotencyKey, session); return session;
    },
    retrieve: async (id: string) => stripe.sessions.get(id),
  } };
  subscriptions = {
    list: async ({ customer }: any) => {
      if (stripe.outage) throw new Error("simulated Stripe outage");
      return { data: [...stripe.subscriptions.values()].filter((s) => s.customer === customer), has_more: false };
    },
    retrieve: async (id: string) => stripe.subscriptions.get(id),
  };
  paymentIntents = { retrieve: async (id: string) => stripe.paymentIntents.get(id) };
  billingPortal = { sessions: { create: async ({ customer }: any) => {
    stripe.portals.push(customer); return { url: "https://billing.stripe.com/test" };
  } } };
  webhooks = { constructEvent: (payload: Buffer, signature: string) => {
    if (signature !== "valid-test-signature") throw new Error("bad signature");
    return JSON.parse(payload.toString());
  } };
} }));

describe.skipIf(!process.env.TEST_DATABASE_URL)("Premium accounts: real PostgreSQL, simulated Stripe", () => {
  let app: Awaited<ReturnType<typeof buildApp>>;
  const saved = { ...env };
  const stamp = Date.now();
  const emailA = `premium-a-${stamp}@example.invalid`, emailB = `premium-b-${stamp}@example.invalid`;
  const password = "premium-test-password-long";
  let cookieA = "", cookieB = "", userA = "", sessionId = "", customer = "";
  const headers = (cookie = "") => ({ origin: env.CORS_ORIGIN, cookie });
  const cookieOf = (response: { headers: Record<string, any> }) => String(response.headers["set-cookie"]).split(";")[0];
  beforeAll(async () => {
    Object.assign(env, { AUTH_ENABLED: true, CATALOG_ONLY: true, SESSION_SECRET: "test-session-secret-with-at-least-32-characters", STRIPE_SECRET_KEY: "sk_test_mocked_database_flow", STRIPE_PREMIUM_PRICE_ID: "price_premium_test", STRIPE_WEBHOOK_SECRET: "whsec_mocked_database_flow" });
    app = await buildApp();
  });
  afterAll(async () => {
    await app?.close();
    await db.user.deleteMany({ where: { email: { in: [emailA, emailB] } } });
    Object.assign(env, saved);
  });
  it("registers and authenticates in catalogue-only mode without enabling favourites", async () => {
    for (const [email, name] of [[emailA, "Premium A"], [emailB, "Premium B"]]) {
      const res = await app.inject({ method: "POST", url: "/api/v1/auth/register", headers: headers(), payload: { email, name, password } });
      expect(res.statusCode).toBe(201);
      expect(String(res.headers["set-cookie"])).toContain("HttpOnly");
      expect(String(res.headers["set-cookie"])).toContain("SameSite=Lax");
      if (email === emailA) { cookieA = cookieOf(res); userA = res.json().id; } else cookieB = cookieOf(res);
    }
    expect((await app.inject({ url: "/api/v1/auth/me", headers: headers(cookieA) })).json().email).toBe(emailA);
    expect((await app.inject("/api/v1/config")).json().authEnabled).toBe(true);
    expect((await app.inject("/api/v1/watchlist")).statusCode).toBe(410);
    const anonymous = await app.inject({ method: "POST", url: "/api/v1/billing/subscription-session", headers: headers(), payload: {} });
    expect(anonymous.statusCode).toBe(401);
  });
  it("persists one customer/pending checkout and reuses simultaneous checkout attempts", async () => {
    const replies = await Promise.all([1, 2].map(() => app.inject({ method: "POST", url: "/api/v1/billing/subscription-session", headers: headers(cookieA), payload: {} })));
    expect(replies.map((r) => r.statusCode)).toEqual([200, 200]);
    expect(replies[0].json().url).toBe(replies[1].json().url);
    expect(stripe.sessions.size).toBe(1);
    const pending = await db.billingCheckout.findUniqueOrThrow({ where: { userId: userA } });
    sessionId = pending.sessionId!;
    customer = (await db.user.findUniqueOrThrow({ where: { id: userA } })).stripeCustomerId!;
    const session = stripe.sessions.get(sessionId);
    expect(session.client_reference_id).toBe(userA);
    expect(session.customer).toBe(customer);
    expect(session.metadata.aniworthUserId).toBe(userA);
  });
  it("rejects another account's return and provisions through repeated webhooks without browser return", async () => {
    const session = stripe.sessions.get(sessionId);
    Object.assign(session, { status: "complete", payment_status: "paid", payment_intent: "pi_db_test" });
    stripe.paymentIntents.set("pi_db_test", {
      id: "pi_db_test",
      status: "succeeded",
      latest_charge: { amount: 500, amount_refunded: 0 },
    });
    const foreign = await app.inject({ method: "POST", url: "/api/v1/billing/verify", headers: headers(cookieB), payload: { sessionId } });
    expect(foreign.statusCode).toBe(403);
    const payload = { id: "evt_replay_test", type: "checkout.session.completed", data: { object: session } };
    const invalid = await app.inject({ method: "POST", url: "/api/v1/billing/webhook", headers: { "stripe-signature": "invalid", "content-type": "application/json" }, payload });
    expect(invalid.statusCode).toBe(400);
    for (let i = 0; i < 2; i++) {
      const webhook = await app.inject({ method: "POST", url: "/api/v1/billing/webhook", headers: { "stripe-signature": "valid-test-signature", "content-type": "application/json" }, payload });
      expect(webhook.statusCode).toBe(200);
    }
    expect(await db.billingCheckout.findUnique({ where: { userId: userA } })).toBeNull();
    expect((await app.inject({ url: "/api/v1/billing/access", headers: headers(cookieA) })).json().active).toBe(true);
    expect((await app.inject({ url: "/api/v1/billing/access", headers: headers(cookieB) })).json().active).toBe(false);
  });
  it("keeps one-time Premium across logins and revokes it after a refund", async () => {
    const login = await app.inject({ method: "POST", url: "/api/v1/auth/login", headers: headers(), payload: { email: emailA, password } });
    const otherDevice = cookieOf(login);
    const access = await app.inject({ url: "/api/v1/billing/access", headers: headers(otherDevice) });
    expect(access.json().active).toBe(true);
    expect(access.headers["cache-control"]).toBe("private, no-store");
    const duplicate = await app.inject({ method: "POST", url: "/api/v1/billing/subscription-session", headers: headers(otherDevice), payload: {} });
    expect(duplicate.statusCode).toBe(409);
    stripe.paymentIntents.get("pi_db_test").latest_charge.amount_refunded = 500;
    const refund = await app.inject({
      method: "POST", url: "/api/v1/billing/webhook",
      headers: { "stripe-signature": "valid-test-signature", "content-type": "application/json" },
      payload: { id: "evt_refund_test", type: "charge.refunded", data: { object: { payment_intent: "pi_db_test", amount: 500, amount_refunded: 500 } } },
    });
    expect(refund.statusCode).toBe(200);
    expect((await app.inject({ url: "/api/v1/billing/access", headers: headers(otherDevice) })).json().active).toBe(false);
    // A delayed/retried historical checkout event cannot reactivate a refunded purchase.
    const replay = await app.inject({
      method: "POST", url: "/api/v1/billing/webhook",
      headers: { "stripe-signature": "valid-test-signature", "content-type": "application/json" },
      payload: { id: "evt_replay_after_refund", type: "checkout.session.completed", data: { object: stripe.sessions.get(sessionId) } },
    });
    expect(replay.statusCode).toBe(403);
    expect((await app.inject({ url: "/api/v1/billing/access", headers: headers(otherDevice) })).json().active).toBe(false);
    expect(await db.billingCheckout.findUnique({ where: { userId: userA } })).toBeNull();
    expect((await app.inject({ method: "POST", url: "/api/v1/billing/portal", headers: headers(otherDevice), payload: {} })).statusCode).toBe(200);
    expect(stripe.portals).toEqual([customer]);
    expect((await app.inject({ method: "POST", url: "/api/v1/auth/logout", headers: headers(otherDevice), payload: {} })).statusCode).toBe(200);
    expect((await app.inject({ url: "/api/v1/auth/me", headers: headers(otherDevice) })).statusCode).toBe(401);
  });
});
