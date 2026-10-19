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
    expect(generateVerdict({ ...anime, id: "tenrai:37210", scores: [{ ...anime.scores[0], value: 9, scale: 10, votes: 392085 }], distribution: [{ score: 8, count: 392085 }] }, reviews).title).toBe("Try with reservations");
  });

  it("does not flag a coherent positive sample as divisive", () => {
    const reviews = Array.from({ length: 6 }, (_, index) =>
      review(String(index), "The story is excellent because the characters grow naturally, and the pacing stays focused.", "positive", 9),
    );
    const result = arbitrateReviews(anime, reviews);
    expect(result.divisiveCells).toHaveLength(0);
  });

  it("keeps claim-level evidence and exposes all three Eighty Six fractures", () => {
    const reviews = [
      review("438327", "Part 2 has excellent characters and beautiful animation, but the story may be lacking, bland and shallow.", "positive", 8),
      review("491338", "Part 2 has weak characters and disappointing story, while the music is beautiful but does not hit the same as Part 1 thanks to lackluster storytelling.", "negative", 3),
      review("438336", "Part 1 is 10/10 and Part 2 is 10/10 for the story. LENA AND NOUZEN MET in the story.", "positive", 10),
      review("438290", "The characters are paper-thin and the CG is abysmal; unlike Eromanga, Ousama and Demon Slayer, this war story is waifu-bait.", "negative", 3),
      review("438340", "I love that they pointed out racism and the deep messages about class.", "positive", 9),
    ];
    const result = arbitrateReviews(
      { ...anime, id: "tenrai:37210", distribution: [{ score: 8, count: 392085 }] },
      reviews,
    );
    expect(result.divisiveCells).toEqual(
      expect.arrayContaining([
        expect.objectContaining({ axis: "story", segment: "S2" }),
        expect.objectContaining({ axis: "characters", segment: "S2" }),
        expect.objectContaining({ axis: "themes", segment: "global" }),
      ]),
    );
    const claims438336 = result.claims.filter((claim) => claim.reviewId.endsWith("438336"));
    expect(claims438336.some((claim) => claim.axis === "story" && claim.segment === "S1" && !claim.spoiler)).toBe(true);
    expect(claims438336.some((claim) => claim.axis === "story" && claim.segment === "S2" && !claim.spoiler)).toBe(true);
    expect(claims438336.some((claim) => claim.spoiler)).toBe(true);
    expect(result.claims.find((claim) => claim.reviewId.endsWith("438290"))?.objectRelevance).toBe(0.5);
    expect(generateVerdict(
      { ...anime, id: "tenrai:37210", scores: [{ ...anime.scores[0], value: 9, scale: 10, votes: 392085 }], distribution: [{ score: 8, count: 392085 }] },
      reviews,
    ).title).toBe("Try with reservations");
  });

  it("keeps an evaluated external segment for provenance without counting it on the source fiche", () => {
    const external = review("external", "Part 2 has excellent story and characters.", "positive", 9);
    external.evaluatedAnimeId = "anilist:other";
    const result = arbitrateReviews(anime, [external]);
    expect(result.claims.every((claim) => claim.evaluatedAnimeId === "anilist:other")).toBe(true);
    expect(result.claims.every((claim) => claim.evaluatesExternalSegment)).toBe(true);
    expect(result.cells).toHaveLength(0);
  });
});
