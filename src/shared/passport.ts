import { z } from "zod";

/**
 * Local anime passport data. Everything lives in the visitor's browser
 * storage: no account, no server database and no personal data leaves the
 * device. The shape mirrors the future server models (watchlist entries,
 * ratings) so a cross-device sync can be added later without a rewrite.
 */

export const PASSPORT_STORAGE_KEY = "aniscope.passport.v1";

export const passportEntrySchema = z.object({
  /** Canonical anime key, e.g. `myanimelist:5114`. */
  id: z.string().min(1).max(200),
  /** Canonical detail path, e.g. `/anime/frieren-58567`. */
  publicPath: z.string().min(1).max(300),
  title: z.string().min(1).max(300),
  poster: z.string().max(2000).nullable(),
  genres: z.array(z.string().min(1).max(60)).max(20),
});
export type PassportEntry = z.infer<typeof passportEntrySchema>;

export const passportViewedSchema = passportEntrySchema.extend({
  viewedAt: z.string().min(10).max(40),
});
export const passportWatchedSchema = passportEntrySchema.extend({
  addedAt: z.string().min(10).max(40),
});
export const passportRatingSchema = passportEntrySchema.extend({
  /** Local rating on the site's shared 1-10 scale. */
  rating: z.number().int().min(1).max(10),
  ratedAt: z.string().min(10).max(40),
});

export const passportRecordSchema = z.object({
  version: z.literal(1),
  viewed: z.array(passportViewedSchema).max(500),
  watchlist: z.array(passportWatchedSchema).max(500),
  ratings: z.array(passportRatingSchema).max(500),
});
export type PassportRecord = z.infer<typeof passportRecordSchema>;
export type PassportViewed = z.infer<typeof passportViewedSchema>;
export type PassportWatchlistItem = z.infer<typeof passportWatchedSchema>;
export type PassportRating = z.infer<typeof passportRatingSchema>;

export interface PassportStats {
  viewed: number;
  saved: number;
  rated: number;
}

export interface PassportBadge {
  id: string;
  label: string;
  description: string;
  /** Milestone the badge is awarded at. */
  target: number;
  /** Current progress towards the milestone. */
  current: number;
  achieved: boolean;
}

export interface GenreSlice {
  genre: string;
  count: number;
}

/** A fresh, empty passport. */
export function emptyPassport(): PassportRecord {
  return { version: 1, viewed: [], watchlist: [], ratings: [] };
}

/** Validates arbitrary imported data, returning an empty record when unsafe. */
export function parsePassport(value: unknown): PassportRecord | null {
  const parsed = passportRecordSchema.safeParse(value);
  return parsed.success ? parsed.data : null;
}

function toEntry(anime: {
  id: string;
  publicPath?: string;
  title: string;
  poster: string | null;
  genres: string[];
}): PassportEntry {
  return {
    id: anime.id,
    publicPath: anime.publicPath || `/anime/${anime.id}`,
    title: anime.title,
    poster: anime.poster,
    genres: [...new Set(anime.genres)].slice(0, 20),
  };
}

/** Records a detail-page visit, refreshing an existing entry in place. */
export function trackViewed(
  record: PassportRecord,
  anime: Parameters<typeof toEntry>[0],
  now: string,
): PassportRecord {
  const entry = toEntry(anime);
  const existing = record.viewed.find((row) => row.id === entry.id);
  const viewed = existing
    ? record.viewed.map((row) =>
        row.id === entry.id ? { ...entry, viewedAt: now } : row,
      )
    : [...record.viewed, { ...entry, viewedAt: now }];
  return { ...record, viewed: viewed.slice(-500) };
}

/** Adds or removes a watchlist entry, preserving the list order. */
export function toggleWatchlist(
  record: PassportRecord,
  anime: Parameters<typeof toEntry>[0],
  now: string,
): PassportRecord {
  const entry = toEntry(anime);
  const exists = record.watchlist.some((row) => row.id === entry.id);
  const watchlist = exists
    ? record.watchlist.filter((row) => row.id !== entry.id)
    : [...record.watchlist, { ...entry, addedAt: now }].slice(-500);
  return { ...record, watchlist };
}

