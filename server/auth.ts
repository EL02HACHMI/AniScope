import type { FastifyInstance, FastifyReply, FastifyRequest } from "fastify";
import { compare, hash } from "bcryptjs";
import { createHmac, randomBytes } from "node:crypto";
import { z } from "zod";
import { env } from "./config.js";
import { requireDatabase } from "./db.js";
import { AppError } from "./lib.js";

const credentials = z.object({
  email: z.string().trim().email().max(254).transform((value) => value.toLowerCase()),
  password: z.string().min(12).max(72).refine(
    (value) => Buffer.byteLength(value, "utf8") <= 72,
    "Maximum 72 octets pour ce mot de passe.",
  ),
});
const registration = credentials.extend({ name: z.string().trim().min(2).max(50) });
const sessionDuration = 7 * 86400000;
const cookieOptions = {
  path: "/api/v1",
  httpOnly: true,
  sameSite: "lax" as const,
  secure: env.NODE_ENV === "production",
};
const fallbackPasswordHash =
  "$2b$12$YrdBxFQssVQzYLsGmBIuA.eAd7H0XTQ1KxpVPc/mO1OVS2.E7Qg2.";
const tokenHash = (token: string) =>
  createHmac("sha256", env.SESSION_SECRET).update(token).digest("hex");
const validToken = (token?: string): token is string =>
  Boolean(token && /^[a-f0-9]{64}$/.test(token));

export function accountConfigured() {
  return env.AUTH_ENABLED;
}

export function requireAuthConfigured() {
  if (!accountConfigured())
    throw new AppError(503, "Premium accounts are temporarily unavailable.", "AUTH_DISABLED");
}

/** Optional authentication must not turn public catalogue browsing into a login wall. */
export async function optionalUser(req: FastifyRequest) {
  if (!accountConfigured() || !validToken(req.cookies.session)) return null;
  const session = await requireDatabase().session.findUnique({
    where: { id: tokenHash(req.cookies.session) },
    include: { user: true },
  });
  if (!session || session.expiresAt.getTime() <= Date.now()) return null;
  return session.user;
}

export async function currentUser(req: FastifyRequest) {
  requireAuthConfigured();
  const user = await optionalUser(req);
  if (!user) throw new AppError(401, "Connexion requise.", "UNAUTHENTICATED");
  return user;
}

async function signIn(req: FastifyRequest, reply: FastifyReply, userId: string) {
  const prisma = requireDatabase();
  const token = randomBytes(32).toString("hex");
  const expiresAt = new Date(Date.now() + sessionDuration);
  await prisma.session.create({
    data: { id: tokenHash(token), userId, expiresAt },
  });
  // Rotate an existing browser session instead of retaining an authenticated identifier.
  if (validToken(req.cookies.session))
    await prisma.session.deleteMany({ where: { id: tokenHash(req.cookies.session) } });
  reply.setCookie("session", token, {
    ...cookieOptions,
    expires: expiresAt,
    maxAge: sessionDuration / 1000,
  });
}

function publicUser(user: { id: string; name: string; email: string }) {
  return { id: user.id, name: user.name, email: user.email };
}

export async function authRoutes(app: FastifyInstance) {
  const configured = async (_req: FastifyRequest, reply: FastifyReply) => {
    reply.header("Cache-Control", "private, no-store");
    requireAuthConfigured();
  };
  app.post("/auth/register", {
    config: { rateLimit: { max: 5, timeWindow: "1 hour" } },
    preHandler: configured,
  }, async (req, reply) => {
    const input = registration.parse(req.body);
    let user;
    try {
      user = await requireDatabase().user.create({
        data: {
          email: input.email,
          name: input.name,
          passwordHash: await hash(input.password, 12),
        },
      });
    } catch (error) {
      if (typeof error === "object" && error && "code" in error && error.code === "P2002")
        throw new AppError(409, "Un compte ne peut pas être créé avec ces informations.", "ACCOUNT_UNAVAILABLE");
      throw error;
    }
    await signIn(req, reply, user.id);
    return reply.code(201).send(publicUser(user));
  });
  app.post("/auth/login", {
    config: { rateLimit: { max: 10, timeWindow: "15 minutes" } },
    preHandler: configured,
  }, async (req, reply) => {
    const input = credentials.parse(req.body);
    const user = await requireDatabase().user.findUnique({ where: { email: input.email } });
    const valid = await compare(input.password, user?.passwordHash || fallbackPasswordHash);
    if (!user || !valid)
      throw new AppError(401, "Identifiants incorrects.", "INVALID_CREDENTIALS");
    await signIn(req, reply, user.id);
    return publicUser(user);
  });
  app.get("/auth/me", {
    config: { rateLimit: { max: 60, timeWindow: "1 minute" } },
    preHandler: configured,
  }, async (req) => {
    const user = await currentUser(req);
    return {
      ...publicUser(user),
      admin: env.ADMIN_EMAILS.split(",").map((email) => email.trim().toLowerCase()).includes(user.email),
    };
  });
  app.post("/auth/logout", {
    config: { rateLimit: { max: 20, timeWindow: "1 minute" } },
    preHandler: configured,
  }, async (req, reply) => {
    if (validToken(req.cookies.session))
      await requireDatabase().session.deleteMany({ where: { id: tokenHash(req.cookies.session) } });
    reply.clearCookie("session", cookieOptions);
    return { ok: true };
  });
}
