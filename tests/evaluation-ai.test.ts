import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  analyzeAnimeEvaluation,
  criterionKeys,
  type AnimeEvaluation,
} from "../src/shared/evaluation";
import type { Review } from "../src/shared/types";
import {
  evaluateAnimeReviews,
  mergeAIEvaluation,
  type AIEvaluationDraft,
} from "../server/evaluation";
import {
  mixedEvaluationReviews,
  positiveEvaluationReviews,
} from "./fixtures";

const { requestAI, aiConfigured } = vi.hoisted(() => ({
  requestAI: vi.fn(),
  aiConfigured: vi.fn(() => true),
}));

vi.mock("../server/ai", () => ({ requestAI, aiConfigured }));

function draftFor(
  reviews: Review[],
  overrides: Partial<AIEvaluationDraft> = {},
): AIEvaluationDraft {
  return {
    summary:
      "Viewers consistently praise the characters and the story while noting some uneven pacing.",
    criteria: criterionKeys.map((key) => ({
      key,
      score: 8,
      evidence: reviews.slice(0, 3).map((review) => ({
        reviewId: review.id,
        polarity: "positive" as const,
        excerpt: "fixture excerpt",
      })),
    })),
    ...overrides,
  };
}

beforeEach(() => {
  requestAI.mockReset();
  aiConfigured.mockReset();
  aiConfigured.mockReturnValue(true);
});

describe("AI-assisted evaluation merge", () => {
  it("accepts only reviewed criteria with verified review sentences", () => {
    const base = analyzeAnimeEvaluation(positiveEvaluationReviews);
    const draft = draftFor(positiveEvaluationReviews);
    const merged = mergeAIEvaluation(base, positiveEvaluationReviews, draft);
    expect(merged.verdict.kind).toBe("WORTH_YOUR_TIME");
    expect(merged.verdict.score).toBe(8.7);
    expect(merged.verdict.explanation).toContain("Viewers consistently praise");
    expect(merged.criteria.every((criterion) => criterion.score === 8.7)).toBe(
      true,
    );
    expect(merged.criteria.every((criterion) => criterion.evidenceCount === 3)).toBe(
      true,
    );
    expect(
      merged.criteria.every((criterion) =>
        criterion.evidence.every((evidence) =>
          positiveEvaluationReviews.some((review) =>
            (review.text || "").includes(evidence.excerpt.replace(/…$/, "")),
          ),
        ),
      ),
    ).toBe(true);
  });

  it("anchors a model score to the polarity of its cited evidence", () => {
    const base = analyzeAnimeEvaluation(mixedEvaluationReviews);
    const draft = draftFor(mixedEvaluationReviews, {
      criteria: criterionKeys.map((key) => ({
        key,
        score: 10,
        evidence: mixedEvaluationReviews.slice(0, 3).map((review) => ({
          reviewId: review.id,
          polarity: "positive" as const,
          excerpt: "fixture excerpt",
        })),
      })),
    });
    const merged = mergeAIEvaluation(base, mixedEvaluationReviews, draft);
    expect(merged.criteria.every((criterion) => criterion.score === 8.3)).toBe(
      true,
    );
    expect(merged.criteria.every((criterion) => criterion.mixed === 3)).toBe(true);
  });

  it("rejects unknown review ids and keeps the deterministic evidence", () => {
    const base = analyzeAnimeEvaluation(positiveEvaluationReviews);
    const draft = draftFor(positiveEvaluationReviews, {
      criteria: criterionKeys.map((key) => ({
        key,
        score: 10,
        evidence: [
          { reviewId: "missing:1", polarity: "positive", excerpt: "fixture" },
          { reviewId: "missing:2", polarity: "positive", excerpt: "fixture" },
          { reviewId: "missing:3", polarity: "positive", excerpt: "fixture" },
        ],
      })),
    });
    expect(mergeAIEvaluation(base, positiveEvaluationReviews, draft)).toEqual(base);
  });

  it("rejects duplicated criterion keys instead of guessing", () => {
    const base = analyzeAnimeEvaluation(positiveEvaluationReviews);
    const draft = draftFor(positiveEvaluationReviews);
    const criteria = draft.criteria.map((row, index) =>
      index === 1 ? { ...row, key: "characters" as const } : row,
    );
    expect(
      mergeAIEvaluation(base, positiveEvaluationReviews, { ...draft, criteria }),
    ).toEqual(base);
  });

  it("keeps deterministic criteria when the model returns a null score", () => {
    const base = analyzeAnimeEvaluation(positiveEvaluationReviews);
    const draft = draftFor(positiveEvaluationReviews, {
      criteria: criterionKeys.map((key) => ({
        key,
        score: null,
        evidence: [],
      })),
    });
    expect(mergeAIEvaluation(base, positiveEvaluationReviews, draft)).toEqual(base);
  });

  it("never publishes provider names from a generated summary", () => {
    const base = analyzeAnimeEvaluation(positiveEvaluationReviews);
    const draft = draftFor(positiveEvaluationReviews, {
      summary:
        "AniList and MyAnimeList viewers agree that the characters are excellent and the story is strong.",
    });
    const merged = mergeAIEvaluation(base, positiveEvaluationReviews, draft);
    expect(merged.verdict.explanation.toLowerCase()).not.toContain("anilist");
    expect(merged.verdict.explanation.toLowerCase()).not.toContain("myanimelist");
  });
});

