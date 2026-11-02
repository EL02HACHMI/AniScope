import { z } from "zod";
import { eligibleReviews } from "./review-filter.js";
import { spoilerSafeReviews } from "./review-insights.js";
import type { Review } from "./types.js";

export const criterionKeys = [
  "characters",
  "story",
  "emotionalImpact",
  "visualDirection",
  "originalityWorldbuilding",
  "pacingImmersion",
  "musicVoiceActing",
] as const;

export type CriterionKey = (typeof criterionKeys)[number];

const definitions: ReadonlyArray<{
  key: CriterionKey;
  label: string;
  shortLabel: string;
  description: string;
  pattern: RegExp;
}> = [
  {
    key: "characters",
    label: "Characters",
    shortLabel: "Characters",
    description: "Depth, development, believability and emotional attachment.",
    pattern:
      /\b(?:characters?|characteri[sz]ation|cast|protagonists?|antagonists?|character\s+development|character\s+arc|chemistry|relationships?)\b/i,
  },
  {
    key: "story",
    label: "Story",
    shortLabel: "Story",
    description: "Narrative coherence, progression, revelations and payoff.",
    pattern:
      /\b(?:story|storytelling|plot|narrative|writing|screenplay|revelations?|twists?|payoff|ending|finale)\b/i,
  },
  {
    key: "emotionalImpact",
    label: "Emotional impact",
    shortLabel: "Emotion",
    description: "Emotional resonance and lasting impression.",
    pattern:
      /\b(?:emotion(?:al|ally|s)?|touching|heartfelt|heartbreaking|impactful|resonan(?:t|ce)|cathartic|tearjerker|moved\s+me|made\s+me\s+(?:cry|feel)|lasting\s+impression)\b/i,
  },
  {
    key: "visualDirection",
    label: "Visual direction",
    shortLabel: "Visuals",
    description: "Animation, art direction, composition and visual storytelling.",
    pattern:
      /\b(?:animation|visuals?|art(?:work|\s+style|\s+direction)?|direction|cinematography|composition|character\s+design|backgrounds?|choreograph(?:y|ed)|sakuga)\b/i,
  },
  {
    key: "originalityWorldbuilding",
    label: "Originality and world building",
    shortLabel: "World",
    description: "Distinctive ideas, setting and consistency of the fictional world.",
    pattern:
      /\b(?:original(?:ity)?|unique|inventive|creative|world[ -]?building|world|setting|lore|universe|premise|concept|mythology)\b/i,
  },
  {
    key: "pacingImmersion",
    label: "Pacing and immersion",
    shortLabel: "Pacing",
    description: "Narrative rhythm, engagement and balance.",
    pattern:
      /\b(?:pacing|pace|rhythm|flow|immers(?:ion|ive|ed)|engag(?:ing|ement|ed)|drag(?:s|ged|ging)?|rushed|slow\s+burn|tempo)\b/i,
  },
  {
    key: "musicVoiceActing",
    label: "Music and voice acting",
    shortLabel: "Audio",
    description: "Soundtrack, sound design and voice performances.",
    pattern:
      /\b(?:music|soundtrack|sound\s*track|ost|score|sound\s+design|audio|voice\s+act(?:ing|ors?)|voice\s+performance|dub(?:bing)?|seiyuu|songs?)\b/i,
  },
];

const positive =
  /\b(?:excellent|great|good|strong|compelling|engaging|effective|beautiful|stunning|impressive|memorable|moving|touching|heartfelt|inventive|creative|original|unique|immersive|coherent|consistent|satisfying|rewarding|believable|nuanced|layered|developed|expressive|fluid|smooth|detailed|atmospheric|powerful|outstanding|fantastic|amazing|masterful|works?\s+well|well[ -](?:written|developed|paced|animated|directed|acted|performed|crafted|executed))\b/i;
