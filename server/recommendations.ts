import { detail, parseId, search } from "./catalog.js";
export async function recommendations(key: string) {
  const { provider, id } = parseId(key);
  const warnings: string[] = [];
  const picks: {
    anime:
      | Awaited<ReturnType<typeof detail>>
      | import("../src/shared/types.js").Anime;
    reason: string;
  }[] = [];
  try {
    for (const anime of await provider.recommendations(id))
      picks.push({
        anime,
        reason: `Recommendation published by ${provider.name}. No personal fit is inferred.`,
      });
  } catch {
    warnings.push("Source recommendations are temporarily unavailable.");
  }
  if (picks.length < 6) {
    try {
      const base = await detail(key);
      if (base.genres.length) {
        const similar = await search({
          page: 1,
          limit: 12,
          sort: "score",
          genre: base.genres[0],
        });
        for (const anime of similar.items) {
          if (
            anime.id === key ||
            (anime.malId && anime.malId === base.malId) ||
            picks.some(
              (p) =>
                p.anime.id === anime.id ||
                (p.anime.malId && p.anime.malId === anime.malId),
            )
          )
            continue;
          const shared = anime.genres.filter((g) => base.genres.includes(g));
          if (shared.length)
            picks.push({
              anime,
              reason:
                shared.length === 1
                  ? `A similar ${shared[0].toLowerCase()} experience, based on shared catalogue genres.`
                  : `A similar experience built around ${shared
                      .map((genre) => genre.toLowerCase())
                      .join(", ")}, based on shared catalogue genres.`,
            });
        }
        warnings.push(...similar.warnings);
      }
    } catch {
      warnings.push("Genre based recommendations are temporarily unavailable.");
    }
  }
  return { items: picks.slice(0, 12), warnings };
}