describe("AI evaluation pipeline", () => {
  it("caches one model request per identical review fingerprint", async () => {
    const key = `anilist:ai-cache-${Math.random().toString(36).slice(2)}`;
    requestAI.mockResolvedValue(draftFor(positiveEvaluationReviews));
    const first = await evaluateAnimeReviews(key, positiveEvaluationReviews, {
      allowAI: true,
    });
    const second = await evaluateAnimeReviews(key, positiveEvaluationReviews, {
      allowAI: true,
    });
    expect(requestAI).toHaveBeenCalledTimes(1);
    expect(second).toEqual(first);
    expect(first.verdict.score).toBe(8.7);
  });

  it("falls back to the deterministic result when the provider fails", async () => {
    const key = `anilist:ai-failure-${Math.random().toString(36).slice(2)}`;
    requestAI.mockRejectedValueOnce(new Error("TEST FIXTURE provider down"));
    const result = await evaluateAnimeReviews(key, positiveEvaluationReviews, {
      allowAI: true,
    });
    expect(result.verdict.score).toBe(9);
    expect(result.verdict.explanation).toContain("Across 4 usable reviews");
  });

  it("falls back when the model output fails validation", async () => {
    const key = `anilist:ai-invalid-${Math.random().toString(36).slice(2)}`;
    requestAI.mockResolvedValueOnce({ summary: "short", criteria: [] });
    const result = await evaluateAnimeReviews(key, positiveEvaluationReviews, {
      allowAI: true,
    });
    expect(result.verdict.score).toBe(9);
    expect(result.criteria.every((criterion) => criterion.score === 9)).toBe(true);
  });

  it("does not call the model when AI is disabled", async () => {
    aiConfigured.mockReturnValueOnce(false);
    const key = `anilist:ai-disabled-${Math.random().toString(36).slice(2)}`;
    const result = await evaluateAnimeReviews(key, positiveEvaluationReviews, {
      allowAI: true,
    });
    expect(requestAI).not.toHaveBeenCalled();
    expect(result.verdict.score).toBe(9);
  });

  it("does not call the model for insufficient evidence", async () => {
    const key = `anilist:ai-insufficient-${Math.random().toString(36).slice(2)}`;
    const result = await evaluateAnimeReviews(
      key,
      positiveEvaluationReviews.slice(0, 2),
      { allowAI: true },
    );
    expect(requestAI).not.toHaveBeenCalled();
    expect(result.verdict.kind).toBe("NOT_ENOUGH_EVIDENCE");
  });

  it("preserves deterministic source failure metadata through a model pass", async () => {
    const key = `anilist:ai-partial-${Math.random().toString(36).slice(2)}`;
    requestAI.mockResolvedValue(draftFor(positiveEvaluationReviews));
    const result = await evaluateAnimeReviews(key, positiveEvaluationReviews, {
      allowAI: true,
      sourceFailed: true,
    });
    expect(result.availability).toBe("partial");
    expect(result.verdict.score).toBe(8.7);
  });

  it("returns an unavailable evaluation when every source fails", async () => {
    const key = `anilist:ai-unavailable-${Math.random().toString(36).slice(2)}`;
    const result = await evaluateAnimeReviews(key, [], {
      allowAI: true,
      sourceFailed: true,
    });
    expect(result.availability).toBe("unavailable");
    expect(result.verdict.kind).toBe("NOT_ENOUGH_EVIDENCE");
    expect(requestAI).not.toHaveBeenCalled();
  });

  it("accepts a model verdict only after the review sample is trustworthy", async () => {
    const key = `anilist:ai-short-${Math.random().toString(36).slice(2)}`;
    requestAI.mockResolvedValue(draftFor(positiveEvaluationReviews));
    const result = await evaluateAnimeReviews(
      key,
      positiveEvaluationReviews.slice(0, 2),
      { allowAI: true },
    );
    expect(result).not.toEqual({} as AnimeEvaluation);
    expect(result.verdict.score).toBeNull();
    expect(requestAI).not.toHaveBeenCalled();
  });
});
