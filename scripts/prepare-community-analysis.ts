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
import { AppError } from "../server/lib.js";

const args = process.argv.slice(2);
const generate = args.includes("--generate");
const refresh = args.includes("--refresh");
const idsAt = args.indexOf("--ids");
const limitAt = args.indexOf("--limit");
const limit = limitAt >= 0 ? Number(args[limitAt + 1]) : 5;
if (!Number.isInteger(limit) || limit < 1 || limit > 30)
  throw new Error("--limit must be a whole number between 1 and 30.");
if (idsAt >= 0 && (!args[idsAt + 1] || args[idsAt + 1].startsWith("--")))
  throw new Error(
    "--ids requires comma-separated provider IDs or public slugs.",
  );
if (refresh && !generate) throw new Error("--refresh requires --generate.");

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
        ).items.map((anime) => anime.id);
  if (!ids.length)
    throw new Error("The catalogue returned no anime to prepare.");
  console.log(
    JSON.stringify({
      mode: generate ? "prepare" : "preview; no AI requests",
      limit: ids.length,
      generationConfigured: communityGenerationConfigured(),
    }),
  );
  let failures = 0;
  for (const id of ids) {
    try {
      const key = await catalogKey(id);
      const raw = await detail(key);
      const anime = { ...raw, publicPath: await canonicalPathFor(raw) };
      const cached = await readCachedCommunityAnalysis(anime);
      if (cached && !refresh) {
        console.log(
          JSON.stringify({ id: key, status: "cached", path: anime.publicPath }),
        );
        continue;
      }
      if (!generate) {
        console.log(
          JSON.stringify({
            id: key,
            status: "not_prepared",
            path: anime.publicPath,
          }),
        );
        continue;
      }
      const [reviews, similar] = await Promise.all([
        reviewPage(key, 1),
        recommendations(key),
      ]);
      if (!reviews.items.length && reviews.warnings.length)
        throw new AppError(
          503,
          "Source reviews are unavailable; the previous report is preserved.",
          "SOURCE_REVIEWS_UNAVAILABLE",
        );
      const report = await generateCommunityAnalysis(
        anime,
        reviews.items,
        similar.items.map((item) => item.anime),
      );
      await rememberAnime(anime, ["en"]);
      console.log(
        JSON.stringify({
          id: key,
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
