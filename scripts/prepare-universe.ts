import "dotenv/config";
import { universeEntries, universeSummary, warmUniverse } from "../server/anime-universe.js";

/**
 * Builds the crawl index of the popular catalogue. Run it during a deploy or
 * before a sitemap submission so the first crawler already receives the full
 * list; the server also warms it in the background at startup.
 */
const required = process.env.SEO_UNIVERSE_REQUIRED === "true";
let entries = await warmUniverse();
if (!entries.length && required) {
  throw new Error(
    "The catalogue index is empty. Check the provider configuration.",
  );
}
if (!entries.length) {
  entries = await universeEntries();
  console.warn(
    "The provider was unavailable; the sitemap keeps the pages already rendered.",
  );
}
console.log(
  JSON.stringify({
    ...universeSummary(entries),
    first: entries.slice(0, 3).map((entry) => entry.path),
  }),
);
