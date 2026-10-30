import "dotenv/config";
import { z } from "zod";
import { AMAZON_DOMAIN_PATTERN } from "../src/shared/affiliate.js";
const bool = z
  .enum(["true", "false"])
  .default("false")
  .transform((x) => x === "true");
const optionalNumber = (schema: z.ZodNumber) =>
  z.preprocess(
    (value) => (value === "" || value === undefined ? undefined : value),
    z.coerce.number().pipe(schema).optional(),
  );
export const env = z
  .object({
    NODE_ENV: z
      .enum(["development", "test", "production"])
      .default("development"),
    PORT: z.coerce.number().default(3001),
    HOST: z.string().default("127.0.0.1"),
    PUBLIC_URL: z.string().url().default("http://localhost:5173"),
    CORS_ORIGIN: z.string().default("http://localhost:5173"),
    DATABASE_URL: z.string().optional(),
    AUTH_ENABLED: bool,
    CATALOG_ONLY: z
      .enum(["true", "false"])
      .default("true")
      .transform((x) => x === "true"),
    SESSION_SECRET: z.string().default(""),
    ADMIN_EMAILS: z.string().default(""),
    ANILIST_ENABLED: bool,
    ANILIST_PERMISSION_CONFIRMED: bool,
    EXTERNAL_REVIEW_TEXT_ALLOWED: bool,
    MAL_ENABLED: z
      .enum(["true", "false"])
      .default("true")
      .transform((x) => x === "true"),
    MAL_CLIENT_ID: z.string().default(""),
    // Optional OAuth credentials for the personal import feature. Leaving them
    // empty disables import; nothing is fetched until the user authorizes.
    ANILIST_OAUTH_CLIENT_ID: z.string().default(""),
    ANILIST_OAUTH_CLIENT_SECRET: z.string().default(""),
    MAL_OAUTH_CLIENT_ID: z.string().default(""),
    MAL_OAUTH_CLIENT_SECRET: z.string().default(""),
    JIKAN_ENABLED: bool,
    JIKAN_MIN_INTERVAL_MS: z.coerce.number().min(1100).default(1100),
    KITSU_ENABLED: bool,
    KITSU_MIN_INTERVAL_MS: z.coerce.number().min(250).default(500),
    TENRAI_ENABLED: z
      .enum(["true", "false"])
      .default("true")
      .transform((x) => x === "true"),
    TENRAI_REVIEWS_ENABLED: z
      .enum(["true", "false"])
      .default("true")
      .transform((x) => x === "true"),
    TENRAI_MIN_INTERVAL_MS: z.coerce.number().min(550).default(600),
    CACHE_TTL_SECONDS: z.coerce.number().min(0).max(3600).default(60),
    PROVIDER_TIMEOUT_MS: z.coerce.number().min(100).max(30000).default(12000),
    ANILIST_MIN_INTERVAL_MS: z.coerce.number().min(2100).default(2100),
    MAL_MIN_INTERVAL_MS: z.coerce.number().min(1000).default(1200),
    CACHE_TTL_AGGREGATES_SECONDS: z.coerce
      .number()
      .int()
      .min(3600)
      .default(86400),
    CACHE_TTL_REVIEWS_SECONDS: z.coerce.number().int().min(3600).default(3600),
    CACHE_TTL_LIVE_SECONDS: z.coerce.number().int().min(60).default(300),
    // Set from a documented catalogue snapshot. Empty deliberately disables
    // Bayesian shrinkage rather than inventing a global mean.
    WORTH_GLOBAL_MEAN: optionalNumber(z.number().min(0).max(10)),
    WORTH_GLOBAL_MEAN_SAMPLE_SIZE: optionalNumber(
      z.number().int().positive(),
    ),
    WORTH_TRUST_THRESHOLD: z.coerce.number().int().positive().default(100),
    AI_PROVIDER: z
      .enum(["disabled", "local", "openai-compatible", "ollama"])
      .default("local"),
    AI_BASE_URL: z.string().url().default("https://api.openai.com/v1"),
    AI_API_KEY: z.string().default(""),
    AI_MODEL: z.string().default(""),
    AI_MAX_OUTPUT_TOKENS: z.coerce
      .number()
      .int()
      .min(256)
      .max(32000)
      .default(12000),
    // AgentRouter requires its Responses API and client-identifying headers.
    AI_CLIENT: z.enum(["generic", "agentrouter"]).default("generic"),
    // Optional AI ranking for the floating memory/story tools and roulette mood.
    // Leaving the base URL empty keeps the local/keyword search path.
    MEMORY_AI_BASE_URL: z.union([z.literal(""), z.string().url()]).default(""),
    MEMORY_AI_API_KEY: z.string().default(""),
    MEMORY_AI_MODEL: z.string().default(""),
    MEMORY_AI_API_STYLE: z
      .enum(["responses", "chat-completions"])
      .default("responses"),
    MEMORY_AI_CLIENT: z.enum(["generic", "agentrouter"]).default("generic"),
    MEMORY_AI_DAILY_LIMIT: z.coerce
      .number()
      .int()
      .min(1)
      .max(1000)
      .default(100),
    MEMORY_AI_TIMEOUT_MS: z.coerce
      .number()
      .int()
      .min(1000)
      .max(120000)
      .default(90000),
    MEMORY_AI_MAX_TOKENS: z.coerce
      .number()
      .int()
      .min(200)
      .max(4000)
      .default(3000),
    TRANSLATION_ENABLED: z
      .enum(["true", "false"])
      .default("true")
      .transform((x) => x === "true"),
    TRANSLATION_MODEL: z.string().default("gpt-6-luna"),
    TRANSLATION_DAILY_LIMIT: z.coerce
      .number()
      .int()
      .min(1)
      .max(500)
      .default(20),
    AI_MIN_REVIEWS: z.coerce.number().min(3).default(5),
    AI_MAX_REVIEWS: z.coerce.number().int().min(3).max(20).default(20),
    AI_DAILY_LIMIT: z.coerce.number().min(1).max(1000).default(30),
    AI_PUBLIC_VERDICTS: z
      .enum(["true", "false"])
      .default("true")
      .transform((x) => x === "true"),
    AI_RETENTION_DAYS: z.coerce.number().min(1).max(30).default(7),
    COMMUNITY_ANALYSIS_RETENTION_DAYS: z.coerce
      .number()
      .int()
      .min(1)
      .max(30)
      .default(30),
    COMMUNITY_ANALYSIS_RETRY_DELAY_MS: z.coerce
      .number()
      .int()
      .min(0)
      .max(45000)
      .default(0),
    // The production web service reads its local Render database quickly. An
    // operator running against the external Render URL may need more time.
    COMMUNITY_ANALYSIS_DATABASE_TIMEOUT_MS: z.coerce
      .number()
      .int()
      .min(100)
      .max(60000)
      .default(1500),
    // Opt-in: generate the AniWorth perspective on demand when a user opens
    // an anime that has no prepared report. Off by default so public visits
    // never spend the AI budget unless explicitly enabled. Requires a
    // generative provider (openai-compatible or ollama).
    COMMUNITY_ANALYSIS_ON_DEMAND: bool,
    COMMUNITY_ANALYSIS_ON_DEMAND_DAILY_LIMIT: z.coerce
      .number()
      .int()
      .min(1)
      .max(1000)
      .default(30),
    CONTACT_EMAIL: z.string().default(""),
    // Optional Amazon Associates settings. An empty tag keeps normal search
    // links and disables the affiliate disclosure.
    AFFILIATE_AMAZON_TAG: z.string().trim().max(64).default(""),
    AFFILIATE_AMAZON_DOMAIN: z
      .string()
      .trim()
      .regex(AMAZON_DOMAIN_PATTERN)
      .default("www.amazon.com"),
    // Optional GA4 measurement ID. Analytics stays disabled until the visitor
    // accepts measurement cookies.
    GA_MEASUREMENT_ID: z
      .string()
      .trim()
      .regex(/^(?:|G-[A-Z0-9]+)$/)
      .default(""),
    STRIPE_SECRET_KEY: z.string().default(""),
    STRIPE_PUBLISHABLE_KEY: z.string().default(""),
    STRIPE_WEBHOOK_SECRET: z.string().default(""),
    STRIPE_CURRENCY: z.string().length(3).default("eur"),
    STRIPE_DONATION_PRICE_2_ID: z.string().default(""),
    STRIPE_DONATION_PRICE_5_ID: z.string().default(""),
    STRIPE_DONATION_PRICE_10_ID: z.string().default(""),
    STRIPE_PREMIUM_PRICE_ID: z.string().default(""),
  })
  .parse(process.env);
if (env.AUTH_ENABLED && (!env.DATABASE_URL || env.SESSION_SECRET.length < 32))
  throw new Error(
    "AUTH_ENABLED requires DATABASE_URL and SESSION_SECRET (32+ characters)",
  );
if (env.NODE_ENV === "production" && env.SESSION_SECRET.length < 32)
  throw new Error(
    "Production requires a stable SESSION_SECRET of at least 32 characters for the weekly roulette limit",
  );
if (
  env.NODE_ENV === "production" &&
  (!env.PUBLIC_URL.startsWith("https://") ||
    !env.CORS_ORIGIN.startsWith("https://"))
)
  throw new Error("Production requires HTTPS PUBLIC_URL and CORS_ORIGIN");
