import type { FastifyInstance, FastifyRequest } from "fastify";
import { z } from "zod";
import { hash, compare } from "bcryptjs";
import { createHmac, randomBytes } from "node:crypto";
import { env } from "./config.js";
import { requireDatabase } from "./db.js";
import { AppError } from "./lib.js";
import { detail, parseId } from "./catalog.js";
import { invalidateAnalyses } from "./ai.js";
const credentials = z.object({
  email: z
    .string()
    .email()
    .max(254)
    .transform((x) => x.toLowerCase()),
  password: z
    .string()
    .min(12)
    .max(72)
    .refine(
      (value) => Buffer.byteLength(value, "utf8") <= 72,
      "Maximum 72 octets pour ce mot de passe.",
    ),
});
const reviewInput = z.object({
  animeId: z.string(),
  rating: z.number().int().min(1).max(10),
  text: z.string().trim().min(30).max(8000),
  viewingStatus: z.enum(["planned", "watching", "completed", "dropped"]),
});
const sidHash = (token: string) =>
  createHmac("sha256", env.SESSION_SECRET).update(token).digest("hex");
export async function currentUser(req: FastifyRequest) {
  const prisma = requireDatabase();
  const token = req.cookies.session;
  if (!token) throw new AppError(401, "Connexion requise.", "UNAUTHENTICATED");
  const session = await prisma.session.findUnique({
    where: { id: sidHash(token) },
    include: { user: true },
  });
  if (!session || session.expiresAt < new Date())
    throw new AppError(401, "Session expired.", "UNAUTHENTICATED");
  return session.user;
}
async function ensureAnime(id: string) {
  parseId(id);
  const db = requireDatabase();
  const found = await db.anime.findUnique({ where: { id } });
  if (found) return found;
  const a = await detail(id);
  return db.anime.upsert({
    where: { id },
    create: { id, title: a.title },
    update: { title: a.title },
  });
}
export async function communityRoutes(app: FastifyInstance) {
  app.post(
    "/auth/register",
    { config: { rateLimit: { max: 5, timeWindow: "1 hour" } } },
    async (req, reply) => {
      const prisma = requireDatabase();
      const input = credentials
        .extend({ name: z.string().trim().min(2).max(50) })
        .parse(req.body);
      const user = await prisma.user.create({
        data: {
          email: input.email,
          name: input.name,
          passwordHash: await hash(input.password, 12),
        },
      });
      reply.code(201);
      return { id: user.id, name: user.name };
    },
  );
  app.post(
    "/auth/login",
    { config: { rateLimit: { max: 10, timeWindow: "15 minutes" } } },
    async (req, reply) => {
      const prisma = requireDatabase();
      const input = credentials.parse(req.body);
      const user = await prisma.user.findUnique({
        where: { email: input.email },
      });
      const fallback =
        "$2b$12$YrdBxFQssVQzYLsGmBIuA.eAd7H0XTQ1KxpVPc/mO1OVS2.E7Qg2.";
      const valid = await compare(
        input.password,
        user?.passwordHash || fallback,
      );
      if (!user || !valid)
        throw new AppError(
          401,
          "Identifiants incorrects.",
          "INVALID_CREDENTIALS",
        );
      const token = randomBytes(32).toString("hex");
      const expiresAt = new Date(Date.now() + 7 * 86400000);
      await prisma.session.create({
        data: { id: sidHash(token), userId: user.id, expiresAt },
      });
      reply.setCookie("session", token, {
        path: "/api/v1",
        httpOnly: true,
        sameSite: "strict",
        secure: env.NODE_ENV === "production",
        expires: expiresAt,
      });
      return { id: user.id, name: user.name };
    },
  );
  app.post("/auth/logout", async (req, reply) => {
    const prisma = requireDatabase();
    if (req.cookies.session)
      await prisma.session.deleteMany({
        where: { id: sidHash(req.cookies.session) },
      });
    reply.clearCookie("session", { path: "/api/v1" });
    return { ok: true };
  });
  app.get("/auth/me", async (req) => {
    const u = await currentUser(req);
    return {
      id: u.id,
      name: u.name,
      email: u.email,
      admin: env.ADMIN_EMAILS.split(",").includes(u.email),
    };
  });
  app.delete("/auth/me", async (req, reply) => {
    const u = await currentUser(req);
    const input = z.object({ password: z.string() }).parse(req.body);
    if (!(await compare(input.password, u.passwordHash)))
      throw new AppError(403, "Mot de passe incorrect.");
    const affected = await requireDatabase().userReview.findMany({
      where: { userId: u.id },
      select: { animeId: true },
    });
    await invalidateAnalyses(affected.map((r) => r.animeId));
    await requireDatabase().user.delete({ where: { id: u.id } });
    reply.clearCookie("session", { path: "/api/v1" });
    return { ok: true };
  });
  app.get("/watchlist", async (req) => {
    const u = await currentUser(req);
    return requireDatabase().watchlistItem.findMany({
      where: { userId: u.id },
      include: { anime: true },
      orderBy: { createdAt: "desc" },
      take: 200,
    });
  });
  app.put("/watchlist/:id", async (req) => {
    const u = await currentUser(req);
    const id = (req.params as { id: string }).id;
    await ensureAnime(id);
    return requireDatabase().watchlistItem.upsert({
      where: { userId_animeId: { userId: u.id, animeId: id } },
      create: { userId: u.id, animeId: id },
      update: {},
    });
  });
  app.delete("/watchlist/:id", async (req) => {
    const u = await currentUser(req);
    const id = (req.params as { id: string }).id;
    parseId(id);
    await requireDatabase().watchlistItem.deleteMany({
      where: { userId: u.id, animeId: id },
    });
    return { ok: true };
  });
  app.get("/preferences", async (req) => {
    const u = await currentUser(req);
    return (
      (await requireDatabase().userPreferences.findUnique({
        where: { userId: u.id },
      })) || { genres: [] }
    );
  });
  app.put("/preferences", async (req) => {
    const u = await currentUser(req);
    const { genres } = z
      .object({ genres: z.array(z.string().min(1).max(50)).max(20) })
      .parse(req.body);
    return requireDatabase().userPreferences.upsert({
      where: { userId: u.id },
      create: { userId: u.id, genres },
      update: { genres },
    });
  });
  app.get("/community/reviews/mine", async (req) => {
    const u = await currentUser(req);
    return requireDatabase().userReview.findMany({
      where: { userId: u.id },
      include: { anime: true },
      take: 100,
      orderBy: { updatedAt: "desc" },
    });
  });
  app.post(
    "/community/reviews",
    { config: { rateLimit: { max: 6, timeWindow: "1 hour" } } },
    async (req, reply) => {
      const u = await currentUser(req);
      const input = reviewInput.parse(req.body);
      await ensureAnime(input.animeId);
      reply.code(201);
      return requireDatabase().userReview.create({
        data: { ...input, userId: u.id },
      });
    },
  );
  app.put("/community/reviews/:id", async (req) => {
    const u = await currentUser(req);
    const input = reviewInput.omit({ animeId: true }).parse(req.body);
    const id = (req.params as { id: string }).id;
    const result = await requireDatabase().userReview.updateMany({
      where: { id, userId: u.id },
      data: input,
    });
    if (!result.count) throw new AppError(404, "Avis introuvable.");
    return { ok: true };
  });
  app.delete("/community/reviews/:id", async (req) => {
    const u = await currentUser(req);
    const id = (req.params as { id: string }).id;
    const previous = await requireDatabase().userReview.findFirst({
      where: { id, userId: u.id },
    });
    if (previous) await invalidateAnalyses([previous.animeId]);
    const result = await requireDatabase().userReview.deleteMany({
      where: { id, userId: u.id },
    });
    if (!result.count) throw new AppError(404, "Avis introuvable.");
    return { ok: true };
  });
  app.post(
    "/community/reviews/:id/report",
    { config: { rateLimit: { max: 10, timeWindow: "1 hour" } } },
    async (req) => {
      const u = await currentUser(req);
      const { reason } = z
        .object({ reason: z.string().trim().min(10).max(1000) })
        .parse(req.body);
      const reviewId = (req.params as { id: string }).id;
      return requireDatabase().reviewReport.upsert({
        where: { reviewId_userId: { reviewId, userId: u.id } },
        create: { reviewId, userId: u.id, reason },
        update: { reason, resolved: false },
      });
    },
  );
  const admin = async (req: FastifyRequest) => {
    const u = await currentUser(req);
    if (!env.ADMIN_EMAILS.split(",").includes(u.email))
      throw new AppError(403, "Moderator access required.", "FORBIDDEN");
    return u;
  };
  app.get("/moderation/reports", async (req) => {
    await admin(req);
    return requireDatabase().reviewReport.findMany({
      where: { resolved: false },
      include: { review: { include: { user: { select: { name: true } } } } },
      take: 100,
      orderBy: { createdAt: "asc" },
    });
  });
  app.put("/moderation/reviews/:id", async (req) => {
    await admin(req);
    const { hidden } = z.object({ hidden: z.boolean() }).parse(req.body);
    const id = (req.params as { id: string }).id;
    await requireDatabase().$transaction([
      requireDatabase().userReview.update({ where: { id }, data: { hidden } }),
      requireDatabase().reviewReport.updateMany({
        where: { reviewId: id },
        data: { resolved: true },
      }),
    ]);
    return { ok: true };
  });
}
