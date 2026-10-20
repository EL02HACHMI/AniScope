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
  insufficient: boolean;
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
  const totalDistributionVotes = anime.distribution.reduce(
    (sum, row) => sum + Math.max(0, row.count),
    0,
  );
  const consensus =
    totalDistributionVotes > 0
      ? anime.distribution
          .filter((row) => row.score >= 7)
          .reduce((sum, row) => sum + Math.max(0, row.count), 0) /
        totalDistributionVotes
      : null;
  const hasEvidence =
    normalizedScore !== null &&
    score?.votes != null &&
    consensus !== null &&
    classified.length > 0;

  const positive = classified.filter((r) => r.sentiment === "positive").length;
  const negative = classified.filter((r) => r.sentiment === "negative").length;
  const positiveShare = classified.length ? positive / classified.length : 0;
  const negativeShare = classified.length ? negative / classified.length : 0;
  // A disputed aspect is a caveat, not an automatic veto on the whole anime.
  let kind: VerdictKind = "MIXED";
  if (classified.length >= 5 && negativeShare >= 0.65) kind = "SKIP";
  else if (
    hasEvidence &&
    normalizedScore >= 8.5 &&
    consensus! >= 0.7 &&
    score.votes! >= 100000 &&
    positiveShare >= 0.7
  )
    kind = "MUST_WATCH";
  else if (
    (classified.length >= 3 && positiveShare >= 0.65) ||
    (hasEvidence &&
      normalizedScore >= 7.5 &&
      consensus! >= 0.5 &&
      negativeShare < 0.4)
  )
    kind = "WORTH_WATCHING";
  else if (normalizedScore !== null && normalizedScore < 6) kind = "SKIP";

  const reason =
    classified.length === 0
      ? "Not enough classified reviews are available for a reliable verdict yet."
      : kind === "MUST_WATCH"
        ? "Watch it. Its strengths earn it a place near the top of your watchlist."
        : kind === "WORTH_WATCHING"
          ? "Watch it. Its strengths outweigh its shortcomings."
          : kind === "SKIP"
            ? "Skip it. Its weaknesses outweigh the reasons to keep watching."
            : consensus !== null && consensus >= 0.75
              ? "Give it a try. It offers enough promise to deserve a first episode."
              : consensus !== null && consensus <= 0.35
                ? "Leave it off your priority list. It has not earned a strong recommendation."
                : "Try the opening episode before committing to the full series.";
  const warning =
    anime.episodes != null && anime.episodes >= 100
      ? "A long commitment: make sure you are ready for a substantial watch."
      : undefined;

  return {
    kind,
    icon: "",
    title:
      classified.length === 0
        ? "Insufficient reviews"
        : kind === "MUST_WATCH"
          ? "A must-watch"
          : kind === "WORTH_WATCHING"
            ? "Worth watching"
            : kind === "SKIP"
              ? "Skip it"
              : "Try with reservations",
    reason,
    warning,
    confidence: classified.length > 0 ? consensus : null,
    score: normalizedScore,
    votes: score?.votes ?? null,
    insufficient: classified.length === 0,
  };
}
