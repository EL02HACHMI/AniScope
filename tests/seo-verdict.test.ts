import { expect, it } from "vitest";
import { renderAnimeSEO } from "../server/seo";
import { statistics } from "../src/shared/analytics";
import { analyzeDecisionSignals } from "../src/shared/decision-signals";
import { analyzeAnimeEvaluation } from "../src/shared/evaluation";
import { calculateWorthScore } from "../src/shared/worth-score";
import {
  anime,
  positiveEvaluationReviews,
  review,
} from "./fixtures";

function snapshot() {
  return {
    anime: {
      ...anime,
      poster: "https://example.invalid/poster.jpg",
      warnings: [],
    },
    reviews: {
      items: positiveEvaluationReviews,
      hasNextPage: false,
      page: 1,
      warnings: [],
      coverage: "TEST FIXTURE",
    },
    stats: {
      ...statistics(positiveEvaluationReviews),
      distribution: anime.distribution,
      distributionSource: "anilist",
      warnings: [],
    },
    recommendations: { items: [], warnings: [] },
  };
}

const content = {
  language: "en" as const,
  status: "original" as const,
  title: anime.title,
  synopsis: "TEST FIXTURE synopsis with enough characters to be indexable. ".repeat(4),
  reviews: [{ id: review.id, text: review.text! }],
};

it("answers the decision query in the H1, the title and a FAQPage", () => {
  const evaluation = analyzeAnimeEvaluation(positiveEvaluationReviews);
  const verdict = {
    evaluation,
    decision: analyzeDecisionSignals(positiveEvaluationReviews),
    worth: calculateWorthScore(snapshot().anime, evaluation),
  };
  const page = renderAnimeSEO(
    snapshot(),
    content,
    "https://aniworth.example.invalid",
    "/anime/test-fixture-1",
    null,
    null,
    verdict,
  );
  expect(page.title).toMatch(/^Is .+ worth watching\?/);
  expect(page.title).toContain("— AniWorth");
  expect(page.html).toContain(`<h1>Is ${anime.title} worth watching?</h1>`);
  expect(page.html).toContain("Questions people ask");
  expect(page.html).toContain(
    `Does ${anime.title} have a satisfying ending?`,
  );
  expect(page.html).toContain(`When does ${anime.title} get good?`);
  expect(page.head).toContain('"@type":"FAQPage"');
  expect(page.head).toContain(
    `Does ${anime.title} have a satisfying ending?`,
  );
  expect(page.description.length).toBeLessThanOrEqual(160);
  const bootstrap = JSON.parse(page.bootstrap.match(/<script[^>]+>(.*?)<\/script>/s)![1]!);
  expect(bootstrap["/anime/test-fixture-1/evaluation"].worth).toEqual(verdict.worth);
});

it("does not recommend a trial of three episodes for a single movie", () => {
  const data = snapshot();
  const movie = { ...data.anime, format: "MOVIE", episodes: 1, episodeMinutes: 120 };
  const evaluation = analyzeAnimeEvaluation(positiveEvaluationReviews);
  const page = renderAnimeSEO(
    { ...data, anime: movie }, content, "https://example.invalid", "/anime/movie-1", null, null,
    { evaluation, worth: calculateWorthScore(movie, evaluation), decision: analyzeDecisionSignals([]) },
  );
  expect(page.html).toContain("About 2h");
  expect(page.html).not.toContain("trial");
  expect(page.head).not.toContain("trial");
});

it("never claims a verdict when the evidence is only a placeholder", () => {
  const page = renderAnimeSEO(
    snapshot(),
    content,
    "https://aniworth.example.invalid",
    "/anime/test-fixture-1",
  );
  expect(page.html).not.toContain("Questions people ask");
  expect(page.head).not.toContain("FAQPage");
  expect(page.title).toContain("review");
});