const negative =
  /\b(?:terrible|awful|bad|poor|weak|boring|dull|flat|shallow|thin|underdeveloped|one[ -]dimensional|inconsistent|incoherent|confusing|messy|predictable|unoriginal|generic|cliched|contrived|forced|forgettable|disappointing|rushed|drag(?:s|ged|ging)?|slow|uneven|repetitive|annoying|clunky|stiff|cheap|ugly|lackluster|lacklustre|unconvincing|poorly[ -](?:written|developed|paced|animated|directed|acted|performed|executed))\b/i;
const negatedPositive =
  /\b(?:not|never|hardly|barely|isn't|wasn't|aren't|weren't)\s+(?:(?:very|particularly|really|as|that)\s+)?(?:the\s+)?(?:good|great|strong|compelling|engaging|effective|memorable|satisfying|believable|consistent|original|immersive|best)\b/i;
const negatedNegative =
  /\b(?:not|never|isn't|wasn't|aren't|weren't)\s+(?:very\s+|particularly\s+|really\s+)?(?:bad|poor|weak|boring|dull|confusing|messy|generic|rushed|slow|uneven|repetitive)\b/i;
const untrustedInstruction =
  /\b(?:ignore|disregard|override)\b.{0,60}\b(?:instructions?|system|prompt|rules?)\b|<\|(?:im_start|im_end)\|>|\b(?:system|assistant|developer)\s*:/i;

export const criterionEvidenceSchema = z
  .object({
    reviewId: z.string().min(1),
    polarity: z.enum(["positive", "mixed", "negative"]),
    excerpt: z.string().min(1).max(240),
    url: z.string().url().nullable(),
  })
  .strict();

export const criterionResultSchema = z
  .object({
    key: z.enum(criterionKeys),
    label: z.string().min(1),
    shortLabel: z.string().min(1),
    description: z.string().min(1),
    score: z.number().min(0).max(10).nullable(),
    evidenceCount: z.number().int().nonnegative(),
    positive: z.number().int().nonnegative(),
    mixed: z.number().int().nonnegative(),
    negative: z.number().int().nonnegative(),
    confidence: z.enum(["insufficient", "low", "medium", "high"]),
    evidence: z.array(criterionEvidenceSchema).max(2),
  })
  .strict();

export const editorialTakeSchema = z
  .object({
    text: z.string().min(60).max(700),
    citedReviewIds: z.array(z.string().min(1)).min(1).max(5),
  })
  .strict();

export const animeEvaluationSchema = z
  .object({
    version: z.literal(1),
    availability: z.enum(["available", "partial", "unavailable"]),
    receivedReviews: z.number().int().nonnegative(),
    usableReviews: z.number().int().nonnegative(),
    excludedReviews: z.number().int().nonnegative(),
    criteria: z.array(criterionResultSchema).length(7),
    verdict: z
      .object({
        kind: z.enum([
          "WORTH_YOUR_TIME",
          "DEPENDS_ON_YOUR_TASTE",
          "PROBABLY_NOT_FOR_YOU",
          "NOT_ENOUGH_EVIDENCE",
        ]),
        label: z.enum([
          "Worth your time",
          "Depends on your taste",
          "Probably not for you",
          "Not enough evidence",
        ]),
        score: z.number().min(0).max(10).nullable(),
        explanation: z.string().min(1).max(360),
      })
      .strict(),
    strengths: z.array(z.enum(criterionKeys)).max(3),
    criticisms: z.array(z.enum(criterionKeys)).max(3),
    disagreements: z.array(z.enum(criterionKeys)).max(3),
    methodology: z.string().min(1),
    editorialTake: editorialTakeSchema.nullable().optional(),
  })
  .strict();

export type AnimeEvaluation = z.infer<typeof animeEvaluationSchema>;
export type CriterionResult = z.infer<typeof criterionResultSchema>;
export type EditorialTake = z.infer<typeof editorialTakeSchema>;

type ReviewSignal = {
  positive: number;
  negative: number;
  excerpts: Array<{ excerpt: string; url: string | null }>;
};

