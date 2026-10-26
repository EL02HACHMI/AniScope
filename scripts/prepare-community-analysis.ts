import "dotenv/config";
import { detail, search } from "../server/catalog.js";
import { catalogKey, canonicalPathFor } from "../server/anime-url.js";
import { reviewPage } from "../server/app.js";
import { recommendations } from "../server/recommendations.js";
import {
  communityGenerationConfigured,
  generateCommunityAnalysis,
} from "../server/community-analysis.js";
import { readCachedCommunityAnalysis } from "../server/community-analysis-cache.js";
import { rememberAnime } from "../server/seo-index.js";
import { db } from "../server/db.js";
import { env } from "../server/config.js";
import { AppError } from "../server/lib.js";
import type { Anime, Review } from "../src/shared/types.js";

const args = process.argv.slice(2);
const generate = args.includes("--generate");
const refresh = args.includes("--refresh");
const useLive = args.includes("--live");
const idsAt = args.indexOf("--ids");
const limitAt = args.indexOf("--limit");
const limit = limitAt >= 0 ? Number(args[limitAt + 1]) : 5;
const baseUrl = env.PUBLIC_URL.replace(/\/+$/, "");
if (!Number.isInteger(limit) || limit < 1 || limit > 30)
  throw new Error("--limit must be a whole number between 1 and 30.");
if (idsAt >= 0 && (!args[idsAt + 1] || args[idsAt + 1].startsWith("--")))
  throw new Error(
    "--ids requires comma-separated provider IDs or public slugs.",
  );
if (refresh && !generate) throw new Error("--refresh requires --generate.");
if (useLive && !baseUrl.startsWith("https://"))
  throw new AppError(
    503,
    "Set PUBLIC_URL to the HTTPS public site before using --live.",
    "LIVE_PREPARATION_UNAVAILABLE",
  );

async function liveJson<T>(path: string): Promise<T> {
  let response: Response;
  try {
    response = await fetch(baseUrl + path, {
      headers: { accept: "application/json", "cache-control": "no-cache" },
    });
  } catch {
    throw new AppError(
      503,
      "The public site is unavailable for live preparation.",
      "LIVE_SOURCE_UNAVAILABLE",
    );
  }
  if (!response.ok)
    throw new AppError(
      502,
      "The public site returned HTTP " + response.status + ".",
      "LIVE_SOURCE_ERROR",
    );
  return (await response.json()) as T;
}

try {
  if (generate && !communityGenerationConfigured())
    throw new AppError(
      503,
      "Configure AI_PROVIDER=openai-compatible or ollama, AI_MODEL and server credentials before preparing community analyses.",
      "AI_DISABLED",
    );
  const ids =
    idsAt >= 0
      ? args[idsAt + 1]
          .split(",")
          .map((id) => id.trim())
          .filter(Boolean)
          .slice(0, limit)
      : (
          await search({ page: 1, limit: Math.min(limit, 24), sort: "popular" })
        ).items.map((anime) => anime.id).slice(0, limit);
  if (!ids.length)
    throw new Error("The catalogue returned no anime to prepare.");
  console.log(
    JSON.stringify({
      mode: generate
        ? useLive
          ? "live prepare; public context"
          : "prepare"
        : "preview; no AI requests",
      limit: ids.length,
      baseUrl: useLive ? baseUrl : undefined,
      generationConfigured: communityGenerationConfigured(),
    }),
  );
  let failures = 0;
  for (const id of ids) {
    try {
      let anime: Anime;
      let reviews: Review[];
      let similar: Anime[] = [];
      if (useLive) {
        const liveAnime = await liveJson<
          Anime & { publicPath?: string }
        >(
          "/api/v1/anime/" +
            encodeURIComponent(id.replace(/^\/anime\//, "")),
        );
        const publicPath = liveAnime.publicPath;
        if (!publicPath)
          throw new AppError(
            502,
            "The public anime response has no canonical path.",
            "LIVE_SOURCE_ERROR",
          );
        anime = { ...liveAnime, publicPath };
        const cached = await readCachedCommunityAnalysis(anime);
        if (cached && !refresh) {
          console.log(
            JSON.stringify({ id: anime.id, status: "cached", path: publicPath }),
          );
          continue;
        }
        if (!generate) {
          console.log(
            JSON.stringify({
              id: anime.id,
              status: "not_prepared",
              path: publicPath,
            }),
          );
          continue;
        }
        const pageSlug = publicPath.replace(/^\/anime\//, "");
        const liveReviews = await liveJson<{
          items: Review[];
          warnings?: string[];
        }>(
          "/api/v1/anime/" +
            encodeURIComponent(pageSlug) +
            "/reviews?page=1",
        );
        reviews = liveReviews.items;
        if (!reviews.length && liveReviews.warnings?.length)
          throw new AppError(
            503,
            "Source reviews are unavailable; the previous report is preserved.",
            "SOURCE_REVIEWS_UNAVAILABLE",
          );
      } else {
        const requested = {
          ...(await detail(await catalogKey(id))),
        };
        requested.publicPath = await canonicalPathFor(requested);
        // Resolve the public canonical page identity, not the provider record
        // that happened to appear first in search results.
        const canonical = await detail(
          await catalogKey(requested.publicPath),
        );
        anime = {
          ...canonical,
          publicPath: await canonicalPathFor(canonical),
        };
        const cached = await readCachedCommunityAnalysis(anime);
        if (cached && !refresh) {
          console.log(
            JSON.stringify({ id: anime.id, status: "cached", path: anime.publicPath }),
          );
          continue;
        }
        if (!generate) {
          console.log(
            JSON.stringify({
              id: anime.id,
              status: "not_prepared",
              path: anime.publicPath,
            }),
          );
          continue;
        }
        const [pageReviews, pageSimilar] = await Promise.all([
          reviewPage(anime.id, 1),
          recommendations(anime.id),
        ]);
        reviews = pageReviews.items;
        similar = pageSimilar.items.map((item) => item.anime);
        if (!reviews.length && pageReviews.warnings.length)
          throw new AppError(
            503,
            "Source reviews are unavailable; the previous report is preserved.",
            "SOURCE_REVIEWS_UNAVAILABLE",
          );
      }
      const report = await generateCommunityAnalysis(anime, reviews, similar);
      await rememberAnime(anime, ["en"]);
      console.log(
        JSON.stringify({
          id: anime.id,
          status: "prepared",
          analyzed: report.scope.analyzed,
          path: anime.publicPath,
          expiresAt: new Date(report.expiresAt).toISOString(),
        }),
      );
    } catch (error) {
      failures++;
      console.error(
        JSON.stringify({
          id,
          status: "failed",
          code: error instanceof AppError ? error.code : "PREPARATION_FAILED",
          message:
            error instanceof AppError
              ? error.message
              : "Unable to prepare this anime.",
        }),
      );
      // A quota or authentication failure will affect the rest of the batch.
      if (
        error instanceof AppError &&
        ["AI_AUTH", "AI_QUOTA", "AI_BUDGET", "AI_DISABLED"].includes(error.code)
      )
        break;
    }
  }
  if (failures) process.exitCode = 1;
} catch (error) {
  console.error(
    error instanceof AppError
      ? `${error.code}: ${error.message}`
      : "Community preparation failed. Check the catalogue and command options.",
  );
  process.exitCode = 1;
} finally {
  await db.$disconnect();
}
