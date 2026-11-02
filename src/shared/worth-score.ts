import { z } from "zod";
import { normalizeScore } from "./analytics.js";
import type { AnimeEvaluation } from "./evaluation.js";
import type { PassportRecord } from "./passport.js";
import type { Anime, Score } from "./types.js";

export const worthSignalKeys = [
  "quality",
  "confidence",
  "consistency",
  "bingeability",
  "personalFit",
] as const;

export type WorthSignalKey = (typeof worthSignalKeys)[number];

const signalSchema = z
  .object({
    key: z.enum(worthSignalKeys),
    label: z.string().min(1),
    weight: z.number().min(0).max(100),
    score: z.number().min(0).max(100).nullable(),
    basis: z.string().min(1),
  })
  .strict();

export const worthScoreSchema = z
  .object({
    version: z.literal(1),
    score: z.number().min(0).max(100).nullable(),
    coverage: z.number().min(0).max(100),
    provisional: z.boolean(),
    verdict: z
      .object({
        kind: z.enum(["WATCH", "MAYBE", "SKIP", "NOT_ENOUGH_DATA"]),
        label: z.enum(["Watch", "Maybe", "Skip", "Not enough data"]),
        explanation: z.string().min(1).max(360),
      })
      .strict(),
    rating: z
      .object({
        provider: z.string().nullable(),
        raw: z.number().min(0).max(100).nullable(),
        votes: z.number().int().nonnegative().nullable(),
        bayesian: z.number().min(0).max(100).nullable(),
        globalMean: z.number().min(0).max(10).nullable(),
        globalMeanSampleSize: z.number().int().nonnegative().nullable(),
        trustThreshold: z.number().int().positive(),
      })
      .strict(),
    retention: z
      .object({
        completion: z.number().min(0).max(100),
        steepestDrop: z.number().min(0).max(100),
        finaleDrop: z.number().min(0).max(100),
        points: z.number().int().min(3),
      })
      .strict()
      .nullable(),
    polarization: z
      .object({
        index: z.number().min(0).max(100),
        label: z.enum(["Broad agreement", "Mixed audience", "Highly divided"]),
        highShare: z.number().min(0).max(100),
        lowShare: z.number().min(0).max(100),
        explanation: z.string().min(1).max(240),
      })
      .strict()
      .nullable(),
    signals: z.array(signalSchema).length(5),
    methodology: z.string().min(1),
  })
  .strict();

export type WorthScore = z.infer<typeof worthScoreSchema>;
export type WorthSignal = z.infer<typeof signalSchema>;

export interface EpisodeRetentionPoint {
  episode: number;
  viewers: number;
}

export interface WorthScoreOptions {
  /** A real catalogue wide mean on the shared 0 to 10 scale. */
  globalMean?: number | null;
  globalMeanSampleSize?: number | null;
  trustThreshold?: number;
  personalFit?: number | null;
  retention?: EpisodeRetentionPoint[] | null;
}

const weights: Record<WorthSignalKey, number> = {
  quality: 40,
  confidence: 20,
  consistency: 15,
  bingeability: 15,
  personalFit: 10,
};

const labels: Record<WorthSignalKey, string> = {
  quality: "Adjusted quality",
  confidence: "Rating confidence",
  consistency: "Audience consistency",
  bingeability: "Episode retention",
  personalFit: "Personal fit",
};

function round(value: number, precision = 1) {
  const factor = 10 ** precision;
  return Math.round(value * factor) / factor;
}

function clamp(value: number, min = 0, max = 100) {
  return Math.min(max, Math.max(min, value));
}

