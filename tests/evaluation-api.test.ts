import { afterAll, beforeAll, describe, expect, it, vi } from "vitest";
import { buildApp } from "../server/app";
import { providers } from "../server/catalog";
import { anime, positiveEvaluationReviews } from "./fixtures";

const app = await buildApp();

beforeAll(async () => {
  await app.ready();
});

afterAll(async () => {
  await app.close();
});

describe("GET /api/v1/anime/:id/evaluation", () => {
  it("returns a review-grounded verdict and deduplicates provider rows", async () => {
    const provider = providers[0];
    const detail = vi.spyOn(provider, "detail").mockResolvedValue(anime);
    const reviews = vi.spyOn(provider, "reviews").mockResolvedValue({
      items: [
        ...positiveEvaluationReviews,
        positiveEvaluationReviews[0]!,
      ],
      hasNextPage: false,
    });
    try {
      const response = await app.inject(
        "/api/v1/anime/anilist:1/evaluation",
      );
      expect(response.statusCode).toBe(200);
      const body = response.json();
      expect(body.version).toBe(1);
      expect(body.availability).toBe("available");
      expect(body.receivedReviews).toBe(4);
      expect(body.usableReviews).toBe(4);
      expect(body.criteria).toHaveLength(7);
      expect(body.criteria.every((row: { score: number | null }) => row.score !== null)).toBe(
        true,
      );
      expect(body.verdict.kind).toBe("WORTH_YOUR_TIME");
      expect(body.verdict.label).toBe("Worth your time");
      expect(body.verdict.score).toBe(9);
      expect(body.verdict.score).toBeLessThanOrEqual(10);
      expect(body.verdict.explanation.length).toBeLessThanOrEqual(360);
      expect(body.strengths.length).toBeGreaterThan(0);
      expect(body.criticisms).toEqual([]);
      expect(body.worth.score).toBe(89.4);
      expect(body.worth.coverage).toBe(75);
      expect(body.worth.verdict.kind).toBe("WATCH");
      expect(body.worth.signals).toHaveLength(5);
      expect(body.worth.rating.bayesian).toBeNull();
      expect(body.worth.polarization.label).toBe("Broad agreement");
      expect(body.decision.hook.kind).toBe("UNVERIFIED");
      expect(body.decision.ending.kind).toBe("UNVERIFIED");

      const texts = positiveEvaluationReviews.map((review) => review.text || "");
      for (const criterion of body.criteria) {
        expect(criterion.evidence.length).toBeGreaterThan(0);
        for (const evidence of criterion.evidence) {
          expect(
            texts.some((text) => text.includes(evidence.excerpt.replace(/…$/, ""))),
          ).toBe(true);
        }
      }

      const cached = await app.inject("/api/v1/anime/anilist:1/evaluation");
      expect(cached.statusCode).toBe(200);
      expect(cached.json()).toEqual(body);
      expect(reviews).toHaveBeenCalledTimes(1);
      expect(detail).toHaveBeenCalledTimes(2);
    } finally {
      reviews.mockRestore();
      detail.mockRestore();
    }
  });

  it("keeps the endpoint honest when every review source fails", async () => {
    const provider = providers[0];
    const detail = vi.spyOn(provider, "detail").mockResolvedValue(anime);
    const reviews = vi
      .spyOn(provider, "reviews")
      .mockRejectedValue(new Error("TEST FIXTURE review source down"));
    try {
      const response = await app.inject(
        "/api/v1/anime/anilist:2/evaluation",
      );
      expect(response.statusCode).toBe(200);
      const body = response.json();
      expect(body.availability).toBe("unavailable");
      expect(body.usableReviews).toBe(0);
      expect(body.verdict.kind).toBe("NOT_ENOUGH_EVIDENCE");
      expect(body.verdict.score).toBeNull();
      expect(body.criteria.every((row: { score: number | null }) => row.score === null)).toBe(
        true,
      );
      expect(response.body).not.toContain("TEST FIXTURE review source down");
    } finally {
      reviews.mockRestore();
      detail.mockRestore();
    }
  });
});
