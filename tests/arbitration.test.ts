import { describe, expect, it } from "vitest";
import { arbitrateReviews } from "../src/shared/arbitration";
import { generateVerdict } from "../src/shared/verdict";
import type { Review } from "../src/shared/types";
import { anime } from "./fixtures";

function review(id: string, text: string, sentiment: Review["sentiment"], rating: number): Review {
  return {
    id: `tenrai:37210-${id}`,
    externalId: id,
    provider: "tenrai",
    animeId: "tenrai:37210",
    author: id,
    rating,
    scale: 10,
    publishedAt: null,
    collectedAt: "2026-10-18T00:00:00Z",
    url: `https://myanimelist.net/reviews.php?id=${id}`,
    text,
    sentiment,
    sentimentOrigin: "source",
    helpfulVotes: sentiment === "negative" ? 1 : 4,
    spoiler: false,
  };
}

describe("review arbitration", () => {
  it("marks Part 2 as divisive and preserves the audio concession for tenrai:37210", () => {
    const reviews = [
      review("1", "Part 2 is excellent because the character writing finally becomes focused, while the audio remains beautiful.", "positive", 9),
      review("2", "The second season is weak because it abandons the character writing of Part 1; the soundtrack is still excellent.", "negative", 4),
      review("3", "Partie 2 is predictable and disappointing because the story loses its tension, but the music is genuinely strong.", "negative", 5),
      review("4", "The story and characters in Part 2 are compelling because the emotional stakes land better than before.", "positive", 9),
      review("5", "The audio is great, but Part 2 is a poor continuation because the pacing drags and the plot repeats itself.", "negative", 5),
      review("6", "The second part works for viewers who value atmosphere because the soundtrack and visual direction carry it.", "positive", 8),
    ];
    const result = arbitrateReviews({ ...anime, id: "tenrai:37210", distribution: [{ score: 8, count: 392085 }] }, reviews);
    expect(result.divisiveCells.some((cell) => cell.segment === "S2")).toBe(true);
    expect(result.claims.some((claim) => claim.segment === "S2" && claim.polarity === "positive-but-minimized")).toBe(true);
    expect(result.bias).toBe("sample-more-critical-than-voters");
    expect(generateVerdict({ ...anime, id: "tenrai:37210", scores: [{ ...anime.scores[0], value: 9, scale: 10, votes: 392085 }], distribution: [{ score: 8, count: 392085 }] }, reviews).title).toBe("⚖️ ANIME QUI DIVISE");
  });

  it("does not flag a coherent positive sample as divisive", () => {
    const reviews = Array.from({ length: 6 }, (_, index) =>
      review(String(index), "The story is excellent because the characters grow naturally, and the pacing stays focused.", "positive", 9),
    );
    const result = arbitrateReviews(anime, reviews);
    expect(result.divisiveCells).toHaveLength(0);
  });
});
