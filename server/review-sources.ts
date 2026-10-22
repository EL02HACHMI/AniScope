import { parseId, providers } from "./catalog.js";
import { deduplicate } from "../src/shared/analytics.js";
import type { Review, ReviewSort, Source } from "../src/shared/types.js";

/** Join only by verified MAL identity; a similar title is not sufficient. */
export async function externalReviews(
  key: string,
  page: number,
  sort: ReviewSort = "recent",
  source?: Source,
) {
  const { provider, id } = parseId(key);
  const targets = [{ provider, id }];
  const warnings: string[] = [];
  try {
    const anime = await provider.detail(id);
    if (anime.malId) {
      for (const other of providers) {
        const status = other.status();
        if (
          other === provider ||
          !status.enabled ||
          !status.capabilities.includes("reviews")
        )
          continue;
        if (["jikan", "tenrai"].includes(other.name)) {
          targets.push({ provider: other, id: anime.malId });
        } else if (other.match) {
          try {
            const matched = await other.match(anime);
            if (matched?.malId === anime.malId)
              targets.push({
                provider: other,
                id: Number(matched.id.split(":")[1]),
              });
          } catch {
            warnings.push(
              `${other.name}: review identity lookup is unavailable.`,
            );
          }
        }
      }
    }
  } catch {
    warnings.push(
      "Cross-source review matching is unavailable; retaining the original source.",
    );
  }
  const selectedTargets = source
    ? targets.filter((target) => target.provider.name === source)
    : targets;
  const results = await Promise.allSettled(
    selectedTargets.map(({ provider, id }) => provider.reviews(id, page, sort)),
  );
  const items: Review[] = [];
  let hasNextPage = false;
  results.forEach((result, index) => {
    if (result.status === "fulfilled") {
      items.push(
        ...result.value.items.map((review) => ({ ...review, animeId: key })),
      );
      hasNextPage ||= result.value.hasNextPage;
    } else {
      warnings.push(
        `${selectedTargets[index].provider.name}: ${result.reason instanceof Error ? result.reason.message : "reviews unavailable"}`,
      );
    }
  });
  return { items: deduplicate(items), hasNextPage, warnings };
}
