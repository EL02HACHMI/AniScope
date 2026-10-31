import { beforeEach, expect, it, vi } from "vitest";
import { anime, positiveEvaluationReviews } from "./fixtures";
import { analyzeAnimeEvaluation } from "../src/shared/evaluation";
import { analyzeDecisionSignals } from "../src/shared/decision-signals";
import { calculateWorthScore } from "../src/shared/worth-score";

vi.mock("../server/seo", async (original) => ({
  ...await original<typeof import("../server/seo")>(),
  animeSnapshot: vi.fn(),
}));
vi.mock("../server/anime-verdict", () => ({ verdictFor: vi.fn() }));

import { animeSnapshot } from "../server/seo";
import { verdictFor } from "../server/anime-verdict";
import { compareSEO } from "../server/compare-seo";
import { statistics } from "../src/shared/analytics";

beforeEach(() => {
  vi.mocked(animeSnapshot).mockImplementation(async (key) => ({
    anime: {
      ...anime,
      id: key,
      malId: key === "anilist:1" ? 1 : 2,
      title: key === "anilist:1" ? "TEST FIXTURE Alpha" : "TEST FIXTURE Beta",
      poster: "https://example.invalid/poster.jpg",
      warnings: [],
      episodes: key === "anilist:1" ? 12 : 24,
      episodeMinutes: key === "anilist:1" ? null : 24,
    },
    reviews: {
      items: positiveEvaluationReviews,
      page: 1,
      hasNextPage: false,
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
  }));
  vi.mocked(verdictFor).mockImplementation(async (key) => {
    const evaluation = analyzeAnimeEvaluation(positiveEvaluationReviews);
    const worth = calculateWorthScore(anime, evaluation);
    return {
      evaluation: {
        ...evaluation,
        criteria: evaluation.criteria.map((row, index) => ({
          ...row,
          score: key === "anilist:1" ? (index === 0 ? 9 : 5) : 8,
        })),
      },
      decision: analyzeDecisionSignals(positiveEvaluationReviews),
      worth: {
        ...worth,
        score: key === "anilist:1" ? 90 : 80,
        signals: worth.signals.map((row, index) => ({
          ...row,
          score: index === 0 ? (key === "anilist:1" ? 90 : 80) : null,
        })),
      },
    };
  });
});

async function page() {
  return compareSEO("anilist:1", "anilist:2", "https://example.invalid");
}

it("keeps the score leader separate from the round winner in HTML and FAQ", async () => {
  const result = await page();
  expect(result.html).toContain("TEST FIXTURE Alpha leads on the AniWorth score (90/100 against 80/100)");
  const rounds = "Scored rounds: TEST FIXTURE Alpha 2, TEST FIXTURE Beta 6, 0 ties; 4 metrics unavailable.";
  expect(result.html).toContain(rounds);
  expect(result.head).toContain(rounds);
  expect(result.html).not.toContain("and on the evidence");
  expect(result.html).toContain("<td>9/10</td>");
  expect(result.html).toContain("<td>90/100</td>");
  expect(result.redirect).toBe("/compare/test-fixture-alpha-1-vs-test-fixture-beta-2");
});

it("labels estimated runtimes in the structured answer as well as the body", async () => {
  const result = await page();
  const faq = JSON.parse(result.head.match(/<script[^>]+>(.*?)<\/script>/s)![1]!);
  const runtime = faq.mainEntity[1].acceptedAnswer.text as string;
  expect(runtime).toContain("4h 48m against 9h 36m");
  expect(runtime).toContain("estimated runtime");
  expect(result.html).toContain(runtime);
});

it("keeps unsupported scores null without awarding a winner", async () => {
  vi.mocked(verdictFor).mockImplementation(async () => {
    const evaluation = analyzeAnimeEvaluation([]);
    return {
      evaluation,
      worth: calculateWorthScore({ ...anime, scores: [], distribution: [] }, evaluation),
      decision: analyzeDecisionSignals([]),
    };
  });
  const result = await page();
  expect(result.html).toContain("Neither title has enough supported signals");
  expect(result.html).toContain("12 metrics unavailable");
  expect(result.html).not.toContain("<td>0/100</td>");
  const bootstrap = JSON.parse(result.bootstrap.match(/<script[^>]+>(.*?)<\/script>/s)![1]!);
  expect(bootstrap["/anime/test-fixture-alpha-1/evaluation"].worth.score).toBeNull();
});