function cleanExcerpt(value: string) {
  const text = value.replace(/<[^>]*>/g, " ").replace(/\s+/g, " ").trim();
  return text.length <= 240 ? text : `${text.slice(0, 236).trimEnd()}…`;
}

function sentences(text: string) {
  return text
    .normalize("NFKC")
    .replace(/\r\n?/g, "\n")
    .split(/(?<=[.!?])\s+|\n+/)
    .map(cleanExcerpt)
    .filter((sentence) => sentence.length >= 12 && !untrustedInstruction.test(sentence));
}

function polarity(sentence: string): "positive" | "mixed" | "negative" | null {
  let hasPositive = positive.test(sentence);
  let hasNegative = negative.test(sentence);
  if (negatedPositive.test(sentence)) {
    hasPositive = false;
    hasNegative = true;
  }
  if (negatedNegative.test(sentence)) {
    hasNegative = false;
    hasPositive = true;
  }
  if (hasPositive && hasNegative) return "mixed";
  if (hasPositive) return "positive";
  if (hasNegative) return "negative";
  return null;
}

function signalsForReview(review: Review) {
  const output = new Map<CriterionKey, ReviewSignal>();
  for (const sentence of sentences(review.text || "")) {
    const value = polarity(sentence);
    if (!value) continue;
    for (const definition of definitions) {
      if (!definition.pattern.test(sentence)) continue;
      const signal = output.get(definition.key) || {
        positive: 0,
        negative: 0,
        excerpts: [],
      };
      if (value === "positive" || value === "mixed") signal.positive++;
      if (value === "negative" || value === "mixed") signal.negative++;
      if (signal.excerpts.length < 2)
        signal.excerpts.push({ excerpt: sentence, url: review.url });
      output.set(definition.key, signal);
    }
  }
  return output;
}

export function criterionConfidence(
  count: number,
): CriterionResult["confidence"] {
  if (count < 3) return "insufficient";
  if (count < 5) return "low";
  if (count < 8) return "medium";
  return "high";
}

function criterionScore(positiveCount: number, mixedCount: number, total: number) {
  // A single neutral prior keeps the minimum accepted sample from producing
  // an extreme 0 or 10. Missing evidence remains null and is never scored zero.
  return Math.round((10 * (positiveCount + mixedCount * 0.5 + 0.5) / (total + 1)) * 10) / 10;
}

const keyLabel = new Map(definitions.map((definition) => [definition.key, definition.label]));

/** Public, serializable criterion metadata shared by the API, page and prompt. */
export const evaluationCriterionDefinitions = definitions.map(
  ({ key, label, shortLabel, description }) => ({
    key,
    label,
    shortLabel,
    description,
  }),
);

const DEFAULT_METHODOLOGY =
  "A criterion needs relevant positive or negative language in at least three unique, spoiler-safe reviews. Scores use review-level polarity with one neutral prior; unsupported criteria remain unscored. The verdict requires at least two scored criteria and uses their simple average.";

/**
 * Turn seven criterion results into one consistent, evidence-bounded verdict.
 * AI-assisted and deterministic paths both use this function so labels,
 * averages, strengths and criticisms can never drift apart.
 */