function composeSignals(
  signals: WorthSignal[],
  rating: WorthScore["rating"],
) {
  const available = signals.filter(
    (signal): signal is WorthSignal & { score: number } => signal.score !== null,
  );
  const coverage = available.reduce((sum, signal) => sum + signal.weight, 0);
  const score =
    coverage > 0
      ? round(
          available.reduce(
            (sum, signal) => sum + signal.score * signal.weight,
            0,
          ) / coverage,
        )
      : null;
  const lowSampleRawRating =
    rating.bayesian === null &&
    rating.raw !== null &&
    (rating.votes === null || rating.votes < rating.trustThreshold);
  let kind: WorthScore["verdict"]["kind"] = "NOT_ENOUGH_DATA";
  let label: WorthScore["verdict"]["label"] = "Not enough data";
  let explanation =
    "AniWorth does not have enough independent signals to issue a composite recommendation.";
  if (score !== null && coverage >= 40) {
    if (score >= 75) {
      kind = "WATCH";
      label = "Watch";
      const caveats = [
        lowSampleRawRating
          ? rating.votes === null
            ? "its public rating has no vote count"
            : `its public rating has ${rating.votes} votes, below the ${rating.trustThreshold}-vote confidence threshold`
          : null,
        coverage < 60
          ? `only ${coverage}% of the weighted signals are available`
          : null,
      ].filter((note): note is string => note !== null);
      explanation = caveats.length
        ? `The available weighted signals produce ${score}/100. This is provisional: ${caveats.join(" and ")}.`
        : `The available weighted signals produce ${score}/100.`;
    } else if (score < 55) {
      kind = "SKIP";
      label = "Skip";
      explanation = `The supported signals produce ${score}/100, below AniWorth's recommendation range.`;
    } else {
      kind = "MAYBE";
      label = "Maybe";
      explanation = `The supported signals produce ${score}/100, in the middle of AniWorth's recommendation range.`;
    }
  }
  return {
    score,
    coverage,
    provisional: coverage < 100 || lowSampleRawRating,
    verdict: { kind, label, explanation },
  };
}

/** IMDb style shrinkage. Inputs and output use the same score scale. */
export function bayesianAverage(
  rating: number,
  votes: number,
  globalMean: number,
  trustThreshold = 100,
) {
  if (
    ![rating, votes, globalMean, trustThreshold].every(Number.isFinite) ||
    votes < 0 ||
    trustThreshold <= 0
  )
    throw new Error("Invalid Bayesian average input");
  return (
    (votes / (votes + trustThreshold)) * rating +
    (trustThreshold / (votes + trustThreshold)) * globalMean
  );
}

/** 95 percent Wilson lower bound for a binomial positive share. */
export function wilsonLowerBound(positive: number, total: number, z = 1.96) {
  if (
    ![positive, total, z].every(Number.isFinite) ||
    total <= 0 ||
    positive < 0 ||
    positive > total ||
    z <= 0
  )
    throw new Error("Invalid Wilson score input");
  const proportion = positive / total;
  const zSquared = z * z;
  return (
    (proportion + zSquared / (2 * total) -
      z *
        Math.sqrt(
          (proportion * (1 - proportion) + zSquared / (4 * total)) / total,
        )) /
    (1 + zSquared / total)
  );
}

function usableDistribution(anime: Anime) {
  const rows = anime.distribution.filter(
    (row) =>
      Number.isFinite(row.score) &&
      Number.isInteger(row.count) &&
      row.score >= 0 &&
      row.count > 0,
  );
  if (!rows.length) return [];
  const maximum = Math.max(...rows.map((row) => row.score));
  const scale = maximum <= 10 ? 10 : maximum <= 100 ? 100 : null;
  if (!scale) return [];
  return rows.map((row) => ({
    score: (row.score / scale) * 10,
    count: row.count,
  }));
}

function primaryRating(anime: Anime, distributionVotes: number): Score | null {
  const candidates = anime.scores.filter((row) => {
    try {
      normalizeScore(row.value, row.scale);
      return true;
    } catch {
      return false;
    }
  });
  const origin = (provider: string) =>
    ["jikan", "tenrai", "myanimelist"].includes(provider)
      ? "myanimelist"
      : provider;
  const detailProvider = origin(anime.id.split(":")[0] || "");
  const aligned = distributionVotes
    ? candidates.filter((row) => origin(row.provider) === detailProvider)
    : [];
  return (
    (aligned.length ? aligned : candidates)
      .slice()
      .sort(
        (left, right) =>
          (right.votes ?? (distributionVotes || 0)) -
          (left.votes ?? (distributionVotes || 0)),
      )[0] || null
  );
}

export function analyzeEpisodeRetention(points: EpisodeRetentionPoint[]) {
  const valid = [...new Map(
    points
      .filter(
        (point) =>
          Number.isInteger(point.episode) &&
          point.episode > 0 &&
          Number.isFinite(point.viewers) &&
          point.viewers > 0,
      )
      .map((point) => [point.episode, point]),
  ).values()].sort((left, right) => left.episode - right.episode);
  if (valid.length < 3) return null;
  const first = valid[0]!.viewers;
  const completion = clamp((valid.at(-1)!.viewers / first) * 100);
  const drops = valid.slice(1).map((point, index) =>
    clamp(
      ((valid[index]!.viewers - point.viewers) / valid[index]!.viewers) * 100,
    ),
  );
  const steepestDrop = Math.max(0, ...drops);
  const finaleDrop = drops.at(-1) || 0;
  return {
    completion: round(completion),
    steepestDrop: round(steepestDrop),
    finaleDrop: round(finaleDrop),
    points: valid.length,
    score: round(completion * 0.6 + (100 - steepestDrop) * 0.4),
  };
}

