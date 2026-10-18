import type { Anime, Review } from "./types.js";

export const ARBITRATION_AXES = [
  "story",
  "animation",
  "audio",
  "characters",
  "pacing",
  "themes",
  "CG",
] as const;
export type ArbitrationAxis = (typeof ARBITRATION_AXES)[number];
export type ArbitrationSegment = "S1" | "S2" | "film" | "global";
export type ClaimPolarity =
  | "positive"
  | "negative"
  | "positive-but-minimized"
  | "negative-but-conceded";

export interface PositionedClaim {
  reviewId: string;
  axis: ArbitrationAxis;
  polarity: ClaimPolarity;
  causalArgument: string;
  segment: ArbitrationSegment;
  strength: "strong" | "weak";
  weight: number;
}

export interface ArbitrationCell {
  axis: ArbitrationAxis;
  segment: ArbitrationSegment;
  claims: PositionedClaim[];
  positiveIntensity: number;
  negativeIntensity: number;
  status: "aligned-positive" | "aligned-negative" | "mixed" | "DIVISIVE";
}

export interface ArbitrationResult {
  claims: PositionedClaim[];
  cells: ArbitrationCell[];
  divisiveCells: ArbitrationCell[];
  majorDivisiveAxes: ArbitrationAxis[];
  bias:
    | "sample-more-critical-than-voters"
    | "sample-more-positive-than-voters"
    | "aligned"
    | "unknown";
  biasLabel: string | null;
  medianVoterScore: number | null;
  sampleMedianScore: number | null;
  sampleWeight: number;
}

