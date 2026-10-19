import "dotenv/config";
import { search } from "../server/catalog.js";
import { rememberAnime, seoEntries } from "../server/seo.js";
const limit = Math.min(5, Math.max(1, Number(process.env.SEO_SEED_PAGES || 2)));
let count = 0;
try {
  for (let page = 1; page <= limit; page++) {
    const result = await search({ page, limit: 24, sort: "popular" });
    for (const anime of result.items) {
      await rememberAnime(anime, ["en"]);
      count++;
    }
    if (!result.hasNextPage) break;
  }
} catch (error) {
  if (process.env.SEO_PREPARE_REQUIRED === "true") throw error;
  console.warn(
    "SEO seeding skipped: the catalogue is unavailable. Existing index entries are preserved.",
  );
}
console.log(
  JSON.stringify({
    mode: "real catalogue metadata, no synthetic pages, no paid translation",
    received: count,
    indexed: (await seoEntries()).length,
  }),
);
