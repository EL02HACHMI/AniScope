import Fastify from "fastify";
import cookie from "@fastify/cookie";
import rateLimit from "@fastify/rate-limit";
import { compare, hash } from "bcryptjs";
import { createHmac } from "node:crypto";
import { afterAll, afterEach, beforeAll, beforeEach, describe, expect, it, vi } from "vitest";
import { ZodError } from "zod";

const mocked = vi.hoisted(() => ({
  database: {
    user: { create: vi.fn(), findUnique: vi.fn() },
    session: { create: vi.fn(), findUnique: vi.fn(), deleteMany: vi.fn() },
  },
}));
vi.mock("../server/db", () => ({ requireDatabase: () => mocked.database }));

import { authRoutes, optionalUser } from "../server/auth";
import { env } from "../server/config";
import { AppError } from "../server/lib";

const original = { enabled: env.AUTH_ENABLED, secret: env.SESSION_SECRET };
const password = "test-long-password-123";
const user = { id: "user-a", name: "Premium Reader", email: "reader@example.com", passwordHash: "" };
let sessions: Map<string, { id: string; userId: string; expiresAt: Date }>;
let app: Awaited<ReturnType<typeof createApp>> | undefined;

async function createApp() {
  const instance = Fastify();
  await instance.register(cookie);
  await instance.register(rateLimit, { max: 1000 });
  instance.setErrorHandler((error, _req, reply) => {
    if (error instanceof ZodError)
      return reply.code(400).send({ error: { code: "INVALID_INPUT" } });
    if (error instanceof AppError)
      return reply.code(error.statusCode).send({ error: { code: error.code } });
    return reply.send(error);
  });
  await instance.register(authRoutes, { prefix: "/api/v1" });
  instance.get("/optional", async (req) => ({ authenticated: Boolean(await optionalUser(req)) }));
  await instance.ready();
  return instance;
}
const requestCookie = (response: { headers: Record<string, unknown> }) =>
  String(response.headers["set-cookie"]).split(";")[0];