/**
 * Local only preference score. At least three relevant past ratings are needed,
 * and newer ratings receive exp minus days over decay period weight.
 */
export interface ImportedFitRating {
  genres: string[];
  rating: number;
}

export function personalFitFromPassport(
  anime: Anime,
  passport: PassportRecord,
  now = new Date(),
  decayDays = 180,
  imported?: ImportedFitRating[],
) {
  if (!Number.isFinite(decayDays) || decayDays <= 0) return null;
  const targetGenres = new Set(anime.genres.map((genre) => genre.toLowerCase()));
  const sharesGenre = (genres: string[]) =>
    genres.some((genre) => targetGenres.has(genre.toLowerCase()));
  const localRelevant = passport.ratings.filter(
    (rating) => rating.id !== anime.id && sharesGenre(rating.genres),
  );
  const importedRelevant = (imported || [])
    .filter((entry) => sharesGenre(entry.genres) && entry.rating > 0)
    .map((entry) => ({
      rating: Math.min(10, Math.max(1, entry.rating)),
      // Imported entries are recent and therefore get full decay weight.
      ratedAt: now.toISOString(),
    }));
  const relevant = [...localRelevant, ...importedRelevant];
  if (relevant.length < 3) return null;
  let weighted = 0;
  let totalWeight = 0;
  for (const rating of relevant) {
    const timestamp = Date.parse(rating.ratedAt);
    if (!Number.isFinite(timestamp)) continue;
    const days = Math.max(0, (now.getTime() - timestamp) / 86400000);
    const weight = Math.exp(-days / decayDays);
    weighted += rating.rating * 10 * weight;
    totalWeight += weight;
  }
  return totalWeight > 0 ? round(weighted / totalWeight) : null;
}

