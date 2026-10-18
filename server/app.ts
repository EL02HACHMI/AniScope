import { estimateAffinity } from "./affinity.js";
import { analyzeEditorial } from "./editorial.js";
import { editorialRequestSchema } from "../src/shared/editorial.js";
import { localizedContent, translationConfigured } from "./translation.js";
import { rememberAnime } from "./seo-index.js";
import { affinityRequestSchema } from "../src/shared/affinity.js";
import { recommendations } from "./recommendations.js";
import { communityDiscovery } from "./discovery.js";
import Fastify from "fastify";
import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import rawBody from "fastify-raw-body";
import swagger from "@fastify/swagger";
import swaggerUI from "@fastify/swagger-ui";
import { z, ZodError } from "zod";
import { env } from "./config.js";
import { AppError } from "./lib.js";
import { providers, search, detail, parseId } from "./catalog.js";
import { db } from "./db.js";
import { communityRoutes } from "./community.js";
import { communityReview } from "../src/providers/community/index.js";
import { deduplicate, statistics } from "../src/shared/analytics.js";
import { analyze, aiConfigured, classifyCompleted } from "./ai.js";
import { searchFromMemory } from "./memory-search.js";
import { memorySearchRequestSchema } from "../src/shared/memory-search.js";
import { watchGuideRequestSchema } from "../src/shared/watch-guide.js";
import { rouletteRequestSchema } from "../src/shared/roulette.js";
import { rouletteSelection } from "./roulette.js";
import { buildWatchGuide } from "./watch-guide.js";
import type { Review } from "../src/shared/types.js";
import { balancedReviews } from "../src/shared/review-filter.js";
import {
  createDonationSession,
  createSubscriptionSession,
  handleStripeWebhook,
  stripeConfigured,
} from "./billing.js";
export const searchSchema = z.object({
  q: z.string().trim().max(100).optional(),
  page: z.coerce.number().int().min(1).max(100).default(1),
  limit: z.coerce.number().int().min(1).max(24).default(18),
  sort: z.enum(["popular", "score", "title"]).default("popular"),
  genre: z.string().max(50).optional(),
  year: z.coerce.number().int().min(1900).max(2100).optional(),
  format: z
    .enum(["TV", "MOVIE", "OVA", "ONA", "SPECIAL", "TV_SHORT", "MUSIC"])
    .optional(),
});
const pageSchema = z.coerce.number().int().min(1).max(100).default(1);
export async function reviewPage(key: string, page: number) {
  const { provider, id } = parseId(key);
  const warnings: string[] = [];
  let external: { items: Review[]; hasNextPage: boolean } = {
    items: [],
    hasNextPage: false,
  };
  try {
    external = await provider.reviews(id, page);
  } catch (e) {
    warnings.push(
      e instanceof Error ? e.message : "Avis externes indisponibles.",
    );
  }
  let community: Review[] = [];
  let communityNext = false;
  if (env.AUTH_ENABLED && !env.CATALOG_ONLY) {
    const rows = await db.userReview.findMany({
      where: { animeId: key, hidden: false },
      include: { user: { select: { name: true } } },
      orderBy: { createdAt: "desc" },
      skip: (page - 1) * 20,
      take: 21,
    });
    communityNext = rows.length > 20;
    community = rows.slice(0, 20).map(communityReview);
  }
  return {
    items: classifyCompleted(
      key,
      deduplicate([...external.items, ...community]),
    ).sort((a, b) => (b.publishedAt || "").localeCompare(a.publishedAt || "")),
    hasNextPage: external.hasNextPage || communityNext,
    page,
    warnings,
    coverage:
      "Échantillon paginé. Les avis MyAnimeList ne sont pas exposés par l’API officielle. Le statut de visionnage communautaire est autodéclaré.",
  };
}
export async function buildApp() {
  const app = Fastify({
    logger:
      env.NODE_ENV !== "test"
        ? {
            redact: [
              "req.headers.cookie",
              "req.headers.authorization",
              "res.headers.set-cookie",
            ],
            level: "info",
          }
        : false,
    bodyLimit: 24 * 1024,
    trustProxy: false,
  });
  await app.register(cookie);
  await app.register(rawBody, { field: "rawBody", global: false, runFirst: true });
  const allowedOrigins = [env.CORS_ORIGIN];
  // Vite binds to 127.0.0.1; support both loopback names in development only.
  const configuredOrigin = new URL(env.CORS_ORIGIN);
  if (
    env.NODE_ENV === "development" &&
    ["localhost", "127.0.0.1"].includes(configuredOrigin.hostname)
  ) {
    configuredOrigin.hostname =
      configuredOrigin.hostname === "localhost" ? "127.0.0.1" : "localhost";
    allowedOrigins.push(configuredOrigin.origin);
  }
  await app.register(cors, { origin: allowedOrigins, credentials: true });
  await app.register(helmet, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: [
          "'self'",
          "https://www.googletagmanager.com",
          "'sha256-dwXUMTZFILBc1TmVK/Gg3mPAH9vBDqhDQ2Y7SG31cYE='",
        ],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", "https:", "data:"],
        connectSrc: [
          "'self'",
          "https://www.google-analytics.com",
          "https://www.googletagmanager.com",
        ],
        objectSrc: ["'none'"],
        frameAncestors: ["'none'"],
      },
    },
  });
  await app.register(rateLimit, { max: 100, timeWindow: "1 minute" });
  await app.register(swagger, {
    openapi: {
      info: {
        title: "AniWorth REST API",
        version: "1.0.0",
        description:
          "Données sourcées, échantillons explicites. Erreurs : {error:{code,message}}. Authentification par cookie HttpOnly ; Origin exact requis pour les écritures.",
      },
      components: {
        securitySchemes: {
          session: { type: "apiKey", in: "cookie", name: "session" },
        },
      },
    },
  });
  await app.register(swaggerUI, { routePrefix: "/api/docs" });
  app.addHook("onRequest", async (req) => {
    if (
      ["POST", "PUT", "DELETE", "PATCH"].includes(req.method) &&
      !req.url.startsWith("/api/v1/billing/webhook")
    ) {
      if (!req.headers.origin || !allowedOrigins.includes(req.headers.origin))
        throw new AppError(403, "Origine non autorisée.", "INVALID_ORIGIN");
      if (
        req.headers["content-type"] &&
        !req.headers["content-type"].startsWith("application/json")
      )
        throw new AppError(415, "JSON requis.");
    }
  });
  app.setErrorHandler((error: any, _req, reply) => {
    if (error instanceof ZodError)
      return reply.code(400).send({
        error: {
          code: "INVALID_INPUT",
          message: "Paramètres invalides.",
          details: error.issues.map((x) => ({
            path: x.path,
            message: x.message,
          })),
        },
      });
    if ((error as any).code === "P2002")
      return reply.code(409).send({
        error: {
          code: "DUPLICATE",
          message: "Cet enregistrement existe déjà.",
        },
      });
    if ((error as any).code === "P2025" || (error as any).code === "P2003")
      return reply.code(404).send({
        error: { code: "NOT_FOUND", message: "Enregistrement introuvable." },
      });
    const status =
      error.statusCode && error.statusCode >= 400 ? error.statusCode : 500;
    if (status >= 500)
      app.log.error(
        { code: error instanceof AppError ? error.code : "INTERNAL" },
        "Request failed",
      );
    return reply.code(status).send({
      error: {
        code:
          status === 429
            ? "RATE_LIMIT"
            : error instanceof AppError
              ? error.code
              : "INTERNAL",
        message: status === 500 ? "Service indisponible." : error.message,
      },
    });
  });
  app.get("/health", async () => ({
    status: "ok",
    service: "aniscope",
    timestamp: new Date().toISOString(),
  }));
  app.get("/health/ready", async (_req, reply) => {
    if (env.DATABASE_URL && !env.CATALOG_ONLY) {
      try {
        await db.$queryRaw`SELECT 1`;
      } catch {
        return reply.code(503).send({ status: "database_unavailable" });
      }
    }
    return {
      status: "ready",
      database: env.CATALOG_ONLY
        ? "not_required"
        : env.DATABASE_URL
          ? "connected"
          : "not_configured",
    };
  });
  await app.register(
    async (api) => {
      api.addHook("onRequest", async (req) => {
        if (
          env.CATALOG_ONLY &&
          /^\/api\/v1\/(auth|watchlist|preferences|community|moderation)(?:\/|$)/.test(
            req.url.split("?")[0],
          )
        )
          throw new AppError(
            410,
            "Les comptes et favoris sont désactivés dans cette version.",
            "FEATURE_REMOVED",
          );
      });
      api.get("/config", async () => ({
        authEnabled: env.AUTH_ENABLED && !env.CATALOG_ONLY,
        aiEnabled: aiConfigured(),
        aiProvider: env.AI_PROVIDER,
        translationEnabled: translationConfigured(),
        stripeEnabled: stripeConfigured(),
        contactEmail: env.CONTACT_EMAIL,
        genres: (await providers
          .find((provider) => provider.status().enabled && provider.genres)
          ?.genres?.()
          .catch(() => undefined)) || [
          "Action",
          "Adventure",
          "Comedy",
          "Drama",
          "Fantasy",
          "Horror",
          "Mystery",
          "Romance",
          "Sci-Fi",
          "Slice of Life",
          "Sports",
          "Supernatural",
          "Thriller",
        ],
      }));
      api.post(
        "/billing/donation-session",
        { config: { rateLimit: { max: 10, timeWindow: "1 hour" } } },
        async (req, reply) => {
          const session = await createDonationSession(req.body);
          return reply.send({ url: session.url });
        },
      );
      api.post(
        "/billing/subscription-session",
        { config: { rateLimit: { max: 5, timeWindow: "1 hour" } } },
        async (req, reply) => {
          const session = await createSubscriptionSession(req.body);
          return reply.send({ url: session.url });
        },
      );
      api.post(
        "/billing/webhook",
        { config: { rawBody: true } },
        async (req, reply) => {
          const raw = (req as typeof req & { rawBody?: Buffer }).rawBody;
          if (!raw)
            throw new AppError(
              400,
              "Corps brut du webhook indisponible.",
              "STRIPE_RAW_BODY_MISSING",
            );
          return reply.send(
            await handleStripeWebhook(
              raw,
              typeof req.headers["stripe-signature"] === "string"
                ? req.headers["stripe-signature"]
                : undefined,
            ),
          );
        },
      );
      api.get("/providers/status", async () => ({
        providers: providers.map((p) => p.status()),
        community: {
          enabled: env.AUTH_ENABLED && !env.CATALOG_ONLY,
          reason:
            env.AUTH_ENABLED && !env.CATALOG_ONLY
              ? "PostgreSQL et comptes activés."
              : "PostgreSQL et authentification à configurer.",
        },
        ai: { enabled: aiConfigured() },
      }));
      if (!env.CATALOG_ONLY)
        api.get("/discover/community", async (req) =>
          communityDiscovery(
            z
              .enum(["controversial", "underrated"])
              .default("controversial")
              .parse((req.query as { mode?: string }).mode),
          ),
        );
      api.get(
        "/search",
        {
          schema: {
            querystring: {
              type: "object",
              properties: {
                q: { type: "string" },
                page: { type: "integer", minimum: 1, maximum: 100 },
                limit: { type: "integer", minimum: 1, maximum: 24 },
                sort: { type: "string", enum: ["popular", "score", "title"] },
                genre: { type: "string" },
                year: { type: "integer" },
                format: { type: "string" },
              },
            },
          },
        },
        async (req) => search(searchSchema.parse(req.query)),
      );
      api.get("/anime/:id", async (req) => {
        const anime = await detail((req.params as { id: string }).id);
        await rememberAnime(anime, ["en"]).catch(() =>
          app.log.warn(
            { code: "SEO_INDEX_UNAVAILABLE" },
            "Index SEO indisponible",
          ),
        );
        return anime;
      });
      api.get(
        "/anime/:id/localization",
        {
          config: { rateLimit: { max: 30, timeWindow: "1 hour" } },
        },
        async (req) => {
          const key = (req.params as { id: string }).id;
          const query = z
            .object({
              lang: z.enum(["fr", "en", "ar"]).default("fr"),
              page: pageSchema,
            })
            .parse(req.query);
          const [anime, reviews] = await Promise.all([
            detail(key),
            reviewPage(key, query.page),
          ]);
          const content = await localizedContent(
            anime,
            reviews.items,
            query.lang,
            true,
          );
          if (content.status === "translated" && query.page === 1)
            await rememberAnime(
              anime,
              [query.lang],
              content.translatedAt,
            ).catch(() =>
              app.log.warn(
                { code: "SEO_INDEX_UNAVAILABLE" },
                "Index SEO indisponible",
              ),
            );
          return content;
        },
      );
      api.get("/anime/:id/scores", async (req) => ({
        items: (await detail((req.params as { id: string }).id)).scores,
      }));
      api.get("/anime/:id/reviews", async (req) => {
        const query = z
          .object({
            page: pageSchema,
            sentiment: z
              .enum(["all", "positive", "mixed", "negative", "unclassified"])
              .default("all"),
            sort: z.enum(["recent", "highest", "lowest"]).default("recent"),
          })
          .parse(req.query);
        const result = await reviewPage(
          (req.params as { id: string }).id,
          query.page,
        );
        let items = balancedReviews(result.items);
        if (query.sentiment !== "all")
          items = items.filter((r) => r.sentiment === query.sentiment);
        if (query.sort !== "recent")
          items.sort((a, b) =>
            a.rating === null
              ? 1
              : b.rating === null
                ? -1
                : (a.rating / a.scale - b.rating / b.scale) *
                  (query.sort === "highest" ? -1 : 1),
          );
        return {
          ...result,
          items,
          filterScope:
            "Filtres et tri appliqués à cette page. Les catégories peuvent être déclarées par la source ou calculées par IA ; leur origine est indiquée.",
        };
      });
      api.get("/anime/:id/statistics", async (req) => {
        const key = (req.params as { id: string }).id;
        const [anime, reviews] = await Promise.all([
          detail(key),
          reviewPage(key, 1),
        ]);
        const parsed = parseId(key);
        let distribution = anime.distribution;
        let distributionWarning: string | undefined;
        if (parsed.provider.distribution) {
          try {
            distribution = await parsed.provider.distribution(parsed.id);
          } catch (e) {
            distributionWarning =
              e instanceof Error ? e.message : "Statistiques indisponibles.";
          }
        }
        return {
          ...statistics(reviews.items),
          collectedAt: new Date().toISOString(),
          metricProvenance: {
            reviews: {
              source: parsed.provider.name,
              collectedAt: new Date().toISOString(),
              historical: false,
              coverage: "first available page only",
            },
            distribution: {
              source: distribution.length ? parsed.provider.name : null,
              collectedAt: new Date().toISOString(),
              historical: false,
            },
          },
          warnings: [
            ...reviews.warnings,
            ...(distributionWarning ? [distributionWarning] : []),
          ],
          distribution: distribution.filter(
            (x) => Number.isFinite(x.score) && x.count >= 0,
          ),
          distributionSource: distribution.length ? parsed.provider.name : null,
          coverage:
            "Avis : première page disponible uniquement. Histogramme : distribution fournie par la source, distincte des avis écrits.",
        };
      });
      api.post(
        "/anime/:id/affinity",
        { config: { rateLimit: { max: 10, timeWindow: "1 hour" } } },
        async (req) => {
          const key = (req.params as { id: string }).id;
          parseId(key);
          const input = affinityRequestSchema.parse(req.body);
          if (!aiConfigured())
            throw new AppError(
              503,
              "Analyse IA désactivée : configurez un fournisseur et un modèle.",
              "AI_DISABLED",
            );
          const [anime, reviews] = await Promise.all([
            detail(key),
            reviewPage(key, 1),
          ]);
          const localized = await localizedContent(
            anime,
            reviews.items,
            input.language,
            true,
          );
          const texts = new Map(localized.reviews.map((r) => [r.id, r.text]));
          return estimateAffinity(
            { ...anime, synopsis: localized.synopsis },
            reviews.items.map((r) => ({
              ...r,
              text: texts.get(r.id) || r.text,
            })),
            input,
          );
        },
      );
      api.post(
        "/anime/:id/watch-guide",
        { config: { rateLimit: { max: 30, timeWindow: "1 hour" } } },
        async (req) => {
          const input = watchGuideRequestSchema.parse(req.body || {});
          const key = (req.params as { id: string }).id;
          const [anime, reviews] = await Promise.all([detail(key), reviewPage(key, 1)]);
          if (!reviews.items.length && reviews.warnings.length)
            throw new AppError(503, "Audience reviews are temporarily unavailable.", "SOURCE_REVIEWS_UNAVAILABLE");
          return buildWatchGuide(anime, reviews.items, input);
        },
      );
      api.post(
        "/anime/:id/editorial",
        { config: { rateLimit: { max: 10, timeWindow: "1 hour" } } },
        async (req) => {
          const input = editorialRequestSchema.parse(req.body || {});
          const key = (req.params as { id: string }).id;
          const [anime, reviews] = await Promise.all([
            detail(key),
            reviewPage(key, 1),
          ]);
          if (!reviews.items.length && reviews.warnings.length)
            throw new AppError(
              503,
              "Les avis sources sont momentanément indisponibles.",
              "SOURCE_REVIEWS_UNAVAILABLE",
            );
          return analyzeEditorial(anime, reviews.items, input);
        },
      );
      api.get("/anime/:id/summary", async (req) => {
        const key = (req.params as { id: string }).id;
        const result = await reviewPage(key, 1);
        const language = z
          .object({ lang: z.enum(["fr", "en", "ar"]).default("fr") })
          .parse(req.query).lang;
        const anime = await detail(key);
        const localized = await localizedContent(
          anime,
          result.items,
          language,
          true,
        );
        const texts = new Map(localized.reviews.map((r) => [r.id, r.text]));
        const analysis = await analyze(
          key,
          result.items.map((r) => ({ ...r, text: texts.get(r.id) || r.text })),
          language,
        );
        const classified = result.items.map((r) => {
          const c = analysis.classifications.find((c) => c.reviewId === r.id);
          return c && r.sentimentOrigin !== "source"
            ? {
                ...r,
                sentiment: c.sentiment,
                sentimentOrigin: "ai" as const,
                confidence: c.confidence,
                model: analysis.model,
                analyzedAt: analysis.analyzedAt,
              }
            : r;
        });
        return {
          ...analysis,
          statistics: statistics(classified),
          reviews: classified,
        };
      });
      api.get("/anime/:id/recommendations", async (req) =>
        recommendations((req.params as { id: string }).id),
      );
      api.post(
        "/memory-search",
        { config: { rateLimit: { max: 10, timeWindow: "1 hour" } } },
        async (req) => {
          const input = memorySearchRequestSchema.parse(req.body || {});
          return searchFromMemory(input);
        },
      );
      api.post(
        "/roulette",
        { config: { rateLimit: { max: 12, timeWindow: "1 hour" } } },
        async (req) => rouletteSelection(rouletteRequestSchema.parse(req.body || {})),
      );
      if (!env.CATALOG_ONLY) await communityRoutes(api);
      else {
        const removed = async () => {
          throw new AppError(
            410,
            "Les comptes et favoris sont désactivés dans cette version.",
            "FEATURE_REMOVED",
          );
        };
        for (const prefix of [
          "/auth",
          "/watchlist",
          "/preferences",
          "/community",
          "/moderation",
          "/discover/community",
        ]) {
          api.all(prefix, removed);
          api.all(prefix + "/*", removed);
        }
      }
    },
    { prefix: "/api/v1" },
  );
  return app;
}