/** Sets or clears a local rating; `null` removes the rating. */
export function setRating(
  record: PassportRecord,
  anime: Parameters<typeof toEntry>[0],
  rating: number | null,
  now: string,
): PassportRecord {
  const entry = toEntry(anime);
  if (rating === null)
    return { ...record, ratings: record.ratings.filter((row) => row.id !== entry.id) };
  if (!Number.isInteger(rating) || rating < 1 || rating > 10) return record;
  const next: PassportRating = { ...entry, rating, ratedAt: now };
  const existing = record.ratings.some((row) => row.id === entry.id);
  const ratings = existing
    ? record.ratings.map((row) => (row.id === entry.id ? next : row))
    : [...record.ratings, next].slice(-500);
  return { ...record, ratings };
}

/** Counts across the three passport lists. */
export function passportCounts(record: PassportRecord): PassportStats {
  return {
    viewed: record.viewed.length,
    saved: record.watchlist.length,
    rated: record.ratings.length,
  };
}

/**
 * Genre frequency across every passport anime. Each anime counts once per
 * genre, whichever list it belongs to.
 */
export function genreDistribution(
  record: PassportRecord,
  limit = 6,
): GenreSlice[] {
  const genresByAnime = new Map<string, string[]>();
  for (const row of [...record.viewed, ...record.watchlist, ...record.ratings]) {
    if (!genresByAnime.has(row.id)) genresByAnime.set(row.id, row.genres);
  }
  const counts = new Map<string, number>();
  for (const genres of genresByAnime.values()) {
    for (const genre of genres)
      counts.set(genre, (counts.get(genre) || 0) + 1);
  }
  return [...counts.entries()]
    .map(([genre, count]) => ({ genre, count }))
    .sort((left, right) =>
      right.count !== left.count
        ? right.count - left.count
        : left.genre.localeCompare(right.genre),
    )
    .slice(0, limit);
}

/** Honest milestones computed from real local activity, never invented. */
export function passportBadges(record: PassportRecord): PassportBadge[] {
  const stats = passportCounts(record);
  const badge = (
    id: string,
    label: string,
    description: string,
    target: number,
    current: number,
  ): PassportBadge => ({
    id,
    label,
    description,
    target,
    current,
    achieved: current >= target,
  });
  return [
    badge("first-steps", "First steps", "Open your first anime page", 1, stats.viewed),
    badge("explorer", "Explorer", "View 10 anime pages", 10, stats.viewed),
    badge("deep-diver", "Deep diver", "View 25 anime pages", 25, stats.viewed),
    badge("collector", "Collector", "Save 10 anime to your list", 10, stats.saved),
    badge("critic", "Critic", "Rate 10 anime", 10, stats.rated),
  ];
}

/** Normalised radar axes (0-1) for the SVG polygon. */
export function radarValues(slices: GenreSlice[]): number[] {
  const max = Math.max(1, ...slices.map((slice) => slice.count));
  return slices.map((slice) => slice.count / max);
}

/** Polygon points for a radar chart on an SVG canvas. */
export function radarPoints(values: number[], radius: number, center: number) {
  const step = (Math.PI * 2) / Math.max(values.length, 1);
  return values
    .map((value, index) => {
      const angle = -Math.PI / 2 + step * index;
      return `${(center + Math.cos(angle) * radius * value).toFixed(1)},${(
        center +
        Math.sin(angle) * radius * value
      ).toFixed(1)}`;
    })
    .join(" ");
}

/** Regular axis-end points used to draw the radar web. */
export function radarAxes(count: number, radius: number, center: number) {
  const step = (Math.PI * 2) / Math.max(count, 1);
  return Array.from({ length: count }, (_, index) => {
    const angle = -Math.PI / 2 + step * index;
    return `${(center + Math.cos(angle) * radius).toFixed(1)},${(
      center +
      Math.sin(angle) * radius
    ).toFixed(1)}`;
  });
}
