import { z } from "zod";
import type { Anime, Score } from "./types.js";

export const ROULETTE_SLOTS = 12;

export const rouletteRequestSchema = z
  .object({
    genres: z.array(z.string().trim().min(1).max(50)).min(1).max(3),
    format: z.enum(["any", "series", "movie"]).default("any"),
    length: z.enum(["any", "short", "long"]).default("any"),
    priority: z.enum(["popular", "score", "wildcard"]).default("popular"),
    mood: z.string().trim().max(400).default(""),
    excludeIds: z.array(z.string().trim().min(1).max(100)).max(50).default([]),
    /** Anime the viewer has already seen; never suggested again. */
    watchedIds: z.array(z.string().trim().min(1).max(100)).max(600).default([]),
    /** Inclusive release-year window chosen by the viewer. */
    yearFrom: z.number().int().min(1960).max(2100).nullish().default(null),
    yearTo: z.number().int().min(1960).max(2100).nullish().default(null),
    /** Keeps pool refreshes inside the viewer's current weekly free session. */
    sessionId: z.string().regex(/^[a-f0-9]{36}$/).optional(),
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

const FRANCHISE_STOP_WORDS = new Set([
  "the", "a", "an", "le", "la", "les", "no", "wa", "ga", "wo",
  "season", "saison", "part", "cour", "arc", "saga", "chapter", "act",
  "final", "first", "second", "third", "fourth", "fifth",
  "1st", "2nd", "3rd", "4th", "5th",
  "movie", "film", "ova", "ona", "special", "specials",
  "sequel", "prequel", "remake", "prologue", "epilogue", "continuation",
]);
const FRANCHISE_ROMAN = new Set([
  "ii", "iii", "iv", "v", "vi", "vii", "viii", "ix", "x", "xi", "xii",
]);

/**
 * Collapse season/part/film variants of the same story into one wheel slot.
 * The key keeps 4-digit years so identically named standalone films stay
 * distinct from the series they belong to.
 */
export function franchiseKey(anime: Pick<Anime, "title" | "titles">): string {
  for (const raw of [anime.title, ...anime.titles]) {
    const tokens = raw
      .normalize("NFKC")
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, " ")
      .split(/\s+/)
      .filter(Boolean)
      .filter(
        (token) =>
          !FRANCHISE_STOP_WORDS.has(token) &&
          !FRANCHISE_ROMAN.has(token) &&
          !/^\d{1,3}$/.test(token) &&
          token.length > 1,
      );
    const key = [...new Set(tokens)].sort().join(" ");
    if (key) return key;
  }
  return "";
}

/** Filter and rank observed catalogue records; the caller owns random selection. */
export function selectRouletteCandidates(
  items: Anime[],
  preferences: RoulettePreferences,
  options: { franchise?: boolean } = {},
): Anime[] {
  const genres = new Set(preferences.genres.map(canonicalGenre));
  const excludedIds = new Set([...preferences.excludeIds, ...preferences.watchedIds]);
  // Exclude another provider's edition only when this batch supplies its MAL link.
  const excludedMalIds = new Set(
    items
      .filter((anime) => excludedIds.has(anime.id))
      .map(observedMalId)
      .filter((id): id is number => id !== undefined),
  );
  const hasYearWindow = preferences.yearFrom !== null || preferences.yearTo !== null;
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
      if (preferences.length === "any") {
        /* year window check below */
      } else if (anime.format === "MOVIE") {
        if (preferences.length !== "short") return false;
      } else {
        if (!Number.isSafeInteger(anime.episodes) || anime.episodes! <= 0)
          return false;
        if (
          preferences.length === "short"
            ? anime.episodes! > 26
            : anime.episodes! <= 26
        )
          return false;
      }
      if (
        hasYearWindow &&
        (anime.year === null ||
          (preferences.yearFrom !== null && anime.year < preferences.yearFrom) ||
          (preferences.yearTo !== null && anime.year > preferences.yearTo))
      )
        return false;
      return true;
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
  const franchises = new Set<string>();
  const selected: Anime[] = [];
  for (const { anime } of ranked) {
    const malId = observedMalId(anime);
    if (ids.has(anime.id) || (malId !== undefined && malIds.has(malId)))
      continue;
    if (options.franchise) {
      const key = franchiseKey(anime);
      // Unresolvable keys never dedupe: an unknown story is not a duplicate.
      if (key && franchises.has(key)) continue;
      if (key) franchises.add(key);
    }
    ids.add(anime.id);
    if (malId !== undefined) malIds.add(malId);
    selected.push(anime);
    if (selected.length === ROULETTE_SLOTS) break;
  }
  return selected;
}
