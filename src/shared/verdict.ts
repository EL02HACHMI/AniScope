import type { Anime, Review } from "./types.js";

export type VerdictKind = "MUST_WATCH" | "WORTH_WATCHING" | "MIXED" | "SKIP";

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
  else if (hasEvidence && normalizedScore >= 7.5 && consensus! >= 0.6)
    kind = "WORTH_WATCHING";
  else if (normalizedScore !== null && normalizedScore < 6) kind = "SKIP";

  const reason =
    classified.length === 0
      ? "Not enough classified reviews are available for a reliable verdict yet."
      : kind === "MUST_WATCH"
        ? "This is a great anime: the audience consistently praises it and it deserves a place on your watchlist."
        : kind === "WORTH_WATCHING"
          ? "Watch it: the audience response is clearly positive, even if this is not a flawless masterpiece."
          : kind === "SKIP"
            ? "Skip it: the available audience response is too weak to justify your time."
            : consensus! >= 0.75
              ? "Most classified reviews recommend it: watch it unless you actively dislike its core genre."
              : consensus! <= 0.35
                ? "The audience is mostly critical. Skip it unless its premise is exactly what you want."
                : "Do not call this a must-watch: the audience is split, and it has not earned an unconditional recommendation.";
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
      classified.length === 0
        ? "WAITING FOR AUDIENCE EVIDENCE"
        : kind === "MUST_WATCH"
          ? "YES, WATCH IT"
          : kind === "WORTH_WATCHING"
            ? "WORTH YOUR TIME"
            : kind === "SKIP"
              ? "NOT RECOMMENDED"
              : "TRY IT WITH RESERVATIONS",
    reason,
    warning,
    confidence: consensus,
    score: normalizedScore,
    votes: score?.votes ?? null,
  };
}
