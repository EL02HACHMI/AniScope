import { describe, expect, it } from "vitest";
import { analyzeAnimeEvaluation } from "../src/shared/evaluation";
import { emptyPassport } from "../src/shared/passport";
import {
  analyzeEpisodeRetention,
  bayesianAverage,
  calculateWorthScore,
  personalFitFromPassport,
  personalizeWorthScore,
  wilsonLowerBound,
} from "../src/shared/worth-score";
import { anime, positiveEvaluationReviews } from "./fixtures";

const evaluation = analyzeAnimeEvaluation(positiveEvaluationReviews);

describe("Worth It Score statistics", () => {
  it("shrinks a small sample toward the documented catalogue mean", () => {
    const small = bayesianAverage(8.9, 38, 7, 100);
    const established = bayesianAverage(8.5, 50_000, 7, 100);
    expect(small).toBeCloseTo(7.523, 3);
    expect(established).toBeCloseTo(8.497, 3);
    expect(small).toBeLessThan(established);
  });

  it("uses the Wilson lower bound rather than the raw positive share", () => {
    expect(wilsonLowerBound(9, 10)).toBeCloseTo(0.596, 3);
    expect(wilsonLowerBound(900, 1000)).toBeCloseTo(0.88, 2);
    expect(wilsonLowerBound(9, 10)).toBeLessThan(0.9);
  });

  it("penalizes the steepest relative episode drop", () => {
    const stable = analyzeEpisodeRetention([
      { episode: 1, viewers: 1000 },
      { episode: 2, viewers: 950 },
      { episode: 3, viewers: 930 },
      { episode: 4, viewers: 900 },
    ]);
    const cliff = analyzeEpisodeRetention([
      { episode: 1, viewers: 1000 },
      { episode: 2, viewers: 900 },
      { episode: 3, viewers: 850 },
      { episode: 4, viewers: 400 },
    ]);
    expect(stable?.score).toBe(92);
    expect(cliff?.steepestDrop).toBeCloseTo(52.9, 1);
    expect(cliff?.finaleDrop).toBeCloseTo(52.9, 1);
    expect(cliff?.score).toBeLessThan(45);
  });

  it("keeps retention unavailable with fewer than three real points", () => {
    expect(
      analyzeEpisodeRetention([
        { episode: 1, viewers: 100 },
        { episode: 2, viewers: 80 },
      ]),
    ).toBeNull();
  });
});

describe("Worth It Score composition", () => {
  it("activates Bayesian quality when a real catalogue prior is supplied", () => {
    const worth = calculateWorthScore(anime, evaluation, {
      globalMean: 7,
      globalMeanSampleSize: 25_000,
      trustThreshold: 100,
    });
    expect(worth.rating.raw).toBe(85);
    expect(worth.rating.bayesian).toBeCloseTo(75.6, 1);
    expect(worth.rating.votes).toBe(60);
    expect(worth.coverage).toBe(75);
    expect(worth.score).toBeGreaterThan(80);
    expect(worth.verdict.kind).toBe("WATCH");
    expect(worth.signals.find((signal) => signal.key === "bingeability")?.score).toBeNull();
  });

  it("keeps a high composite score as Watch and marks a thin sample provisional", () => {
    const worth = calculateWorthScore(anime, evaluation);
    expect(worth.rating.bayesian).toBeNull();
    expect(worth.rating.globalMean).toBeNull();
    expect(worth.verdict.kind).toBe("WATCH");
    expect(worth.verdict.explanation).toContain("provisional");
    expect(worth.polarization?.label).toBe("Broad agreement");
  });

  it("distinguishes a polarized audience from an ordinary middle score", () => {
    const polarized = calculateWorthScore(
      {
        ...anime,
        scores: [
          {
            ...anime.scores[0]!,
            value: 7,
            scale: 10,
            votes: 1000,
          },
        ],
        distribution: [
          { score: 4, count: 500 },
          { score: 10, count: 500 },
        ],
      },
      evaluation,
      { globalMean: 7 },
    );
    expect(polarized.polarization?.label).toBe("Highly divided");
    expect(polarized.polarization?.highShare).toBe(50);
    expect(polarized.polarization?.lowShare).toBe(50);
    expect(polarized.polarization?.index).toBe(60);
  });

  it("uses real retention without turning absent personal data into zero", () => {
    const worth = calculateWorthScore(anime, evaluation, {
      globalMean: 7,
      retention: [
        { episode: 1, viewers: 1000 },
        { episode: 2, viewers: 920 },
        { episode: 3, viewers: 850 },
        { episode: 4, viewers: 380 },
      ],
    });
    expect(worth.coverage).toBe(90);
    expect(worth.retention?.finaleDrop).toBeGreaterThan(50);
    expect(worth.signals.find((signal) => signal.key === "personalFit")?.score).toBeNull();
  });

  it("preserves server distribution signals when adding local personal fit", () => {
    const server = calculateWorthScore(anime, evaluation, { globalMean: 7 });
    const personalized = personalizeWorthScore(server, 92);
    expect(personalized.coverage).toBe(85);
    expect(
      personalized.signals.find((signal) => signal.key === "confidence")?.score,
    ).toBe(
      server.signals.find((signal) => signal.key === "confidence")?.score,
    );
    expect(
      personalized.signals.find((signal) => signal.key === "personalFit")?.score,
    ).toBe(92);
  });

  it("returns no composite verdict when no input signal is supported", () => {
    const emptyAnime = { ...anime, scores: [], distribution: [] };
    const emptyEvaluation = analyzeAnimeEvaluation([]);
    const worth = calculateWorthScore(emptyAnime, emptyEvaluation);
    expect(worth.score).toBeNull();
    expect(worth.coverage).toBe(0);
    expect(worth.verdict.kind).toBe("NOT_ENOUGH_DATA");
    expect(worth.signals.every((signal) => signal.score === null)).toBe(true);
  });
});

