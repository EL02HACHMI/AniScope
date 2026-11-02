import { beforeEach, describe, expect, it, vi } from "vitest";
import {
  analyzeAnimeEvaluation,
  criterionKeys,
  type AnimeEvaluation,
} from "../src/shared/evaluation";
import type { Review } from "../src/shared/types";
import { calculateWorthScore } from "../src/shared/worth-score";
import {
  editorialEvidenceFor,
  evaluateAnimeReviews,
  mergeAIEvaluation,
  type AIEvaluationDraft,
} from "../server/evaluation";
import {
  anime,
  mixedEvaluationReviews,
  positiveEvaluationReviews,
} from "./fixtures";

const { requestAI, aiConfigured } = vi.hoisted(() => ({
  requestAI: vi.fn(),
  aiConfigured: vi.fn(() => true),
}));

vi.mock("../server/ai", () => ({ requestAI, aiConfigured }));

const takeText =
  "Believable relationships give the story's twists their weight. We would recommend this for viewers who want a character drama, with the animation and music reinforcing that emotional pull.";

function takeFor(reviews: Review[]) {
  return {
    text: takeText,
    evidenceIds: [editorialEvidenceFor(reviews)[0].id],
  };
}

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
    take: takeFor(reviews),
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
    const merged = mergeAIEvaluation(base, positiveEvaluationReviews, draft);
    expect(merged).toEqual({ ...base, editorialTake: merged.editorialTake });
    expect(merged.editorialTake?.text).toBe(takeText);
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
    const merged = mergeAIEvaluation(base, positiveEvaluationReviews, draft);
    expect(merged).toEqual({ ...base, editorialTake: merged.editorialTake });
    expect(merged.editorialTake?.text).toBe(takeText);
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

  it("publishes the editorial take with the verified review citations", () => {
    const base = analyzeAnimeEvaluation(positiveEvaluationReviews);
    const merged = mergeAIEvaluation(
      base,
      positiveEvaluationReviews,
      draftFor(positiveEvaluationReviews),
    );
    expect(merged.editorialTake).toEqual({
      text: takeText,
      citedReviewIds: [positiveEvaluationReviews[0].id],
    });
  });

  it("keeps every score and verdict identical with or without the editorial layer", () => {
    const base = analyzeAnimeEvaluation(positiveEvaluationReviews);
    const draft = draftFor(positiveEvaluationReviews);
    const withTake = mergeAIEvaluation(base, positiveEvaluationReviews, draft);
    const withoutTake = mergeAIEvaluation(base, positiveEvaluationReviews, {
      ...draft,
      take: undefined,
    });
    expect(withTake).toEqual({
      ...withoutTake,
      editorialTake: withTake.editorialTake,
    });
    expect(calculateWorthScore(anime, withTake)).toEqual(
      calculateWorthScore(anime, withoutTake),
    );
  });

  it("rejects an unknown evidence reference even alongside a real one", () => {
    const base = analyzeAnimeEvaluation(positiveEvaluationReviews);
    const take = takeFor(positiveEvaluationReviews);
    take.evidenceIds.push("invented-evidence-id");
    const merged = mergeAIEvaluation(
      base,
      positiveEvaluationReviews,
      draftFor(positiveEvaluationReviews, { take }),
    );
    expect(merged.editorialTake).toBeUndefined();
    expect(merged.verdict.score).toBe(8.7);
  });

  it("does not let the model supply its own quotes or review IDs", () => {
    const base = analyzeAnimeEvaluation(positiveEvaluationReviews);
    const take = {
      ...takeFor(positiveEvaluationReviews),
      citedReviewIds: ["invented-review"],
      evidence: [{ quote: "Nobody supplied this quotation." }],
    };
    const merged = mergeAIEvaluation(
      base,
      positiveEvaluationReviews,
      draftFor(positiveEvaluationReviews, { take }),
    );
    expect(merged.editorialTake).toBeUndefined();
  });

  it("prepares only source excerpts from the text sent to the model", () => {
    const evidence = editorialEvidenceFor(positiveEvaluationReviews);
    expect(evidence.length).toBeGreaterThan(0);
    expect(new Set(evidence.map((row) => row.id)).size).toBe(evidence.length);
    for (const row of evidence) {
      const source = positiveEvaluationReviews.find(
        (review) => review.id === row.reviewId,
      )!;
      expect(source.text!.slice(0, 3000)).toContain(row.quote);
    }
    expect(
      editorialEvidenceFor([{
        ...positiveEvaluationReviews[0],
        text: "x".repeat(3000) + " The characters are excellent and believable.",
      }]),
    ).toEqual([]);
    expect(editorialEvidenceFor([])).toEqual([]);
  });

  it("deduplicates citation IDs without inflating the displayed review count", () => {
    const base = analyzeAnimeEvaluation(positiveEvaluationReviews);
    const take = takeFor(positiveEvaluationReviews);
    const excerpts = editorialEvidenceFor(positiveEvaluationReviews).filter(
      (row) => row.reviewId === positiveEvaluationReviews[0].id,
    );
    take.evidenceIds.push(excerpts[1].id, take.evidenceIds[0]);
    const merged = mergeAIEvaluation(
      base,
      positiveEvaluationReviews,
      draftFor(positiveEvaluationReviews, { take }),
    );
    expect(merged.editorialTake?.citedReviewIds).toEqual([
      positiveEvaluationReviews[0].id,
    ]);
  });

  it("excludes inline spoiler blocks from editorial evidence", () => {
    const reviews = [{
      ...positiveEvaluationReviews[0],
      text: "~!The final story arc is excellent because of the villain's surprising death.!~ The music is excellent and the voices are expressive.",
    }];
    const evidence = editorialEvidenceFor(reviews);
    expect(evidence.length).toBeGreaterThan(0);
    expect(evidence.every((row) => !row.quote.includes("death"))).toBe(true);
    expect(editorialEvidenceFor([{
      ...reviews[0],
      text: "~!The final story arc is excellent because of the villain's surprising death.",
    }])).toEqual([]);
  });

  it("rejects stitched source prose even when the references and editorial voice are valid", () => {
    const quote = "The characters are believable because their relationships develop through ordinary conversations rather than speeches.";
    const reviews = positiveEvaluationReviews.map((review, index) => ({
      ...review,
      text: index === 0 ? `${quote} ${review.text}` : review.text,
    }));
    const take = {
      text: `${quote} We recommend this to viewers who enjoy character drama.`,
      evidenceIds: [editorialEvidenceFor(reviews)[0].id],
    };
    expect(editorialEvidenceFor(reviews)[0].quote).toBe(quote);
    const merged = mergeAIEvaluation(
      analyzeAnimeEvaluation(reviews), reviews, draftFor(reviews, { take }),
    );
    expect(merged.editorialTake).toBeUndefined();
    expect(merged.verdict.score).toBe(8.7);
  });

  it.each([
    "Overall, the show earns its place through patient character work and a finale that pays off what it sets up.",
    "Les personnages sont excellents et l'histoire est vraiment forte, nous vous le recommandons sans hésiter.",
    "AniList viewers love the story, the music, and the emotional character drama that gives it such depth.",
    "Too short.",
    "x".repeat(701),
    "Believable relationships give the story its emotional weight. Recommended for viewers who want a character drama.",
    'The finale is described as "so lame", weakening the ending. We would recommend it to viewers who enjoy an inventive premise.',
    "The finale is described as “so lame”, weakening the ending. We would recommend it to viewers who enjoy an inventive premise.",
  ])("rejects invalid editorial prose without dropping valid criteria: %.40s", (text) => {
    const base = analyzeAnimeEvaluation(positiveEvaluationReviews);
    const draft = draftFor(positiveEvaluationReviews, {
      take: { ...takeFor(positiveEvaluationReviews), text },
    });
    const merged = mergeAIEvaluation(base, positiveEvaluationReviews, draft);
    expect(merged.editorialTake).toBeUndefined();
    expect(merged.verdict.score).toBe(8.7);
  });
});