const axisTerms: Record<ArbitrationAxis, RegExp> = {
  story: /\b(story|plot|writing|narrative|storytelling|intrigue|histoire|scénario|récit|écriture)\b/iu,
  animation: /\b(animation|visuals?|art(?:work|style)?|drawings?|sakuga|visuels?)\b/iu,
  audio: /\b(audio|sound|music|ost|soundtrack|voice acting|voices?|musique|son|doublage)\b/iu,
  characters: /\b(character|cast|development|protagonist|relationships?|personnages?|relations?)\b/iu,
  pacing: /\b(pacing|slow|fast|rhythm|tempo|dragging|rythme|lent(?:eur)?|rapide)\b/iu,
  themes: /\b(theme|thematic|meaning|message|themes?|thèmes?|symbolism)\b/iu,
  CG: /\b(cg|cgi|3d|computer graphics|computer-generated)\b/iu,
};
const positiveWords =
  /\b(great|excellent|amazing|strong|brilliant|compelling|beautiful|best|works|effective|masterpiece|excellent|réussi|magnifique|captivant|fort|brillant|chef-d'œuvre)\b/iu;
const negativeWords =
  /\b(weak|bad|poor|terrible|boring|predictable|messy|fails?|ruined|disappointing|waste|faible|mauvais|ennuyeux|prévisible|raté|décevant|gâché)\b/iu;
const concessionWords = /\b(but|however|although|though|yet|mais|cependant|pourtant|malgré)\b/iu;

function segmentFor(text: string): ArbitrationSegment {
  if (/\b(part|partie|season|saison|cour|cours?)\s*(2|ii|two|deux)\b|\b(second|deuxième)\s+(part|season|saison)\b/iu.test(text))
    return "S2";
  if (/\b(part|partie|season|saison|cour|cours?)\s*(1|i|one|un|une)\b|\b(first|premi(?:ère|ere))\s+(part|season|saison)\b/iu.test(text))
    return "S1";
  if (/\b(film|movie|long[- ]?métrage)\b/iu.test(text)) return "film";
  return "global";
}

function intensity(review: Review, sentence: string) {
  const rating = review.rating != null && review.scale > 0 ? review.rating / review.scale : null;
  const sentimentStrong =
    review.sentiment === "positive" || review.sentiment === "negative";
  return sentimentStrong || (rating != null && (rating <= 0.45 || rating >= 0.8)) ||
    /\b(very|extremely|completely|absolutely|truly|vraiment|totalement|complètement)\b/iu.test(sentence)
    ? "strong"
    : "weak";
}

function polarity(
  review: Review,
  sentence: string,
  axis: ArbitrationAxis,
): ClaimPolarity {
  const axisContext =
    sentence
      .split(/\b(?:but|however|although|though|yet|mais|cependant|pourtant)\b/iu)
      .find((part) => axisTerms[axis].test(part)) || sentence;
  const positive = positiveWords.test(axisContext) || review.sentiment === "positive";
  const negative = negativeWords.test(axisContext) || review.sentiment === "negative";
  if (positive && negative) {
    if (negativeWords.test(axisContext) && !positiveWords.test(axisContext))
      return "negative-but-conceded";
    if (positiveWords.test(axisContext) && !negativeWords.test(axisContext))
      return "positive-but-minimized";
    if (review.sentiment === "negative") return "negative-but-conceded";
    if (review.sentiment === "positive") return "positive-but-minimized";
    return positiveWords.test(sentence)
      ? "positive-but-minimized"
      : "negative-but-conceded";
  }
  if (positive)
    return concessionWords.test(sentence) ? "positive-but-minimized" : "positive";
  return concessionWords.test(sentence) ? "negative-but-conceded" : "negative";
}

function reviewWeight(review: Review, anime: Anime, median: number | null) {
  const utility = Math.max(1, review.helpfulVotes ?? (review.helpful ? 2 : 1));
  const score = review.rating != null && review.scale > 0 ? (review.rating / review.scale) * 10 : null;
  const alignment = score == null || median == null ? 0.75 : Math.max(0.25, 1 - Math.abs(score - median) / 10);
  return utility * alignment;
}

function median(values: number[]) {
  if (!values.length) return null;
  const sorted = [...values].sort((a, b) => a - b);
  const middle = Math.floor(sorted.length / 2);
  return sorted.length % 2 ? sorted[middle] : (sorted[middle - 1] + sorted[middle]) / 2;
}

function voterMedian(anime: Anime) {
  const values = anime.distribution.flatMap((row) => Array(Math.min(row.count, 1000)).fill(row.score));
  return median(values);
}

export function extractPositionedClaims(review: Review, anime: Anime): PositionedClaim[] {
  if (!review.text) return [];
  const sentences = review.text
    .slice(0, 2400)
    .split(/(?<=[.!?。！？])\s+|\n+/u)
    .map((sentence) => sentence.trim())
    .filter((sentence) => sentence.length >= 18);
  const medianScore = voterMedian(anime);
  return sentences.flatMap((sentence) => {
    const axes = ARBITRATION_AXES.filter((axis) => axisTerms[axis].test(sentence));
    if (!axes.length) return [];
    return axes.map((axis) => ({
      reviewId: review.id,
      axis,
      polarity: polarity(review, sentence, axis),
      causalArgument: sentence.slice(0, 500),
      segment: segmentFor(sentence),
      strength: intensity(review, sentence),
      weight: reviewWeight(review, anime, medianScore),
    }));
  });
}

export function arbitrateReviews(anime: Anime, reviews: Review[]): ArbitrationResult {
  const medianVoterScore = voterMedian(anime);
  const claims = reviews.flatMap((review) => extractPositionedClaims(review, anime));
  const keys = new Set([...claims.map((claim) => `${claim.axis}:${claim.segment}`)]);
  const cells: ArbitrationCell[] = [...keys].map((key) => {
    const [axis, segment] = key.split(":") as [ArbitrationAxis, ArbitrationSegment];
    const rows = claims.filter((claim) => claim.axis === axis && claim.segment === segment);
    const positiveIntensity = rows
      .filter((claim) => claim.polarity.startsWith("positive"))
      .reduce((sum, claim) => sum + claim.weight * (claim.strength === "strong" ? 2 : 1), 0);
    const negativeIntensity = rows
      .filter((claim) => claim.polarity.startsWith("negative"))
      .reduce((sum, claim) => sum + claim.weight * (claim.strength === "strong" ? 2 : 1), 0);
    const status: ArbitrationCell["status"] =
      positiveIntensity > 0 && negativeIntensity > 0
        ? "DIVISIVE"
        : positiveIntensity > 0
          ? "aligned-positive"
          : "aligned-negative";
    return { axis, segment, claims: rows, positiveIntensity, negativeIntensity, status };
  });
  const divisiveCells = cells.filter((cell) => cell.status === "DIVISIVE");
  const sampleMedianScore = median(reviews.map((review) => review.rating != null && review.scale > 0 ? (review.rating / review.scale) * 10 : NaN).filter(Number.isFinite));
  const sampleWeight = reviews.reduce((sum, review) => sum + reviewWeight(review, anime, medianVoterScore), 0);
  const bias =
    medianVoterScore == null || sampleMedianScore == null
      ? "unknown"
      : sampleMedianScore < medianVoterScore - 0.75
        ? "sample-more-critical-than-voters"
        : sampleMedianScore > medianVoterScore + 0.75
          ? "sample-more-positive-than-voters"
          : "aligned";
  return {
    claims,
    cells,
    divisiveCells,
    majorDivisiveAxes: [...new Set(divisiveCells.filter((cell) => ["story", "characters", "pacing"].includes(cell.axis) || cell.segment !== "global").map((cell) => cell.axis))],
    bias,
    biasLabel:
      bias === "sample-more-critical-than-voters"
        ? "The review sample is more critical than the overall voter distribution."
        : bias === "sample-more-positive-than-voters"
          ? "The review sample is more positive than the overall voter distribution."
          : null,
    medianVoterScore,
    sampleMedianScore,
    sampleWeight,
  };
}
