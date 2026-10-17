import type { Anime, Review } from "./types.js";

export type VerdictKind =
  | "MUST_WATCH"
  | "WORTH_WATCHING"
  | "MIXED"
  | "SKIP";

export interface AnimeVerdict {
  kind: VerdictKind;
  icon: string;
  title: string;
  reason: string;
  warning?: string;
  confidence: number | null;
  score: number | null;
  votes: number | null;
}

export function generateVerdict(
  anime: Anime,
  reviews: Review[] = [],
): AnimeVerdict {
  const score = anime.scores
    .filter((item) => Number.isFinite(item.value) && item.scale > 0)
    .sort((a, b) => (b.votes ?? 0) - (a.votes ?? 0))[0];
  const normalizedScore = score ? (score.value / score.scale) * 10 : null;
  const classified = reviews.filter(
    (review) =>
      review.sentiment === "positive" ||
      review.sentiment === "mixed" ||
      review.sentiment === "negative",
  );
  const positiveReviews = classified.filter(
    (review) => review.sentiment === "positive",
  ).length;
  const consensus = classified.length
    ? positiveReviews / classified.length
    : null;
  const hasEvidence =
    normalizedScore !== null && score?.votes != null && classified.length > 0;

  let kind: VerdictKind = "MIXED";
  if (
    hasEvidence &&
    normalizedScore >= 8.5 &&
    consensus! >= 0.7 &&
    score.votes! >= 100000
  )
    kind = "MUST_WATCH";
  else if (
    hasEvidence &&
    normalizedScore >= 7.5 &&
    consensus! >= 0.6
  )
    kind = "WORTH_WATCHING";
  else if (normalizedScore !== null && normalizedScore < 6)
    kind = "SKIP";

  const reason =
    classified.length === 0
      ? "Not enough classified reviews are available for a reliable verdict yet."
      : kind === "MUST_WATCH"
        ? "A highly rated title with a strong positive review consensus."
        : kind === "WORTH_WATCHING"
          ? "A solid choice if its genres and premise match what you want to watch."
          : kind === "SKIP"
            ? "The available audience signals are currently below the catalogue average."
            : "The available audience perspectives are mixed, so the right fit depends on your preferences.";
  const warning =
    anime.episodes != null && anime.episodes >= 100
      ? "A long commitment: make sure you are ready for a substantial watch."
      : undefined;

  return {
    kind,
    icon:
      kind === "MUST_WATCH"
        ? "✅"
        : kind === "WORTH_WATCHING"
          ? "👍"
          : kind === "SKIP"
            ? "❌"
            : "⚖️",
    title:
      kind === "MUST_WATCH"
        ? "YES, WATCH IT"
        : kind === "WORTH_WATCHING"
          ? "WORTH YOUR TIME"
          : kind === "SKIP"
            ? "NOT RECOMMENDED"
            : "MIXED REACTIONS",
    reason,
    warning,
    confidence: consensus,
    score: normalizedScore,
    votes: score?.votes ?? null,
  };
}
