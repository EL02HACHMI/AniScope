import type { Anime } from "./types.js";

export interface TimeInvestment {
  episodes: number | null;
  episodeMinutes: number | null;
  totalMinutes: number | null;
  featureFilms: number | null;
  checkpointMinutes: number | null;
  /** True when episodeMinutes came from a typical-format estimate, not the source. */
  minutesEstimate: boolean;
  /** True when the episode count is sourced (not estimated). */
  episodesAvailable: boolean;
  format: string;
}

/** Typical per-episode lengths by format. Estimates are always labelled as such. */
const TYPICAL_MINUTES: Record<string, number> = {
  TV: 24,
  TV_SHORT: 12,
  OVA: 24,
  ONA: 24,
  SPECIAL: 24,
  MUSIC: 5,
};

export function typicalEpisodeMinutes(format: string): number | null {
  return TYPICAL_MINUTES[format] ?? null;
}

export function formatLabel(format: string): string {
  return (
    {
      TV: "TV series",
      TV_SHORT: "Short series",
      MOVIE: "Movie",
      OVA: "OVA",
      ONA: "ONA",
      SPECIAL: "Special",
      MUSIC: "Music",
    } as Record<string, string>
  )[format] || (format === "UNKNOWN" ? "title" : format);
}

function validDuration(value: number | null | undefined) {
  return value != null && Number.isFinite(value) && value > 0
    ? Math.round(value)
    : null;
}

/**
 * Computes the watch commitment. Sourced durations win; when only the episode
 * count is known we estimate a per-episode runtime from the typical length for
 * that format and clearly flag it. Nothing is ever presented as sourced when it
 * is an estimate.
 */
export function calculateTimeInvestment(
  anime: Pick<Anime, "episodes" | "episodeMinutes" | "format">,
  featureFilmMinutes = 120,
): TimeInvestment {
  const episodeMinutes = validDuration(anime.episodeMinutes);
  const episodes = validDuration(anime.episodes);
  const count = episodes || (anime.format === "MOVIE" ? 1 : null);
  const minutesEstimate = episodeMinutes === null && count !== null;
  const effectiveMinutes =
    episodeMinutes ??
    (minutesEstimate ? typicalEpisodeMinutes(anime.format) : null);
  const totalMinutes =
    effectiveMinutes !== null && count !== null ? count * effectiveMinutes : null;
  const featureFilms =
    totalMinutes !== null &&
    Number.isFinite(featureFilmMinutes) &&
    featureFilmMinutes > 0
      ? Math.round((totalMinutes / featureFilmMinutes) * 10) / 10
      : null;
  const checkpointMinutes =
    effectiveMinutes !== null && (count === null || count >= 3)
      ? effectiveMinutes * 3
      : null;
  return {
    episodes,
    episodeMinutes: effectiveMinutes,
    totalMinutes,
    featureFilms,
    checkpointMinutes,
    minutesEstimate: minutesEstimate && effectiveMinutes !== null,
    episodesAvailable: episodes !== null,
    format: anime.format,
  };
}

export function formatMinutes(totalMinutes: number) {
  const hours = Math.floor(totalMinutes / 60);
  const minutes = totalMinutes % 60;
  if (!hours) return `${minutes}m`;
  return minutes ? `${hours}h ${String(minutes).padStart(2, "0")}m` : `${hours}h`;
}

export function ratingMaturity(
  anime: Pick<Anime, "year" | "status">,
  votes: number | null,
  currentYear = new Date().getUTCFullYear(),
) {
  if (
    anime.status === "RELEASING" ||
    (anime.year !== null && anime.year >= currentYear)
  )
    return {
      kind: "EARLY_WINDOW" as const,
      label: "Early rating window",
      explanation:
        "Current season ratings can move quickly. AniWorth does not assume the present score will hold.",
    };
  if (
    anime.year !== null &&
    anime.year <= currentYear - 3 &&
    votes !== null &&
    votes >= 10_000
  )
    return {
      kind: "ESTABLISHED_SAMPLE" as const,
      label: "Established sample",
      explanation:
        "The title is at least three years old with a large rating sample. Historical stability still requires score snapshots.",
    };
  return {
    kind: "UNVERIFIED" as const,
    label: "Rating history unavailable",
    explanation:
      "AniWorth needs dated score snapshots to measure hype decay or nostalgia effects.",
  };
}
