import type { Anime } from "./types.js";

export interface TimeInvestment {
  episodes: number | null;
  episodeMinutes: number | null;
  totalMinutes: number | null;
  featureFilms: number | null;
  checkpointMinutes: number | null;
}

function validDuration(value: number | null | undefined) {
  return value != null && Number.isFinite(value) && value > 0
    ? Math.round(value)
    : null;
}

/** Uses catalogue durations only. No format based runtime is assumed. */
export function calculateTimeInvestment(
  anime: Pick<Anime, "episodes" | "episodeMinutes" | "format">,
  featureFilmMinutes = 120,
): TimeInvestment {
  const episodeMinutes = validDuration(anime.episodeMinutes);
  const episodes = validDuration(anime.episodes);
  const count = episodes || (anime.format === "MOVIE" ? 1 : null);
  const totalMinutes =
    episodeMinutes !== null && count !== null ? count * episodeMinutes : null;
  const featureFilms =
    totalMinutes !== null &&
    Number.isFinite(featureFilmMinutes) &&
    featureFilmMinutes > 0
      ? Math.round((totalMinutes / featureFilmMinutes) * 10) / 10
      : null;
  return {
    episodes,
    episodeMinutes,
    totalMinutes,
    featureFilms,
    checkpointMinutes:
      episodeMinutes !== null && count !== null && count >= 3
        ? episodeMinutes * 3
        : null,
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