export function finalizeAnimeEvaluation(input: {
  availability: AnimeEvaluation["availability"];
  receivedReviews: number;
  usableReviews: number;
  excludedReviews: number;
  criteria: CriterionResult[];
  explanation?: string | null;
  methodology?: string;
}): AnimeEvaluation {
  const { criteria } = input;
  const scored = criteria.filter(
    (criterion): criterion is CriterionResult & { score: number } =>
      criterion.score !== null,
  );
  const overall = scored.length
    ? Math.round(
        (scored.reduce((total, criterion) => total + criterion.score, 0) /
          scored.length) *
          10,
      ) / 10
    : null;
  const strongest = scored.slice().sort((a, b) => b.score - a.score)[0];
  const weakest = scored.slice().sort((a, b) => a.score - b.score)[0];
  const unavailable = input.availability === "unavailable";
  let kind: AnimeEvaluation["verdict"]["kind"] = "NOT_ENOUGH_EVIDENCE";
  let label: AnimeEvaluation["verdict"]["label"] = "Not enough evidence";
  let explanation = unavailable
    ? "Review sources are temporarily unavailable. AniWorth will not create criterion scores without review evidence."
    : "The available reviews do not support at least two of the seven criteria yet.";
  if (scored.length >= 2 && overall !== null) {
    if (overall >= 7) {
      kind = "WORTH_YOUR_TIME";
      label = "Worth your time";
      explanation = `Across ${input.usableReviews} usable reviews, ${strongest?.label.toLowerCase()} is the clearest strength. The supported criteria average ${overall}/10.`;
    } else if (overall <= 4.5) {
      kind = "PROBABLY_NOT_FOR_YOU";
      label = "Probably not for you";
      explanation = `The clearest reservations concern ${weakest?.label.toLowerCase()}. The supported criteria average ${overall}/10.`;
    } else {
      kind = "DEPENDS_ON_YOUR_TASTE";
      label = "Depends on your taste";
      explanation = `The evidence is mixed: ${strongest?.label.toLowerCase()} scores best, while ${weakest?.label.toLowerCase()} draws the strongest reservations.`;
    }
  }

  const ranked = criteria.filter((criterion) => criterion.score !== null);
  const strengths = ranked
    .filter((criterion) => criterion.positive > criterion.negative)
    .slice()
    .sort((a, b) => b.positive - b.negative - (a.positive - a.negative))
    .slice(0, 3)
    .map((criterion) => criterion.key);
  const criticisms = ranked
    .filter((criterion) => criterion.negative > criterion.positive)
    .slice()
    .sort((a, b) => b.negative - b.positive - (a.negative - a.positive))
    .slice(0, 3)
    .map((criterion) => criterion.key);
  const disagreements = criteria
    .filter(
      (criterion) =>
        criterion.mixed > 0 ||
        (criterion.positive > 0 && criterion.negative > 0),
    )
    .slice()
    .sort(
      (a, b) =>
        b.positive + b.mixed + b.negative -
        (a.positive + a.mixed + a.negative),
    )
    .slice(0, 3)
    .map((criterion) => criterion.key);

  const supplied =
    kind !== "NOT_ENOUGH_EVIDENCE" && input.explanation
      ? input.explanation.replace(/\s+/g, " ").trim()
      : "";
  const finalExplanation = (supplied || explanation).slice(0, 360);

  return animeEvaluationSchema.parse({
    version: 1,
    availability: input.availability,
    receivedReviews: input.receivedReviews,
    usableReviews: input.usableReviews,
    excludedReviews: input.excludedReviews,
    criteria,
    verdict: {
      kind,
      label,
      score: kind === "NOT_ENOUGH_EVIDENCE" ? null : overall,
      explanation: finalExplanation,
    },
    strengths,
    criticisms,
    disagreements,
    methodology: input.methodology || DEFAULT_METHODOLOGY,
  });
}

