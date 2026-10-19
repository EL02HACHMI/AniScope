import { describe, expect, it } from "vitest";
import { anime } from "./fixtures";
import { generateVerdict } from "../src/shared/verdict";
import type { Review } from "../src/shared/types";

const makeReview = (sentiment: Review["sentiment"], id: string): Review => ({
  id,
  externalId: id,
  animeId: anime.id,
  provider: "community",
  author: "TEST",
  rating: 9,
  scale: 10,
  publishedAt: null,
  collectedAt: "2026-01-01T00:00:00Z",
  url: null,
  text: "A sufficiently long review used to validate the verdict logic safely.",
  sentiment,
});

describe("generateVerdict", () => {
  it("does not fabricate a positive verdict without classified reviews", () => {
    const result = generateVerdict({
      ...anime,
      scores: [{ ...anime.scores[0], value: 9, scale: 10, votes: 200000 }],
    });
    expect(result.kind).toBe("MIXED");
    expect(result.confidence).toBeNull();
  });

  it("returns must watch for strong score, volume and consensus", () => {
    const result = generateVerdict(
      {
        ...anime,
        scores: [{ ...anime.scores[0], value: 9, scale: 10, votes: 200000 }],
      },
      [
        makeReview("positive", "positive-1"),
        makeReview("positive", "positive-2"),
        makeReview("positive", "positive-3"),
        makeReview("mixed", "mixed-1"),
      ],
    );
    expect(result.kind).toBe("MUST_WATCH");
    expect(result.confidence).toBe(1);
  });

  it("does not claim disagreement merely because a score threshold is not reached", () => {
    const result = generateVerdict(
      {
        ...anime,
        scores: [{ ...anime.scores[0], value: 7, scale: 10, votes: 1000 }],
      },
      [makeReview("positive", "one"), makeReview("positive", "two")],
    );
    expect(result.reason).toContain("Give it a try");
    expect(result.reason).not.toContain("perspectives are mixed");
  });

  it("keeps a strong recommendation when one disputed aspect has a minority of critics", () => {
    const reviews = Array.from({length: 6}, (_, i) => ({
      ...makeReview(i === 5 ? "negative" : "positive", String(i)),
      text: i === 5 ? "The story is weak and the characters are shallow." : "The story is excellent and the characters are compelling.",
    }));
    const result = generateVerdict({...anime, scores:[{...anime.scores[0], value:9.1, scale:10, votes:200000}]}, reviews);
    expect(result.kind).toBe("MUST_WATCH");
    expect(result.title).not.toContain("DIVISIVE");
    expect(result.icon).toBe("");
  });
});