export function calculateWorthScore(
  anime: Anime,
  evaluation: AnimeEvaluation,
  options: WorthScoreOptions = {},
): WorthScore {
  const trustThreshold = Math.max(1, Math.round(options.trustThreshold || 100));
  const distribution = usableDistribution(anime);
  const distributionVotes = distribution.reduce((sum, row) => sum + row.count, 0);
  const rating = primaryRating(anime, distributionVotes);
  const raw = rating ? normalizeScore(rating.value, rating.scale) * 10 : null;
  const votes = rating ? rating.votes ?? (distributionVotes || null) : null;
  const validGlobalMean =
    options.globalMean != null &&
    Number.isFinite(options.globalMean) &&
    options.globalMean >= 0 &&
    options.globalMean <= 10
      ? options.globalMean
      : null;
  const bayesian =
    raw !== null && votes !== null && validGlobalMean !== null
      ? round(
          bayesianAverage(raw / 10, votes, validGlobalMean, trustThreshold) * 10,
        )
      : null;

  const reviewQuality =
    evaluation.verdict.score === null ? null : evaluation.verdict.score * 10;
  const publicQuality = bayesian ?? raw;
  const quality =
    publicQuality !== null && reviewQuality !== null
      ? round(publicQuality * 0.65 + reviewQuality * 0.35)
      : publicQuality ?? reviewQuality;
  const qualityBasis =
    publicQuality !== null && reviewQuality !== null
      ? `${bayesian !== null ? "Bayesian rating" : "Raw source rating"} blended with the seven review criteria.`
      : publicQuality !== null
        ? `${bayesian !== null ? "Bayesian rating" : "Raw source rating"}; review criteria are not sufficiently supported.`
        : reviewQuality !== null
          ? "Seven review criteria; no usable public rating is available."
          : "No supported public rating or review criterion score is available.";

  let confidence: number | null = null;
  let consistency: number | null = null;
  let polarization: WorthScore["polarization"] = null;
  if (distributionVotes > 0) {
    const positiveVotes = distribution
      .filter((row) => row.score >= 7)
      .reduce((sum, row) => sum + row.count, 0);
    confidence = round(wilsonLowerBound(positiveVotes, distributionVotes) * 100);
    const mean =
      distribution.reduce((sum, row) => sum + row.score * row.count, 0) /
      distributionVotes;
    const deviation = Math.sqrt(
      distribution.reduce(
        (sum, row) => sum + (row.score - mean) ** 2 * row.count,
        0,
      ) / distributionVotes,
    );
    consistency = round(clamp((1 - deviation / 5) * 100));
    const highShare =
      (distribution
        .filter((row) => row.score >= 8)
        .reduce((sum, row) => sum + row.count, 0) /
        distributionVotes) *
      100;
    const lowShare =
      (distribution
        .filter((row) => row.score <= 5)
        .reduce((sum, row) => sum + row.count, 0) /
        distributionVotes) *
      100;
    const index = round(clamp((deviation / 5) * 100));
    const highlyDivided = index >= 45 && highShare >= 18 && lowShare >= 18;
    const mixedAudience = !highlyDivided && index >= 30;
    polarization = {
      index,
      label: highlyDivided
        ? "Highly divided"
        : mixedAudience
          ? "Mixed audience"
          : "Broad agreement",
      highShare: round(highShare),
      lowShare: round(lowShare),
      explanation: highlyDivided
        ? "High and low ratings both hold substantial shares. This is not a simple middle score."
        : mixedAudience
          ? "The rating spread shows meaningful disagreement, but not a clear love it or hate it split."
          : "Ratings cluster closely enough that the public score reflects broad agreement.",
    };
  }

  const retention = options.retention
    ? analyzeEpisodeRetention(options.retention)
    : null;
  const personalFit =
    options.personalFit != null && Number.isFinite(options.personalFit)
      ? round(clamp(options.personalFit))
      : null;

  const signals: WorthSignal[] = [
    {
      key: "quality",
      label: labels.quality,
      weight: weights.quality,
      score: quality === null ? null : round(quality),
      basis: qualityBasis,
    },
    {
      key: "confidence",
      label: labels.confidence,
      weight: weights.confidence,
      score: confidence,
      basis:
        confidence === null
          ? "A complete rating distribution is needed for the Wilson lower bound."
          : `Wilson lower bound from ${distributionVotes.toLocaleString("en-US")} distribution votes.` ,
    },
    {
      key: "consistency",
      label: labels.consistency,
      weight: weights.consistency,
      score: consistency,
      basis:
        consistency === null
          ? "A rating distribution is needed to measure audience spread."
          : "Higher values mean ratings cluster more closely together.",
    },
    {
      key: "bingeability",
      label: labels.bingeability,
      weight: weights.bingeability,
      score: retention?.score ?? null,
      basis: retention
        ? `${retention.completion}% reached the last tracked episode; the steepest relative drop was ${retention.steepestDrop}%.`
        : "Episode by episode viewing data is not available yet.",
    },
    {
      key: "personalFit",
      label: labels.personalFit,
      weight: weights.personalFit,
      score: personalFit,
      basis:
        personalFit === null
          ? "Rate at least three anime with shared genres to unlock a local, time weighted fit."
          : "Computed locally from relevant ratings, with recent choices weighted more heavily.",
    },
  ];
  const ratingContext: WorthScore["rating"] = {
    provider: rating?.provider || null,
    raw: raw === null ? null : round(raw),
    votes,
    bayesian,
    globalMean: validGlobalMean,
    globalMeanSampleSize:
      validGlobalMean !== null && options.globalMeanSampleSize != null
        ? Math.max(0, Math.round(options.globalMeanSampleSize))
        : null,
    trustThreshold,
  };
  const composite = composeSignals(signals, ratingContext);

  return worthScoreSchema.parse({
    version: 1,
    ...composite,
    rating: ratingContext,
    retention: retention
      ? {
          completion: retention.completion,
          steepestDrop: retention.steepestDrop,
          finaleDrop: retention.finaleDrop,
          points: retention.points,
        }
      : null,
    polarization,
    signals,
    methodology:
      "Worth It Score uses adjusted quality at 40%, Wilson confidence at 20%, audience consistency at 15%, episode retention at 15% and personal fit at 10%. Missing signals remain unavailable and the visible coverage reports how much of the model is active.",
  });
}

/** Preserve server only signals while adding an optional browser local fit. */
export function personalizeWorthScore(
  base: WorthScore,
  personalFit: number | null,
): WorthScore {
  if (personalFit === null) return base;
  const score = round(clamp(personalFit));
  const signals = base.signals.map((signal) =>
    signal.key === "personalFit"
      ? {
          ...signal,
          score,
          basis:
            "Computed locally from relevant ratings, with recent choices weighted more heavily.",
        }
      : signal,
  );
  return worthScoreSchema.parse({
    ...base,
    ...composeSignals(signals, base.rating),
    signals,
  });
}