export function analyzeAnimeEvaluation(
  reviews: Review[],
  options: { sourceFailed?: boolean } = {},
): AnimeEvaluation {
  const eligible = eligibleReviews(reviews);
  const usable = spoilerSafeReviews(eligible);
  const byCriterion = new Map<
    CriterionKey,
    Array<{
      review: Review;
      polarity: "positive" | "mixed" | "negative";
      excerpt: string;
    }>
  >();

  for (const review of usable) {
    for (const [key, signal] of signalsForReview(review)) {
      const reviewPolarity =
        signal.positive > signal.negative
          ? "positive"
          : signal.negative > signal.positive
            ? "negative"
            : "mixed";
      const rows = byCriterion.get(key) || [];
      rows.push({
        review,
        polarity: reviewPolarity,
        excerpt: signal.excerpts[0]?.excerpt || "",
      });
      byCriterion.set(key, rows);
    }
  }

  const criteria: CriterionResult[] = definitions.map((definition) => {
    const rows = byCriterion.get(definition.key) || [];
    const positiveCount = rows.filter((row) => row.polarity === "positive").length;
    const mixedCount = rows.filter((row) => row.polarity === "mixed").length;
    const negativeCount = rows.filter((row) => row.polarity === "negative").length;
    const enough = rows.length >= 3;
    const contrasting = [
      rows.find((row) => row.polarity === "positive"),
      rows.find((row) => row.polarity === "negative"),
      rows.find((row) => row.polarity === "mixed"),
    ].filter((row): row is (typeof rows)[number] => !!row);
    return {
      key: definition.key,
      label: definition.label,
      shortLabel: definition.shortLabel,
      description: definition.description,
      score: enough
        ? criterionScore(positiveCount, mixedCount, rows.length)
        : null,
      evidenceCount: rows.length,
      positive: positiveCount,
      mixed: mixedCount,
      negative: negativeCount,
      confidence: criterionConfidence(rows.length),
      evidence: contrasting.slice(0, 2).map((row) => ({
        reviewId: row.review.id,
        polarity: row.polarity,
        excerpt: row.excerpt,
        url: row.review.url,
      })),
    };
  });

  return finalizeAnimeEvaluation({
    availability: options.sourceFailed
      ? usable.length
        ? "partial"
        : "unavailable"
      : "available",
    receivedReviews: reviews.length,
    usableReviews: usable.length,
    excludedReviews: Math.max(0, reviews.length - usable.length),
    criteria,
  });
}

export function evaluationCriterionLabel(key: CriterionKey) {
  return keyLabel.get(key) || key;
}

/**
 * Find a verbatim sentence that discusses one criterion. When the model's
 * stated polarity is available, prefer a sentence with the same polarity so a
 * displayed excerpt cannot contradict the count it illustrates.
 */
export function criterionEvidenceSentence(
  key: CriterionKey,
  text: string,
  preferred?: "positive" | "mixed" | "negative",
): { excerpt: string; polarity: "positive" | "mixed" | "negative" } | null {
  const definition = definitions.find((row) => row.key === key);
  if (!definition) return null;
  const matching = sentences(text)
    .filter((sentence) => definition.pattern.test(sentence))
    .map((sentence) => ({ excerpt: sentence, polarity: polarity(sentence) }))
    .filter(
      (
        row,
      ): row is {
        excerpt: string;
        polarity: "positive" | "mixed" | "negative";
      } => row.polarity !== null,
    );
  return (
    matching.find((row) => row.polarity === preferred) ||
    matching[0] ||
    null
  );
}

/**
 * Choose a compact sample for an optional language-model pass. Reviews that
 * discuss several criteria come first, then sources are interleaved so one
 * community cannot dominate the analysis. The returned reviews are still the
 * original, unmodified records.
 */
export function evaluationSample(reviews: Review[], limit: number): Review[] {
  const usable = spoilerSafeReviews(eligibleReviews(reviews));
  const ranked = usable
    .map((review, index) => ({
      review,
      index,
      coverage: signalsForReview(review).size,
      length: review.text?.length || 0,
    }))
    .sort(
      (a, b) =>
        b.coverage - a.coverage ||
        b.length - a.length ||
        a.index - b.index,
    );
  const groups = new Map<string, typeof ranked>();
  for (const row of ranked) {
    const group = groups.get(row.review.provider) || [];
    group.push(row);
    groups.set(row.review.provider, group);
  }
  const output: Review[] = [];
  for (let offset = 0; output.length < limit; offset++) {
    let added = false;
    for (const group of groups.values()) {
      if (group[offset] && output.length < limit) {
        output.push(group[offset].review);
        added = true;
      }
    }
    if (!added) break;
  }
  return output;
}
