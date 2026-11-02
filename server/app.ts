import { estimateAffinity } from "./affinity.js";
import { analyzeEditorial } from "./editorial.js";
import { readCachedCommunityAnalysis } from "./community-analysis-cache.js";
import { generateCommunityAnalysis } from "./community-analysis.js";
import { tryScheduleCommunityAnalysisOnDemand } from "./community-on-demand.js";
import type { CommunityAnalysisResponse } from "../src/shared/community-analysis.js";
import { animeTheme } from "./anime-theme.js";
import type { AnimeThemeResponse } from "../src/shared/anime-theme.js";
import { editorialRequestSchema } from "../src/shared/editorial.js";
import { localizedContent, translationConfigured } from "./translation.js";
import { rememberAnime } from "./seo-index.js";
import {
  comparePath,
  rivalPairs,
  universeEntries,
} from "./anime-universe.js";
import { affinityRequestSchema } from "../src/shared/affinity.js";
import { recommendations } from "./recommendations.js";
import { communityDiscovery } from "./discovery.js";
import Fastify from "fastify";
import cookie from "@fastify/cookie";
import cors from "@fastify/cors";
import compress from "@fastify/compress";
import helmet from "@fastify/helmet";
import rateLimit from "@fastify/rate-limit";
import rawBody from "fastify-raw-body";
import swagger from "@fastify/swagger";
import swaggerUI from "@fastify/swagger-ui";
import { z, ZodError } from "zod";
import { env } from "./config.js";
import { outboundEventSchema } from "./outbound.js";
import { AppError, cachedFor } from "./lib.js";
import {
  providers,
  search,
  detail,
  episodeBreakdownFor,
  parseId,
} from "./catalog.js";
import { catalogKey, withPublicPath } from "./anime-url.js";
import { requestTiming } from "./timing.js";
import { db } from "./db.js";
import { communityRoutes } from "./community.js";
import { authRoutes, currentUser, optionalUser } from "./auth.js";
import { communityReview } from "../src/providers/community/index.js";
import { deduplicate, statistics } from "../src/shared/analytics.js";
import { analyze, aiConfigured, classifyCompleted } from "./ai.js";
import { refineFromMemory, searchFromMemory } from "./memory-search.js";
import { memoryAIConfigured } from "./memory-ai.js";
import { memorySearchRequestSchema } from "../src/shared/memory-search.js";
import { watchGuideRequestSchema } from "../src/shared/watch-guide.js";
import { rouletteRequestSchema } from "../src/shared/roulette.js";
import { rouletteSelection } from "./roulette.js";
import { buildWatchGuide } from "./watch-guide.js";
import { externalReviews } from "./review-sources.js";
import type { Review, ReviewSort, Source } from "../src/shared/types.js";
import { eligibleReviews } from "../src/shared/review-filter.js";
import { evaluateAnimeReviews } from "./evaluation.js";
import { calculateWorthScore } from "../src/shared/worth-score.js";
import { analyzeDecisionSignals } from "../src/shared/decision-signals.js";
import {
  importPersonalProfile,
  parsePersonalRedirect,
  personalAuthorizeUrl,
  personalConfigured,
  personalProviders,
} from "./personal.js";
import {
  createDonationSession,
  createPremiumSession,
  handleStripeWebhook,
  stripeConfigured,
  premiumAccess,
  premiumPortal,
  verifyPremiumCheckout,
  premiumCookie,
  checkoutCookie,
  billingCookieOptions,
  restoreLegacyPremium,
  configuredDonations,
  donationCookie,
  verifyDonationCheckout,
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
export async function reviewPage(
  key: string,
  page: number,
  sort: ReviewSort = "recent",
  source?: Source,
) {
  const external =
    source === "community"
      ? { items: [] as Review[], hasNextPage: false, warnings: [] as string[] }
      : await externalReviews(key, page, sort, source);
  const warnings = external.warnings;
  let community: Review[] = [];
  let communityNext = false;
  if (
    (source === undefined || source === "community") &&
    env.AUTH_ENABLED &&
    !env.CATALOG_ONLY
  ) {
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
      "Paginated sample. MyAnimeList reviews are not exposed by the official API. Community watching status is self-reported.",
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
  await app.register(rawBody, {
    field: "rawBody",
    global: false,
    runFirst: true,
  });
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
  app.addHook("onRequest", (_req, _reply, done) => {
    requestTiming.run({ external: 0, queue: 0, calls: 0 }, done);
  });
  app.addHook("onSend", async (req, reply, payload) => {
    const timing = requestTiming.getStore();
    reply.header("Server-Timing", `app;dur=${reply.elapsedTime.toFixed(1)}${timing ? `, upstream;dur=${timing.external.toFixed(1)};desc="Summed external HTTP time (${timing.calls} calls)", queue;dur=${timing.queue.toFixed(1)}` : ""}`);
    // Public data may be stored briefly; personal, billing and generated output
    // must never inherit a public cache policy, including on errors.
    if (req.url.startsWith("/api/")) {
      const publicData = req.method === "GET" && reply.statusCode === 200 &&
        /^\/api\/v1\/(?:search(?:\?|$)|config(?:\?|$)|anime\/[^/?]+(?:\/(?:reviews|statistics|recommendations|scores|evaluation))?(?:\?|$))/.test(req.url);
      reply.header("Cache-Control", publicData ? "public, max-age=30, s-maxage=60" : "private, no-store");
    }
    return payload;
  });
  await app.register(compress, { threshold: 1024, encodings: ["gzip", "deflate"], globalDecompression: false });
  await app.register(cors, { origin: allowedOrigins, credentials: true });
  await app.register(helmet, {
    contentSecurityPolicy: {
      directives: {
        defaultSrc: ["'self'"],
        scriptSrc: [
          "'self'",
          "https://analytics.ahrefs.com",
          "https://www.googletagmanager.com",
          "https://scripts.simpleanalyticscdn.com",
          "'sha256-dwXUMTZFILBc1TmVK/Gg3mPAH9vBDqhDQ2Y7SG31cYE='",
        ],
        styleSrc: ["'self'", "'unsafe-inline'"],
        imgSrc: ["'self'", "https:", "data:"],
        connectSrc: [
          "'self'",
          "https://analytics.ahrefs.com",
          "https://www.google-analytics.com",
          "https://*.google-analytics.com",
          "https://www.googletagmanager.com",
          "https://queue.simpleanalyticscdn.com",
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
          "Sourced data, explicit samples. Errors: {error:{code,message}}. HttpOnly cookie authentication; exact Origin required for writes.",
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
        throw new AppError(403, "Unauthorized origin.", "INVALID_ORIGIN");
      if (
        req.headers["content-type"] &&
        !req.headers["content-type"].startsWith("application/json")
      )
        throw new AppError(415, "JSON requis.");
    }
  });
  app.setErrorHandler((error: any, _req, reply) => {
    if (typeof error.type === "string" && error.type.startsWith("Stripe"))
      return reply.code(503).send({ error: { code: "BILLING_UNAVAILABLE", message: "Payments are temporarily unavailable. Please try again later." } });
    if (error instanceof ZodError)
      return reply.code(400).send({
        error: {
          code: "INVALID_INPUT",
          message: "Invalid parameters.",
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
          message: "This record already exists.",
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
          error instanceof AppError
            ? error.code
            : status === 429
              ? "RATE_LIMIT"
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
    if (env.AUTH_ENABLED || (env.DATABASE_URL && !env.CATALOG_ONLY)) {
      try {
        await db.$queryRaw`SELECT 1`;
      } catch {
        return reply.code(503).send({ status: "database_unavailable" });
      }
    }
    return {
      status: "ready",
      database: env.CATALOG_ONLY && !env.AUTH_ENABLED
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
          /^\/api\/v1\/(watchlist|preferences|community|moderation)(?:\/|$)/.test(
            req.url.split("?")[0],
          )
        )
          throw new AppError(
            410,
            "Accounts and favorites are disabled in this version.",
            "FEATURE_REMOVED",
          );
      });
      api.get("/billing/access", async (req, reply) => {
        reply.header("Cache-Control", "no-store");
        return premiumAccess(await optionalUser(req), req.cookies[premiumCookie]);
      });
      api.post(
        "/billing/verify",
        { config: { rateLimit: { max: 10, timeWindow: "1 hour" } } },
        async (req, reply) => {
          const result = await verifyPremiumCheckout(
            req.body,
            await currentUser(req),
            req.cookies[checkoutCookie],
          );
          reply.clearCookie(premiumCookie, billingCookieOptions);
          reply.clearCookie(checkoutCookie, billingCookieOptions);
          reply.header("Cache-Control", "no-store");
          return result;
        },
      );
      api.post(
        "/billing/portal",
        { config: { rateLimit: { max: 10, timeWindow: "1 hour" } } },
        async (req) => ({
          url: (await premiumPortal(await currentUser(req))).url,
        }),
      );
      api.post("/billing/restore", { config: { rateLimit: { max: 5, timeWindow: "1 hour" } } }, async (req, reply) => {
        const result = await restoreLegacyPremium(await currentUser(req), req.cookies[premiumCookie]);
        reply.clearCookie(premiumCookie, billingCookieOptions);
        return result;
      });
      api.get("/config", async () => ({
        authEnabled: env.AUTH_ENABLED,
        billing: { premiumPurchaseEnabled: stripeConfigured(), subscriptionEnabled: stripeConfigured(), donations: configuredDonations() },
        aiEnabled: aiConfigured(),
        aiProvider: env.AI_PROVIDER,
        memoryAiEnabled: memoryAIConfigured(),
        translationEnabled: translationConfigured(),
        analytics: {
          measurementId: env.GA_MEASUREMENT_ID || null,
        },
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
        "/events/outbound",
        { config: { rateLimit: { max: 60, timeWindow: "1 minute" } } },
        async (req) => {
          const event = outboundEventSchema.parse(req.body || {});
          // No IP, cookie, email or search text is stored. The structured log is
          // ready for a log drain or a future analytics sink.
          req.log.info(
            { event: "affiliate_outbound", ...event },
            "affiliate outbound click",
          );
          return { ok: true };
        },
      );
      api.post(
        "/billing/donation-session",
        { config: { rateLimit: { max: 10, timeWindow: "1 hour" } } },
        async (req, reply) => {
          const token = randomBytes(32).toString("hex");
          const session = await createDonationSession(req.body, token);
          reply.setCookie(donationCookie, token, { ...billingCookieOptions, maxAge: 3600 });
          return reply.send({ url: session.url });
        },
      );
      api.post("/billing/donation-verify", { config: { rateLimit: { max: 10, timeWindow: "1 hour" } } }, async (req, reply) => {
        const result = await verifyDonationCheckout(req.body, req.cookies[donationCookie]);
        if (result.paid) reply.clearCookie(donationCookie, billingCookieOptions);
        return result;
      });
      api.post(
        "/billing/subscription-session",
        { config: { rateLimit: { max: 5, timeWindow: "1 hour" } } },
        async (req, reply) => {
          const session = await createPremiumSession(
            req.body,
            await currentUser(req),
          );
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
              ? "PostgreSQL and accounts enabled."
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
        async (req) => {
          const result = await search(searchSchema.parse(req.query));
          return {
            ...result,
            items: await Promise.all(result.items.map((item) => withPublicPath(item))),
          };
        },
      );
      api.get("/compare/popular", async (req) => {
        const query = z
          .object({
            limit: z.coerce.number().int().min(1).max(24).default(8),
          })
          .parse(req.query);
        const universe = await universeEntries();
        const pairs = rivalPairs(universe, {
          titles: Math.max(20, query.limit * 4),
          rivalsPerTitle: 2,
        }).slice(0, query.limit);
        return {
          items: pairs.map((pair) => ({
            a: {
              slug: pair.a.path.replace(/^\/anime\//, ""),
              title: pair.a.title,
              path: pair.a.path,
              poster: pair.a.poster,
              year: pair.a.year,
            },
            b: {
              slug: pair.b.path.replace(/^\/anime\//, ""),
              title: pair.b.title,
              path: pair.b.path,
              poster: pair.b.poster,
              year: pair.b.year,
            },
            genres: pair.genres.slice(0, 3),
            path: comparePath(pair.a, pair.b),
          })),
          total: universe.length,
          warnings:
            universe.length === 0
              ? [
                  "The catalogue index is still being prepared from the live providers.",
                ]
              : [],
        };
      });
      async function requestedAnimeKey(req: { params: unknown }) {
        return catalogKey((req.params as { id: string }).id);
      }
      api.get("/anime/:id", async (req) => {
        const anime = await detail(await requestedAnimeKey(req));
        await rememberAnime(anime, ["en"]).catch(() =>
          app.log.warn(
            { code: "SEO_INDEX_UNAVAILABLE" },
            "Index SEO indisponible",
          ),
        );
        return withPublicPath(anime);
      });
      api.get(
        "/anime/:id/localization",
        {
          config: { rateLimit: { max: 30, timeWindow: "1 hour" } },
        },
        async (req) => {
          const key = await requestedAnimeKey(req);
          const query = z
            .object({
              lang: z.enum(["fr", "en", "ar"]).default("en"),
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
        items: (await detail(await requestedAnimeKey(req))).scores,
      }));
      // Public visits read prepared analysis. When on-demand generation is
      // enabled (opt-in), a missing report for a consulted anime schedules a
      // background, rate-limited generation instead of spending on unrequested
      // titles.
      api.get("/anime/:id/community-analysis", async (req): Promise<CommunityAnalysisResponse> => {
        const anime = await detail(await requestedAnimeKey(req));
        const report = await readCachedCommunityAnalysis(anime);
        if (!report)
          tryScheduleCommunityAnalysisOnDemand(anime.id, async () => {
            const [pageReviews, pageSimilar] = await Promise.all([
              reviewPage(anime.id, 1),
              recommendations(anime.id),
            ]);
            if (!pageReviews.items.length && pageReviews.warnings.length) return;
            try {
              await generateCommunityAnalysis(
                anime,
                pageReviews.items,
                pageSimilar.items.map((item) => item.anime),
              );
              await rememberAnime(anime, ["en"]).catch(() =>
                app.log.warn(
                  { code: "SEO_INDEX_UNAVAILABLE" },
                  "Index SEO indisponible",
                ),
              );
            } catch (error) {
              app.log.warn(
                {
                  animeId: anime.id,
                  code:
                    error instanceof AppError
                      ? error.code
                      : "ON_DEMAND_FAILED",
                },
                "On-demand community analysis generation failed",
              );
            }
          });
        return { status: report ? "ready" : "not_prepared", report };
      });
      api.get(
        "/anime/:id/theme",
        { config: { rateLimit: { max: 10, timeWindow: "1 minute" } } },
        async (req): Promise<AnimeThemeResponse> => {
          z.object({}).strict().parse(req.query);
          const anime = await detail(await requestedAnimeKey(req));
          return animeTheme(anime);
        },
      );
      api.get("/anime/:id/reviews", async (req) => {
        const query = z
          .object({
            page: pageSchema,
            sentiment: z
              .enum(["all", "positive", "mixed", "negative", "unclassified"])
              .default("all"),
            sort: z.enum(["recent", "highest", "lowest"]).default("recent"),
            source: z
              .enum([
                "all",
                "anilist",
                "myanimelist",
                "jikan",
                "tenrai",
                "kitsu",
                "community",
              ])
              .default("all"),
          })
          .parse(req.query);
        const result = await reviewPage(
          await requestedAnimeKey(req),
          query.page,
          query.sort,
          query.source === "all" ? undefined : (query.source as Source),
        );
        let items = eligibleReviews(result.items);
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
            "Filters and sorting applied to this page. Categories may be declared by the source or computed by AI; their origin is indicated.",
        };
      });
      api.get("/anime/:id/evaluation", async (req) => {
        const key = await requestedAnimeKey(req);
        return cachedFor(`anime-evaluation:${key}`, 30 * 60000, async () => {
          const [anime, reviews] = await Promise.all([
            detail(key),
            reviewPage(key, 1, "recent"),
          ]);
          const parsed = parseId(key);
          if (parsed.provider.distribution) {
            try {
              anime.distribution = await parsed.provider.distribution(parsed.id);
            } catch {
              // Distribution is an optional score signal. Review evaluation
              // remains available when the provider cannot supply it.
            }
          }
          const evaluation = await evaluateAnimeReviews(key, reviews.items, {
            sourceFailed: reviews.warnings.length > 0,
            allowAI:
              env.NODE_ENV !== "test" && env.AI_PUBLIC_VERDICTS,
          });
          const episodeBreakdown = await episodeBreakdownFor(anime);
          return {
            ...evaluation,
            episodeBreakdown,
            decision: analyzeDecisionSignals(reviews.items),
            worth: calculateWorthScore(anime, evaluation, {
              globalMean: env.WORTH_GLOBAL_MEAN,
              globalMeanSampleSize: env.WORTH_GLOBAL_MEAN_SAMPLE_SIZE,
              trustThreshold: env.WORTH_TRUST_THRESHOLD,
            }),
          };
        });
      });
      api.get("/anime/:id/statistics", async (req) => {
        const key = await requestedAnimeKey(req);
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
            "Reviews: first available page only. Histogram: distribution provided by the source, separate from written reviews.",
        };
      });
      api.post(
        "/anime/:id/affinity",
        { config: { rateLimit: { max: 10, timeWindow: "1 hour" } } },
        async (req) => {
          const key = await requestedAnimeKey(req);
          parseId(key);
          const input = affinityRequestSchema.parse(req.body);
          if (!aiConfigured())
            throw new AppError(
              503,
              "AI analysis is disabled: configure a provider and a model.",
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
          const key = await requestedAnimeKey(req);
          const [anime, reviews] = await Promise.all([
            detail(key),
            reviewPage(key, 1),
          ]);
          if (!reviews.items.length && reviews.warnings.length)
            throw new AppError(
              503,
              "Audience reviews are temporarily unavailable.",
              "SOURCE_REVIEWS_UNAVAILABLE",
            );
          return buildWatchGuide(anime, reviews.items, input);
        },
      );
      api.post(
        "/anime/:id/editorial",
        { config: { rateLimit: { max: 10, timeWindow: "1 hour" } } },
        async (req) => {
          const input = editorialRequestSchema.parse(req.body || {});
          const key = await requestedAnimeKey(req);
          const [anime, reviews] = await Promise.all([
            detail(key),
            reviewPage(key, 1),
          ]);
          if (!reviews.items.length && reviews.warnings.length)
            throw new AppError(
              503,
              "Source reviews are temporarily unavailable.",
              "SOURCE_REVIEWS_UNAVAILABLE",
            );
          return analyzeEditorial(anime, reviews.items, input);
        },
      );
      api.get("/anime/:id/summary", async (req) => {
        const key = await requestedAnimeKey(req);
        const result = await reviewPage(key, 1);
        const language = z
          .object({ lang: z.enum(["fr", "en", "ar"]).default("en") })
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
      api.get("/anime/:id/recommendations", async (req) => {
        const result = await recommendations(await requestedAnimeKey(req));
        return {
          ...result,
          items: await Promise.all(
            result.items.map(async (row) => ({
              ...row,
              anime: await withPublicPath(row.anime),
            })),
          ),
        };
      });
      api.post(
        "/memory-search",
        { config: { rateLimit: { max: 10, timeWindow: "1 hour" } } },
        async (req) => {
          const input = memorySearchRequestSchema.parse(req.body || {});
          return searchFromMemory(input);
        },
      );
      api.post(
        "/memory-search/refine",
        { config: { rateLimit: { max: 10, timeWindow: "1 hour" } } },
        async (req) => {
          const input = memorySearchRequestSchema.parse(req.body || {});
          return refineFromMemory(input);
        },
      );
      api.post(
        "/roulette",
        { config: { rateLimit: { max: 12, timeWindow: "1 hour" } } },
        async (req) => {
          const { sessionId: _sessionId, ...preferences } =
            rouletteRequestSchema.parse(req.body || {});
          return { ...(await rouletteSelection(preferences)), sessionId: null };
        },
      );
      await authRoutes(api);
      if (!env.CATALOG_ONLY) await communityRoutes(api);
      else {
        const removed = async () => {
          throw new AppError(
            410,
            "Accounts and favorites are disabled in this version.",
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

  await app.register(
    async (personal) => {
      const authQuery = z.object({
        provider: z.enum(personalProviders),
        redirect: z.string().max(500),
        verifier: z.string().max(300).optional(),
      });
      const importQuery = z.object({
        provider: z.enum(personalProviders),
        code: z.string().min(1).max(1000),
        redirect: z.string().max(500),
        code_verifier: z.string().max(300).optional(),
      });

      personal.get("/personal/auth-url", async (req) => {
        const query = authQuery.safeParse(req.query);
        if (!query.success)
          throw new AppError(400, "Invalid personal import request.", "INVALID_REQUEST");
        const redirect = parsePersonalRedirect(query.data.redirect);
        const verifier = query.data.verifier || "noop";
        if (!personalConfigured(query.data.provider))
          throw new AppError(503, "Personal import is not configured.", "NOT_CONFIGURED");
        return {
          provider: query.data.provider,
          url: personalAuthorizeUrl(query.data.provider, redirect, verifier),
        };
      });

      personal.get("/personal/import", async (req) => {
        const query = importQuery.safeParse(req.query);
        if (!query.success)
          throw new AppError(400, "Invalid personal import request.", "INVALID_REQUEST");
        const redirect = parsePersonalRedirect(query.data.redirect);
        return importPersonalProfile(
          query.data.provider,
          query.data.code,
          redirect,
          query.data.code_verifier,
        );
      });
    },
    { prefix: "/api/v1" },
  );
  return app;
}
import { randomBytes } from "node:crypto";
