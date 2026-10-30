import { describe, expect, it } from "vitest";
import {
  analyzeAnimeEvaluation,
  criterionConfidence,
  evaluationCriterionDefinitions,
  evaluationSample,
  finalizeAnimeEvaluation,
  type AnimeEvaluation,
  type CriterionResult,
} from "../src/shared/evaluation";
import {
  mixedEvaluationReviews,
  negativeEvaluationReviews,
  positiveEvaluationReviews,
} from "./fixtures";

describe("review-grounded anime evaluation", () => {
  it("scores all seven criteria when four reviews support every criterion", () => {
    const evaluation = analyzeAnimeEvaluation(positiveEvaluationReviews);
    expect(evaluation.availability).toBe("available");
    expect(evaluation.receivedReviews).toBe(4);
    expect(evaluation.usableReviews).toBe(4);
    expect(evaluation.criteria).toHaveLength(7);
    expect(evaluation.criteria.every((criterion) => criterion.score !== null)).toBe(
      true,
    );
    expect(evaluation.criteria.every((criterion) => criterion.evidenceCount >= 3)).toBe(
      true,
    );
    expect(evaluation.criteria.every((criterion) => criterion.confidence !== "insufficient")).toBe(
      true,
    );
    expect(evaluation.verdict.kind).toBe("WORTH_YOUR_TIME");
    expect(evaluation.verdict.label).toBe("Worth your time");
    expect(evaluation.verdict.score).toBe(9);
    expect(evaluation.strengths.length).toBeGreaterThan(0);
    expect(evaluation.criticisms).toEqual([]);
  });

  it("answers no for consistently negative evidence without inventing positives", () => {
    const evaluation = analyzeAnimeEvaluation(negativeEvaluationReviews);
    expect(evaluation.criteria.every((criterion) => criterion.score === 1)).toBe(
      true,
    );
    expect(evaluation.verdict.kind).toBe("PROBABLY_NOT_FOR_YOU");
    expect(evaluation.verdict.label).toBe("Probably not for you");
    expect(evaluation.verdict.score).toBe(1);
    expect(evaluation.criticisms.length).toBeGreaterThan(0);
    expect(evaluation.strengths).toEqual([]);
  });

  it("returns a taste-dependent verdict for genuinely mixed evidence", () => {
    const evaluation = analyzeAnimeEvaluation(mixedEvaluationReviews);
    expect(evaluation.criteria.every((criterion) => criterion.score === 5)).toBe(
      true,
    );
    expect(evaluation.verdict.kind).toBe("DEPENDS_ON_YOUR_TASTE");
    expect(evaluation.verdict.label).toBe("Depends on your taste");
    expect(evaluation.verdict.score).toBe(5);
    expect(evaluation.disagreements.length).toBe(3);
    expect(evaluation.criteria.every((criterion) => criterion.mixed === 4)).toBe(
      true,
    );
  });

  it("keeps unsupported criteria unscored instead of assigning zero", () => {
    const evaluation = analyzeAnimeEvaluation(positiveEvaluationReviews.slice(0, 2));
    expect(
      evaluation.criteria.every((criterion) => criterion.score === null),
    ).toBe(true);
    expect(
      evaluation.criteria.every(
        (criterion) => criterion.confidence === "insufficient",
      ),
    ).toBe(true);
    expect(evaluation.verdict.kind).toBe("NOT_ENOUGH_EVIDENCE");
    expect(evaluation.verdict.score).toBeNull();
    expect(evaluation.verdict.explanation).toContain("at least two");
  });

  it("uses partial and unavailable availability without fabricating criteria", () => {
    const partial = analyzeAnimeEvaluation(positiveEvaluationReviews, {
      sourceFailed: true,
    });
    expect(partial.availability).toBe("partial");
    expect(partial.verdict.kind).toBe("WORTH_YOUR_TIME");

    const unavailable = analyzeAnimeEvaluation([], { sourceFailed: true });
    expect(unavailable.availability).toBe("unavailable");
    expect(unavailable.usableReviews).toBe(0);
    expect(unavailable.verdict.kind).toBe("NOT_ENOUGH_EVIDENCE");
    expect(unavailable.verdict.score).toBeNull();
    expect(unavailable.criteria.every((criterion) => criterion.score === null)).toBe(
      true,
    );
  });

  it("excludes short and spoiler-marked reviews from every count", () => {
    const evaluation = analyzeAnimeEvaluation([
      ...positiveEvaluationReviews,
      {
        ...positiveEvaluationReviews[0]!,
        id: "short:1",
        text: "Too short.",
      },
      {
        ...positiveEvaluationReviews[1]!,
        id: "spoiler:1",
        spoiler: true,
      },
      {
        ...positiveEvaluationReviews[2]!,
        id: "low-rating:1",
        rating: 1,
        scale: 100,
      },
    ]);
    expect(evaluation.receivedReviews).toBe(7);
    expect(evaluation.usableReviews).toBe(4);
    expect(evaluation.excludedReviews).toBe(3);
    expect(evaluation.criteria.every((criterion) => criterion.evidenceCount === 4)).toBe(
      true,
    );
  });

  it("derives confidence from the number of distinct supporting reviews", () => {
    expect(criterionConfidence(0)).toBe("insufficient");
    expect(criterionConfidence(2)).toBe("insufficient");
    expect(criterionConfidence(3)).toBe("low");
    expect(criterionConfidence(4)).toBe("low");
    expect(criterionConfidence(7)).toBe("medium");
    expect(criterionConfidence(8)).toBe("high");
  });

  it("validates final verdicts centrally and rejects out-of-range scores", () => {
    const base = analyzeAnimeEvaluation(positiveEvaluationReviews);
    const criteria: CriterionResult[] = base.criteria.map((criterion, index) => ({
      ...criterion,
      score: index < 2 ? 8 : null,
      evidenceCount: index < 2 ? 4 : 0,
      positive: index < 2 ? 4 : 0,
      mixed: 0,
      negative: 0,
      evidence: criterion.evidence,
    }));
    const evaluation = finalizeAnimeEvaluation({
      availability: "available",
      receivedReviews: 4,
      usableReviews: 4,
      excludedReviews: 0,
      criteria,
      explanation: "  A grounded explanation with extra whitespace.  ",
    });
    expect(evaluation.verdict.kind).toBe("WORTH_YOUR_TIME");
    expect(evaluation.verdict.score).toBe(8);
    expect(evaluation.verdict.explanation).toBe(
      "A grounded explanation with extra whitespace.",
    );
    expect(evaluation.criteria.filter((criterion) => criterion.score !== null)).toHaveLength(
      2,
    );

    const invalid = criteria.map((criterion, index) =>
      index === 0 ? { ...criterion, score: 11 } : criterion,
    );
    expect(() =>
      finalizeAnimeEvaluation({
        availability: "available",
        receivedReviews: 4,
        usableReviews: 4,
        excludedReviews: 0,
        criteria: invalid,
      }),
    ).toThrow();
  });

  it("never lets an override replace the not-enough-evidence explanation", () => {
    const base = analyzeAnimeEvaluation([]);
    const evaluation = finalizeAnimeEvaluation({
      availability: "available",
      receivedReviews: 0,
      usableReviews: 0,
      excludedReviews: 0,
      criteria: base.criteria,
      explanation: "This should not appear.",
    });
    expect(evaluation.verdict.kind).toBe("NOT_ENOUGH_EVIDENCE");
    expect(evaluation.verdict.explanation).not.toContain("should not appear");
  });

  it("exposes stable, serializable criterion metadata and a diverse AI sample", () => {
    expect(evaluationCriterionDefinitions).toHaveLength(7);
    expect(evaluationCriterionDefinitions.map((item) => item.key)).toEqual(
      analyzeAnimeEvaluation([]).criteria.map((criterion) => criterion.key),
    );
    const sample = evaluationSample(positiveEvaluationReviews, 3);
    expect(sample).toHaveLength(3);
    expect(new Set(sample.map((review) => review.id)).size).toBe(3);
    expect(sample.map((review) => review.provider)).toEqual([
      "anilist",
      "myanimelist",
      "anilist",
    ]);
  });

  it("rounds only the public average, not every unsupported criterion", () => {
    const base: AnimeEvaluation = analyzeAnimeEvaluation(positiveEvaluationReviews);
    const criteria = base.criteria.map((criterion, index) =>
      index === 0
        ? { ...criterion, score: 7.26 }
        : index === 1
          ? { ...criterion, score: 7.24 }
          : { ...criterion, score: null },
    );
    const evaluation = finalizeAnimeEvaluation({
      availability: "available",
      receivedReviews: 4,
      usableReviews: 4,
      excludedReviews: 0,
      criteria,
    });
    expect(evaluation.verdict.score).toBe(7.3);
  });
});
