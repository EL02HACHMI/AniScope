import type { Anime } from "../src/shared/types.js";
import { statistics } from "../src/shared/analytics.js";
import { communityReview } from "../src/providers/community/index.js";
import { env } from "./config.js";
import { db } from "./db.js";
export async function communityDiscovery(mode: "controversial" | "underrated") {
  const criteria =
    mode === "controversial"
      ? "Au moins 20 avis communautaires notés ; écart-type sur 10 ≥ 2 ; tri par dispersion. Corpus plafonné aux 5 000 avis récents."
      : "Au moins 20 avis communautaires, moyenne ≥ 8/10 et moins de 100 avis dans le corpus local. Il s’agit d’une faible visibilité dans AniWorth, pas dans le public global.";
  if (!env.AUTH_ENABLED)
    return {
      items: [],
      criteria,
      warnings: [
        "La découverte fondée sur les avis communautaires nécessite une base et un échantillon suffisants.",
      ],
    };
  const rows = await db.userReview.findMany({
    where: { hidden: false },
    include: { user: { select: { name: true } }, anime: true },
    orderBy: { createdAt: "desc" },
    take: 5000,
  });
  const groups = new Map<string, typeof rows>();
  for (const row of rows) {
    const group = groups.get(row.animeId) || [];
    group.push(row);
    groups.set(row.animeId, group);
  }
  const ranked = [...groups.values()]
    .map((group) => ({ group, stats: statistics(group.map(communityReview)) }))
    .filter(
      (x) =>
        x.stats.ratedSample >= 20 &&
        (mode === "controversial"
          ? (x.stats.deviation || 0) >= 2
          : (x.stats.mean || 0) >= 8 && x.stats.ratedSample < 100),
    )
    .sort((a, b) =>
      mode === "controversial"
        ? (b.stats.deviation || 0) - (a.stats.deviation || 0)
        : (b.stats.mean || 0) - (a.stats.mean || 0),
    )
    .slice(0, 18);
  return {
    items: ranked.map(({ group, stats }): Anime => ({
      id: group[0].animeId,
      title: group[0].anime.title,
      titles: [group[0].anime.title],
      poster: null,
      banner: null,
      synopsis: "",
      genres: [],
      year: null,
      format: "COMMUNAUTÉ",
      status: "UNKNOWN",
      scores: [
        {
          provider: "community",
          value: Number(stats.mean!.toFixed(2)),
          scale: 10,
          votes: stats.ratedSample,
          url: `/anime/${group[0].animeId}`,
        },
      ],
      popularity: stats.ratedSample,
      url: `/anime/${group[0].animeId}`,
      updatedAt: new Date().toISOString(),
      distribution: [],
    })),
    criteria,
    warnings: [],
  };
}