describe("Premium authentication with a mocked database (no external requests)", () => {
  beforeAll(async () => { user.passwordHash = await hash(password, 12); });
  beforeEach(() => {
    env.AUTH_ENABLED = true;
    env.SESSION_SECRET = "test-authentication-secret-at-least-32-characters";
    sessions = new Map();
    vi.resetAllMocks();
    mocked.database.user.create.mockImplementation(async ({ data }) => ({ id: user.id, ...data }));
    mocked.database.user.findUnique.mockImplementation(async ({ where }) =>
      where.email === user.email ? user : null);
    mocked.database.session.create.mockImplementation(async ({ data }) => {
      sessions.set(data.id, data);
      return data;
    });
    mocked.database.session.findUnique.mockImplementation(async ({ where }) => {
      const value = sessions.get(where.id);
      return value ? { ...value, user } : null;
    });
    mocked.database.session.deleteMany.mockImplementation(async ({ where }) => ({ count: Number(sessions.delete(where.id)) }));
  });
  afterEach(async () => { await app?.close(); app = undefined; });
  afterAll(() => { env.AUTH_ENABLED = original.enabled; env.SESSION_SECRET = original.secret; });

  it("normalizes email, hashes the password and signs in immediately after registration", async () => {
    app = await createApp();
    const response = await app.inject({
      method: "POST", url: "/api/v1/auth/register",
      payload: { name: " Premium Reader ", email: " Reader@EXAMPLE.COM ", password },
    });
    expect(response.statusCode).toBe(201);
    expect(response.json()).toEqual({ id: user.id, name: user.name, email: user.email });
    const created = mocked.database.user.create.mock.calls[0][0].data;
    expect(created.passwordHash).not.toBe(password);
    expect(await compare(password, created.passwordHash)).toBe(true);
    const setCookie = String(response.headers["set-cookie"]);
    expect(setCookie).toContain("HttpOnly");
    expect(setCookie).toContain("SameSite=Lax");
    expect(setCookie).toContain("Path=/api/v1");
    expect(setCookie).toContain("Max-Age=604800");
    expect(response.headers["cache-control"]).toBe("private, no-store");
    const token = requestCookie(response).split("=")[1];
    expect(token).toMatch(/^[a-f0-9]{64}$/);
    expect([...sessions.keys()]).toEqual([createHmac("sha256", env.SESSION_SECRET).update(token).digest("hex")]);
    const me = await app.inject({ url: "/api/v1/auth/me", headers: { cookie: requestCookie(response) } });
    expect(me.statusCode).toBe(200);
    expect(me.json()).not.toHaveProperty("passwordHash");
    expect(me.json()).not.toHaveProperty("stripeCustomerId");
  });

  it("rotates a logged-in browser session and revokes it on logout", async () => {
    app = await createApp();
    const login = async (sessionCookie = "") => app!.inject({
      method: "POST", url: "/api/v1/auth/login", headers: { cookie: sessionCookie },
      payload: { email: user.email.toUpperCase(), password },
    });
    const first = await login();
    const second = await login(requestCookie(first));
    expect(first.statusCode).toBe(200);
    expect(second.statusCode).toBe(200);
    expect(requestCookie(first)).not.toBe(requestCookie(second));
    expect(sessions.size).toBe(1);
    expect((await app.inject({ url: "/api/v1/auth/me", headers: { cookie: requestCookie(first) } })).statusCode).toBe(401);
    const logout = await app.inject({ method: "POST", url: "/api/v1/auth/logout", headers: { cookie: requestCookie(second) } });
    expect(logout.statusCode).toBe(200);
    expect(String(logout.headers["set-cookie"])).toContain("session=;");
    expect(sessions.size).toBe(0);
    expect((await app.inject({ url: "/api/v1/auth/me", headers: { cookie: requestCookie(second) } })).statusCode).toBe(401);
  });

  it("gives the same generic error for an unknown email and incorrect password", async () => {
    app = await createApp();
    for (const email of [user.email, "unknown@example.com"]) {
      const response = await app.inject({ method: "POST", url: "/api/v1/auth/login", payload: { email, password: "wrong-password-long" } });
      expect(response.statusCode).toBe(401);
      expect(response.json()).toEqual({ error: { code: "INVALID_CREDENTIALS" } });
    }
    expect(mocked.database.session.create).not.toHaveBeenCalled();
  });

  it("rejects short passwords and passwords exceeding bcrypt's UTF-8 byte limit", async () => {
    app = await createApp();
    for (const value of ["short", "é".repeat(37), "a".repeat(73)]) {
      const response = await app.inject({ method: "POST", url: "/api/v1/auth/register", payload: { name: user.name, email: user.email, password: value } });
      expect(response.statusCode).toBe(400);
    }
    expect(mocked.database.user.create).not.toHaveBeenCalled();
  });

  it("maps a duplicate account to a controlled conflict without exposing database details", async () => {
    app = await createApp();
    mocked.database.user.create.mockRejectedValue({ code: "P2002", meta: { secret: "private" } });
    const response = await app.inject({ method: "POST", url: "/api/v1/auth/register", payload: { name: user.name, email: user.email, password } });
    expect(response.statusCode).toBe(409);
    expect(response.json()).toEqual({ error: { code: "ACCOUNT_UNAVAILABLE" } });
    expect(mocked.database.session.create).not.toHaveBeenCalled();
  });

  it("treats malformed, missing, expired and revoked sessions as unauthenticated", async () => {
    app = await createApp();
    const token = "a".repeat(64);
    sessions.set(createHmac("sha256", env.SESSION_SECRET).update(token).digest("hex"), {
      id: "expired", userId: user.id, expiresAt: new Date(Date.now() - 1),
    });
    for (const value of ["", "session=not-a-session", `session=${token}`, `session=${"b".repeat(64)}`]) {
      expect((await app.inject({ url: "/api/v1/auth/me", headers: { cookie: value } })).statusCode).toBe(401);
      expect((await app.inject({ url: "/optional", headers: { cookie: value } })).json()).toEqual({ authenticated: false });
    }
  });

  it("fails closed when accounts are disabled while optional public browsing remains available", async () => {
    app = await createApp();
    env.AUTH_ENABLED = false;
    const response = await app.inject("/api/v1/auth/me");
    expect(response.statusCode).toBe(503);
    expect(response.json()).toEqual({ error: { code: "AUTH_DISABLED" } });
    expect((await app.inject("/optional")).json()).toEqual({ authenticated: false });
    expect(mocked.database.session.findUnique).not.toHaveBeenCalled();
  });

  it("rate limits repeated failed login attempts", async () => {
    app = await createApp();
    for (let attempt = 0; attempt < 10; attempt++)
      await app.inject({ method: "POST", url: "/api/v1/auth/login", payload: {} });
    const response = await app.inject({ method: "POST", url: "/api/v1/auth/login", payload: {} });
    expect(response.statusCode).toBe(429);
  });
});