describe("AI evaluation pipeline", () => {
  it.each([null, "not an object", { text: "too short" }])(
    "retains valid criteria when take is malformed: %j",
    async (take) => {
      requestAI.mockResolvedValueOnce(draftFor(positiveEvaluationReviews, { take }));
      const result = await evaluateAnimeReviews(
        `anilist:ai-bad-take-${Math.random()}`,
        positiveEvaluationReviews,
        { allowAI: true },
      );
      expect(result.editorialTake).toBeUndefined();
      expect(result.verdict.score).toBe(8.7);
      expect(requestAI).toHaveBeenCalledTimes(1);
    },
  );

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
    expect(requestAI.mock.calls[0][1].editorialEvidence).toEqual(
      editorialEvidenceFor(positiveEvaluationReviews),
    );
    const takeSchema = requestAI.mock.calls[0][3].schema.properties.take;
    expect(takeSchema.anyOf).toContainEqual({ type: "null" });
    expect(takeSchema.anyOf[0].properties.evidenceIds.items.enum).toEqual(
      requestAI.mock.calls[0][1].editorialEvidence.map(
        (row: { id: string }) => row.id,
      ),
    );
    expect(second).toEqual(first);
    expect(first.verdict.score).toBe(8.7);
    expect(first.editorialTake?.text).toBe(takeText);
  });

  it("allows only a null take when no editorial excerpt can be supplied", async () => {
    const reviews = positiveEvaluationReviews.map((review, index) => ({
      ...review,
      text: `I saw this on television in ${2010 + index} and later bought the complete collection on disc.`,
    }));
    requestAI.mockResolvedValueOnce({
      ...draftFor(positiveEvaluationReviews),
      take: null,
    });
    const result = await evaluateAnimeReviews(
      `anilist:ai-no-excerpts-${Math.random()}`,
      reviews,
      { allowAI: true },
    );
    expect(requestAI).toHaveBeenCalledTimes(1);
    expect(requestAI.mock.calls[0][1].editorialEvidence).toEqual([]);
    expect(requestAI.mock.calls[0][3].schema.properties.take).toEqual({ type: "null" });
    expect(result).toEqual(analyzeAnimeEvaluation(reviews));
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
