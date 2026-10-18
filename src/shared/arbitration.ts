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
  publishedAnimeId: string;
  evaluatedAnimeId: string | null;
  axis: ArbitrationAxis;
  polarity: ClaimPolarity;
  causalArgument: string;
  segment: ArbitrationSegment;
  strength: "strong" | "weak";
  spoiler: boolean;
  visibleByDefault: boolean;
  evaluatesExternalSegment: boolean;
  objectRelevance: number;
  subjectivityPenalty: number;
  freshnessFactor: number;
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
  characters: /\b(characters?|cast|development|protagonist|relationships?|personnages?|relations?)\b/iu,
  pacing: /\b(pacing|slow|fast|rhythm|tempo|dragging|rythme|lent(?:eur)?|rapide)\b/iu,
  themes: /\b(theme|thematic|meaning|message|themes?|thèmes?|symbolism|racism|racial|class|war story|waifu[- ]?bait)\b/iu,
  CG: /\b(cg|cgi|3d|computer graphics|computer-generated)\b/iu,
};
const positiveWords =
  /\b(great|excellent|amazing|strong|brilliant|compelling|beautiful|best|works|effective|masterpiece|love|deep|réussi|magnifique|captivant|fort|brillant|chef-d'œuvre|profond)\b/iu;
const negativeWords =
  /\b(weak|bad|poor|terrible|boring|predictable|messy|fails?|ruined|disappointing|waste|bland|shallow|illogical|abysmal|paper[- ]thin|faible|mauvais|ennuyeux|prévisible|raté|décevant|gâché|superficiel)\b/iu;
const concessionWords = /\b(but|however|although|though|yet|mais|cependant|pourtant|malgré)\b/iu;

function segmentFor(text: string): ArbitrationSegment {
  if (/\b(part|partie|season|saison|cour|cours?)\s*(2|ii|two|deux)\b|\b(second|deuxième)\s+(part|season|saison)\b/iu.test(text))
    return "S2";
  if (/\b(part|partie|season|saison|cour|cours?)\s*(1|i|one|un|une)\b|\b(first|premi(?:ère|ere))\s+(part|season|saison)\b/iu.test(text))
    return "S1";
  if (/\b(film|movie|long[- ]?métrage)\b/iu.test(text)) return "film";
  return "global";
}

function segmentsFor(text: string): ArbitrationSegment[] {
  const mentionsBoth = /\b(part|partie|season|saison)\s*(1|i|one|un|une)\b[\s\S]{0,120}\b(part|partie|season|saison)\s*(2|ii|two|deux)\b/iu.test(text) ||
    /\b(part|partie|season|saison)\s*(2|ii|two|deux)\b[\s\S]{0,120}\b(part|partie|season|saison)\s*(1|i|one|un|une)\b/iu.test(text);
  const explicitScoreForBoth =
    /\b(part|partie|season|saison)\s*(1|i|one|un|une)\b[\s\S]{0,40}\b\d{1,2}\/10\b[\s\S]{0,100}\b(part|partie|season|saison)\s*(2|ii|two|deux)\b[\s\S]{0,40}\b\d{1,2}\/10\b/iu.test(text);
  if (mentionsBoth && !explicitScoreForBoth && /\b(unlike|contrary|compared|same as|than|from|contrairement|comparé)\b/iu.test(text))
    return ["S2"];
  const segments = new Set<ArbitrationSegment>();
  if (/\b(part|partie|season|saison|cour|cours?)\s*(1|i|one|un|une)\b|\b(first|premi(?:ère|ere))\s+(part|season|saison)\b/iu.test(text))
    segments.add("S1");
  if (/\b(part|partie|season|saison|cour|cours?)\s*(2|ii|two|deux)\b|\b(second|deuxième)\s+(part|season|saison)\b/iu.test(text))
    segments.add("S2");
  if (/\b(film|movie|long[- ]?métrage)\b/iu.test(text)) segments.add("film");
  return segments.size ? [...segments] : [segmentFor(text)];
}

function isSpoiler(text: string) {
  return /\b(spoiler|major spoiler|ending|finale|dies|death|reveals?|turns out|identity|meets?|met|rencontre|meurt|révèle|fin)\b/iu.test(text);
}

function objectRelevance(text: string) {
  const external = text.match(/\b(eromanga|ousama|demon slayer|naruto|other anime|another show|autre anime)\b/giu)?.length || 0;
  const sentences = text.split(/(?<=[.!?])\s+/u).filter(Boolean);
  const externalSentences = sentences.filter((sentence) =>
    /\b(eromanga|ousama|demon slayer|naruto|other anime|another show|autre anime)\b/iu.test(sentence),
  ).length;
  if (externalSentences >= 2 || (sentences.length > 0 && externalSentences / sentences.length >= 0.3))
    return 0.5;
  return external ? 0.75 : 1;
}

function subjectivityPenalty(text: string) {
  return /\b(for a reason unique to myself|no one shares my issue|only i|just my personal|je suis probablement le seul|probl[eè]me personnel)\b/iu.test(text)
    ? 0.5
    : 1;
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
  const lexicalPositive = positiveWords.test(axisContext);
  const lexicalNegative = negativeWords.test(axisContext);
  const positive = lexicalPositive || (!lexicalNegative && review.sentiment === "positive");
  const negative = lexicalNegative || (!lexicalPositive && review.sentiment === "negative");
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

function reviewWeight(review: Review, anime: Anime, median: number | null, text = review.text || "") {
  const utility = Math.max(1, review.helpfulVotes ?? (review.helpful ? 2 : 1));
  const score = review.rating != null && review.scale > 0 ? (review.rating / review.scale) * 10 : null;
  const alignment = score == null || median == null ? 0.75 : Math.max(0.25, 1 - Math.abs(score - median) / 10);
  const length = Math.min(1.5, Math.max(0.75, text.length / 400));
  const density = Math.min(1.5, 0.75 + (text.match(/\b(because|car|parce que|but|mais|however|cependant)\b/giu)?.length || 0) * 0.15);
  return utility * alignment * length * density * objectRelevance(text) * subjectivityPenalty(text);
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
  const reviewRelevance = objectRelevance(review.text);
  const reviewSubjectivity = subjectivityPenalty(review.text);
  return sentences.flatMap((sentence) => {
    const axes = ARBITRATION_AXES.filter((axis) => axisTerms[axis].test(sentence));
    if (!axes.length) return [];
    const segments = segmentsFor(sentence);
    return axes.flatMap((axis) =>
      segments.map((segment) => {
        const spoiler = isSpoiler(sentence);
        return {
          reviewId: review.id,
          publishedAnimeId: review.animeId,
          evaluatedAnimeId: review.evaluatedAnimeId ?? null,
          axis,
          polarity: polarity(review, sentence, axis),
          causalArgument: sentence.slice(0, 500),
          segment,
          strength: intensity(review, sentence),
          spoiler,
          visibleByDefault: !spoiler,
          evaluatesExternalSegment:
            review.evaluatedAnimeId != null &&
            review.evaluatedAnimeId !== review.animeId,
          objectRelevance: reviewRelevance,
          subjectivityPenalty: reviewSubjectivity,
          freshnessFactor: 1,
          weight: reviewWeight(review, anime, medianScore),
        };
      }),
    );
  });
}

export function arbitrateReviews(anime: Anime, reviews: Review[]): ArbitrationResult {
  const medianVoterScore = voterMedian(anime);
  const claims = reviews.flatMap((review) => extractPositionedClaims(review, anime));
  const visibleClaims = claims.filter(
    (claim) => claim.visibleByDefault && !claim.evaluatesExternalSegment,
  );
  const claimsByCell = new Map<string, PositionedClaim[]>();
  for (const claim of visibleClaims) {
    const key = `${claim.axis}:${claim.segment}`;
    const rows = claimsByCell.get(key) || [];
    rows.push(claim);
    claimsByCell.set(key, rows);
  }
  for (const rows of claimsByCell.values()) {
    const dates = rows.map((claim) => {
      const review = reviews.find((item) => item.id === claim.reviewId);
      return review?.publishedAt ? Date.parse(review.publishedAt) : NaN;
    }).filter(Number.isFinite);
    const oldest = dates.length ? Math.min(...dates) : 0;
    const newest = dates.length ? Math.max(...dates) : 0;
    for (const claim of rows) {
      const date = reviews.find((review) => review.id === claim.reviewId)?.publishedAt;
      const timestamp = date ? Date.parse(date) : NaN;
      claim.freshnessFactor =
        Number.isFinite(timestamp) && newest > oldest
          ? 0.85 + ((timestamp - oldest) / (newest - oldest)) * 0.15
          : 1;
      claim.weight *= claim.freshnessFactor;
    }
  }
  const keys = new Set([...visibleClaims.map((claim) => `${claim.axis}:${claim.segment}`)]);
  const cells: ArbitrationCell[] = [...keys].map((key) => {
    const [axis, segment] = key.split(":") as [ArbitrationAxis, ArbitrationSegment];
    const rows = visibleClaims.filter((claim) => claim.axis === axis && claim.segment === segment);
    const positiveIntensity = rows
      .filter((claim) => claim.polarity.startsWith("positive"))
      .reduce((sum, claim) => sum + claim.weight * (claim.polarity === "positive-but-minimized" ? 0.35 : 1) * (claim.strength === "strong" ? 2 : 1), 0);
    const negativeIntensity = rows
      .filter((claim) => claim.polarity.startsWith("negative"))
      .reduce((sum, claim) => sum + claim.weight * (claim.polarity === "negative-but-conceded" ? 0.35 : 1) * (claim.strength === "strong" ? 2 : 1), 0);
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