describe("local time weighted personal fit", () => {
  it("weights newer relevant ratings more heavily and ignores unrelated genres", () => {
    const base = emptyPassport();
    const now = new Date("2026-10-30T00:00:00Z");
    const passport = {
      ...base,
      ratings: [
        {
          id: "anime:recent",
          publicPath: "/anime/recent",
          title: "Recent",
          poster: null,
          genres: ["Sci-Fi"],
          rating: 10,
          ratedAt: "2026-10-29T00:00:00Z",
        },
        {
          id: "anime:old",
          publicPath: "/anime/old",
          title: "Old",
          poster: null,
          genres: ["Sci-Fi"],
          rating: 2,
          ratedAt: "2025-10-30T00:00:00Z",
        },
        {
          id: "anime:middle",
          publicPath: "/anime/middle",
          title: "Middle",
          poster: null,
          genres: ["Sci-Fi"],
          rating: 8,
          ratedAt: "2026-08-01T00:00:00Z",
        },
        {
          id: "anime:unrelated",
          publicPath: "/anime/unrelated",
          title: "Unrelated",
          poster: null,
          genres: ["Romance"],
          rating: 1,
          ratedAt: "2026-10-30T00:00:00Z",
        },
      ],
    };
    const fit = personalFitFromPassport(anime, passport, now, 180);
    expect(fit).not.toBeNull();
    expect(fit!).toBeGreaterThan(75);
  });

  it("requires three relevant local ratings", () => {
    const passport = emptyPassport();
    expect(personalFitFromPassport(anime, passport)).toBeNull();
  });

  it("combines imported history with local ratings for personal fit", () => {
    const now = new Date("2026-11-01T00:00:00Z");
    const passport = {
      version: 1 as const,
      viewed: [],
      watchlist: [],
      ratings: [
        {
          id: "anime:a",
          publicPath: "/anime/a",
          title: "A",
          poster: null,
          genres: ["Sci-Fi"],
          rating: 8,
          ratedAt: "2026-10-01T00:00:00Z",
        },
      ],
    };
    const fit = personalFitFromPassport(anime, passport, now, 180, [
      { genres: ["Sci-Fi", "Drama"], rating: 7 },
      { genres: ["Sci-Fi"], rating: 6 },
    ]);
    expect(fit).not.toBeNull();
    // Imported entries count toward the minimum of three relevant titles.
    expect(fit!).toBeGreaterThan(60);
    expect(fit!).toBeLessThanOrEqual(100);
  });
});
