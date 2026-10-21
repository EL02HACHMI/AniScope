import { z } from "zod";
import type { Anime, Score } from "./types.js";

export const rouletteRequestSchema = z
  .object({
    genres: z.array(z.string().trim().min(1).max(50)).min(1).max(3),
    format: z.enum(["any", "series", "movie"]).default("any"),
    length: z.enum(["any", "short", "long"]).default("any"),
    priority: z.enum(["popular", "score", "wildcard"]).default("popular"),
    mood: z.string().trim().max(400).default(""),
    excludeIds: z.array(z.string().trim().min(1).max(100)).max(50).default([]),
  })
  .strict();

export type RoulettePreferences = z.infer<typeof rouletteRequestSchema>;

const canonicalGenre = (genre: string) => {
  const value = genre.trim().normalize("NFKC").toLowerCase();
  return value === "thriller" ? "suspense" : value;
};
const observedMalId = (anime: Anime) =>
  Number.isSafeInteger(anime.malId) && anime.malId! > 0
    ? anime.malId
    : undefined;
const validScore = (score: Score) =>
  Number.isFinite(score.value) &&
  Number.isFinite(score.scale) &&
  score.scale > 0 &&
  score.value >= 0 &&
  score.value <= score.scale;
const observedCount = (value: number | null | undefined) =>
  typeof value === "number" && Number.isFinite(value) && value >= 0
    ? value
    : null;

/** Filter and rank observed catalogue records; the caller owns random selection. */
export function selectRouletteCandidates(
  items: Anime[],
  preferences: RoulettePreferences,
): Anime[] {
  const genres = new Set(preferences.genres.map(canonicalGenre));
  const excludedIds = new Set(preferences.excludeIds);
  // Exclude another provider's edition only when this batch supplies its MAL link.
  const excludedMalIds = new Set(
    items
      .filter((anime) => excludedIds.has(anime.id))
      .map(observedMalId)
      .filter((id): id is number => id !== undefined),
  );
  const ranked = items
    .filter((anime) => {
      if (
        anime.status.trim().toUpperCase() === "NOT_YET_RELEASED" ||
        excludedIds.has(anime.id) ||
        excludedMalIds.has(observedMalId(anime)!) ||
        !anime.genres.some((genre) => genres.has(canonicalGenre(genre)))
      )
        return false;
      if (
        preferences.format === "series" &&
        !["TV", "TV_SHORT"].includes(anime.format)
      )
        return false;
      if (preferences.format === "movie" && anime.format !== "MOVIE")
        return false;
      if (preferences.length === "any") return true;
      if (anime.format === "MOVIE") return preferences.length === "short";
      if (!Number.isSafeInteger(anime.episodes) || anime.episodes! <= 0)
        return false;
      return preferences.length === "short"
        ? anime.episodes! <= 26
        : anime.episodes! > 26;
    })
    .map((anime) => {
      // Keep the provider's primary valid score; do not average distinct audiences.
      const score = anime.scores.find(validScore);
      return {
        anime,
        rating: score ? score.value / score.scale : null,
        votes: observedCount(score?.votes),
        popularity: observedCount(anime.popularity),
      };
    })
    .sort((a, b) => {
      if ((a.rating === null) !== (b.rating === null))
        return a.rating === null ? 1 : -1;
      const metric = preferences.priority === "score" ? "rating" : "popularity";
      if ((a[metric] === null) !== (b[metric] === null))
        return a[metric] === null ? 1 : -1;
      const difference =
        preferences.priority === "wildcard"
          ? (b.popularity ?? -1) - (a.popularity ?? -1) ||
            (b.rating ?? -1) - (a.rating ?? -1)
          : (b[metric] ?? 0) - (a[metric] ?? 0);
      return (
        difference ||
        (b.votes ?? 0) - (a.votes ?? 0) ||
        (a.anime.id < b.anime.id ? -1 : a.anime.id > b.anime.id ? 1 : 0)
      );
    });

  const ids = new Set<string>();
  const malIds = new Set<number>();
  const selected: Anime[] = [];
  for (const { anime } of ranked) {
    const malId = observedMalId(anime);
    if (ids.has(anime.id) || (malId !== undefined && malIds.has(malId)))
      continue;
    ids.add(anime.id);
    if (malId !== undefined) malIds.add(malId);
    selected.push(anime);
    if (selected.length === 8) break;
  }
  return selected;
}
