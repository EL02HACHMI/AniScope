import { analyzeDecisionSignals } from "../src/shared/decision-signals.js";
import type { DecisionSignals } from "../src/shared/decision-signals.js";
import type { AnimeEvaluation } from "../src/shared/evaluation.js";
import type { Anime, Review } from "../src/shared/types.js";
import {
  calculateWorthScore,
  type WorthScore,
} from "../src/shared/worth-score.js";
import { evaluateAnimeReviews } from "./evaluation.js";
import { env } from "./config.js";
import { cachedFor } from "./lib.js";

export type AnimeVerdict = {
  evaluation: AnimeEvaluation;
  worth: WorthScore;
  decision: DecisionSignals;
};

const CACHE_TTL = 30 * 60000;

/**
 * Server-side verdict used by the crawlable HTML. It is the exact same
 * deterministic pipeline as the public API, so a crawler and a reader never see
 * two different stories. The optional model pass stays behind
 * `AI_PUBLIC_VERDICTS` and is disabled in tests.
 */
export async function verdictFor(
  key: string,
  anime: Anime,
  reviews: Review[],
  options: { sourceFailed?: boolean; allowAI?: boolean } = {},
): Promise<AnimeVerdict> {
  return cachedFor(`anime-verdict-html:${key}`, CACHE_TTL, async () => {
    const evaluation = await evaluateAnimeReviews(key, reviews, {
      sourceFailed: options.sourceFailed,
      allowAI:
        options.allowAI === true &&
        env.NODE_ENV !== "test" &&
        env.AI_PUBLIC_VERDICTS,
    });
    return {
      evaluation,
      decision: analyzeDecisionSignals(reviews),
      worth: calculateWorthScore(anime, evaluation, {
        globalMean: env.WORTH_GLOBAL_MEAN,
        globalMeanSampleSize: env.WORTH_GLOBAL_MEAN_SAMPLE_SIZE,
        trustThreshold: env.WORTH_TRUST_THRESHOLD,
      }),
    };
  });
}
