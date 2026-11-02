import { tenrai } from "../src/providers/tenrai/index.js";
import { jikan } from "../src/providers/jikan/index.js";
import { anilist } from "../src/providers/anilist/index.js";
import { myanimelist } from "../src/providers/myanimelist/index.js";
import { kitsu } from "../src/providers/kitsu/index.js";
import type { Provider, SearchInput, Anime } from "../src/shared/types.js";
import { AppError } from "./lib.js";
import { env } from "./config.js";
import { PROVIDER_ANIME_ID } from "../src/shared/slug.js";
export const providers: Provider[] = [
  anilist,
  jikan,
  kitsu,
  myanimelist,
  tenrai,
];

function positive(value: number | null | undefined) {
  return value != null && Number.isFinite(value) && value > 0;
}

function missingMetadata(anime: Anime) {
  return (
    !positive(anime.episodes) ||
    !positive(anime.episodeMinutes) ||
    anime.status === "UNKNOWN" ||
    anime.format === "UNKNOWN"
  );
}

/** Fill gaps only. The requested catalogue remains authoritative. */
export function mergeAnimeMetadata(anime: Anime, fallback: Anime) {
  anime.malId ||= fallback.malId;
  if (!positive(anime.episodes) && positive(fallback.episodes))
    anime.episodes = fallback.episodes;
  if (!positive(anime.episodeMinutes) && positive(fallback.episodeMinutes))
    anime.episodeMinutes = fallback.episodeMinutes;
  if (anime.year === null && fallback.year !== null) anime.year = fallback.year;
  if (anime.format === "UNKNOWN" && fallback.format !== "UNKNOWN")
    anime.format = fallback.format;
  if (anime.status === "UNKNOWN" && fallback.status !== "UNKNOWN")
    anime.status = fallback.status;
  if (!anime.poster && fallback.poster) anime.poster = fallback.poster;
  if (!anime.posterSmall && fallback.posterSmall)
    anime.posterSmall = fallback.posterSmall;
  if (!anime.banner && fallback.banner) anime.banner = fallback.banner;
  anime.titles = [...new Set([...anime.titles, ...fallback.titles])];
  return anime;
}
export function parseId(id: string) {
  const match = PROVIDER_ANIME_ID.exec(id);
  if (!match) throw new AppError(400, "Invalid anime id.", "INVALID_INPUT");
  return {
    provider: providers.find((p) => p.name === match[1])!,
    id: Number(match[2]),
  };
}
export async function search(i: SearchInput) {
  const collectedAt = new Date().toISOString();
  const enabled = providers.filter((p) => p.status().enabled);
  if (!enabled.length)
    return {
      items: [],
      availability: "not_configured" as const,
      page: i.page,
      hasNextPage: false,
      warnings: [
        "No authorized source is configured. See Sources and service status.",
      ],
      collectedAt,
      metricProvenance: {
        popularity: { available: false, historical: false, source: null },
        score: { available: false, historical: false, source: null },
      },
    };
  const results = await Promise.allSettled(enabled.map((p) => p.search(i)));
  const items: Anime[] = [];
  const warnings: string[] = [];
  let hasNextPage = false;
  for (let n = 0; n < results.length; n++) {
    const r = results[n];
    if (r.status === "rejected") {
      warnings.push(
        `${enabled[n].name} : ${r.reason instanceof Error ? r.reason.message : "indisponible"}`,
      );
      continue;
    }
    hasNextPage ||= r.value.hasNextPage;
    warnings.push(...r.value.warnings);
    for (const a of r.value.items) {
      const existing = items.find(
        (x) => x.malId && a.malId && x.malId === a.malId,
      );
      if (existing) {
        // Jikan exposes MAL scores: never count them as an independent audience.
        const origin = (name: string) =>
          ["jikan", "tenrai"].includes(name) ? "myanimelist" : name;
        existing.scores.push(
          ...a.scores.filter(
            (score) =>
              !existing.scores.some(
                (previous) =>
                  origin(previous.provider) === origin(score.provider),
              ),
          ),
        );
        existing.titles = [...new Set([...existing.titles, ...a.titles])];
      } else items.push(a);
    }
  }
  if (!items.length && results.every((r) => r.status === "rejected"))
    throw new AppError(503, warnings.join(" "), "ALL_PROVIDERS_UNAVAILABLE");
  if (i.sort === "title") items.sort((a, b) => a.title.localeCompare(b.title));
  if (i.sort === "popular")
    items.sort((a, b) => (b.popularity ?? -1) - (a.popularity ?? -1));
  if (i.sort === "score") {
    const rating = (anime: Anime) =>
      anime.scores.length
        ? anime.scores.reduce(
            (sum, score) => sum + score.value / score.scale,
            0,
          ) / anime.scores.length
        : -1;
    items.sort((a, b) => rating(b) - rating(a));
  }
  return {
    items,
    page: i.page,
    hasNextPage,
    warnings,
    availability: results.some((r) => r.status === "rejected")
      ? ("partial" as const)
      : ("available" as const),
    collectedAt,
    metricProvenance: {
      popularity: {
        available: items.some((item) => item.popularity !== null),
        historical: false,
        source: enabled.map((provider) => provider.name).join(", "),
      },
      score: {
        available: items.some((item) => item.scores.length > 0),
        historical: false,
        source: enabled.map((provider) => provider.name).join(", "),
      },
    },
  };
}
export async function detail(key: string) {
  const { provider, id } = parseId(key);
  const anime = await provider.detail(id);
  const warnings: string[] = [];
  const hasScoreFrom = (name: string) =>
    anime.scores.some((score) =>
      ["jikan", "tenrai", "myanimelist"].includes(name)
        ? ["jikan", "tenrai", "myanimelist"].includes(score.provider)
        : score.provider === name,
    );
  if (
    anime.malId &&
    (!hasScoreFrom("myanimelist") || missingMetadata(anime)) &&
    jikan.status().enabled
  ) {
    try {
      const fallback = await jikan.detail(anime.malId);
      mergeAnimeMetadata(anime, fallback);
      anime.scores.push(
        ...fallback.scores.filter((score) => !hasScoreFrom(score.provider)),
      );
      if (!anime.distribution.length)
        anime.distribution = fallback.distribution;
    } catch {
      warnings.push("Note de secours Jikan temporairement indisponible.");
    }
  }
  if (
    anime.malId &&
    myanimelist.status().enabled &&
    !hasScoreFrom("myanimelist")
  ) {
    try {
      const mal = await myanimelist.detail(anime.malId);
      mergeAnimeMetadata(anime, mal);
      anime.scores.push(
        ...mal.scores.filter((score) => !hasScoreFrom(score.provider)),
      );
    } catch {
      warnings.push("Note MyAnimeList temporairement indisponible.");
    }
  }
  const kitsuMatch = kitsu.match;
  if (provider.name !== "kitsu" && kitsu.status().enabled && kitsuMatch) {
    try {
      const crossRating = await kitsuMatch(anime);
      if (crossRating) {
        mergeAnimeMetadata(anime, crossRating);
        anime.scores.push(
          ...crossRating.scores.filter(
            (score) =>
              !anime.scores.some(
                (existing) => existing.provider === score.provider,
              ),
          ),
        );
      }
    } catch {
      warnings.push("Note Kitsu temporairement indisponible.");
    }
  }
  if (provider.name !== "anilist" && anilist.status().enabled && anilist.match) {
    try {
      const matched = await anilist.match(anime);
      if (matched && matched.malId === anime.malId) {
        mergeAnimeMetadata(anime, matched);
        if (matched.scores.length)
          anime.scores.push(
            ...matched.scores.filter((score) => !hasScoreFrom(score.provider)),
          );
      }
    } catch {
      warnings.push("Note AniList temporairement indisponible.");
    }
  }
  return { ...anime, warnings };
}

/**
 * Episode filler/recap classification is a separate, optional request so the
 * catalogue detail and SEO renderers never pay for it. Only providers that can
 * actually classify episodes respond; films and music videos are skipped.
 */
export async function episodeBreakdownFor(anime: Anime) {
  // Tests and offline QA never reach an external episode endpoint.
  if (env.NODE_ENV === "test") return null;
  if (!anime.malId || anime.format === "MOVIE" || anime.format === "MUSIC")
    return null;
  const candidates = [anime.id.split(":")[0], "tenrai", "jikan"];
  for (const name of new Set(candidates)) {
    const candidate = providers.find(
      (provider) =>
        provider.name === name &&
        provider.status().enabled &&
        !!provider.episodeBreakdown,
    );
    if (!candidate?.episodeBreakdown) continue;
    try {
      return await candidate.episodeBreakdown(anime.malId);
    } catch {
      // Try the next classifier, then leave the card pending.
    }
  }
  return null;
}
