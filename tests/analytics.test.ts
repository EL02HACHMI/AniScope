import { describe, it, expect, vi, afterEach } from "vitest";
import {
  normalizeTitle,
  titlesMatch,
  normalizeScore,
  deduplicate,
  statistics,
} from "../src/shared/analytics";
import { Cache, Remote } from "../server/lib";
import { searchSchema } from "../server/app";
import { parseId } from "../server/catalog";
import { analysisSchema, validateEvidence } from "../server/ai";
import { review } from "./fixtures";
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});
describe("analytics and validation", () => {
  it("normalizes accented Unicode titles", () =>
    expect(normalizeTitle("École : Ａ")).toBe("ecolea"));
  it("matches alternatives without merging ambiguous sequels", () => {
    expect(titlesMatch(["École"], ["Ecole"])).toBe(true);
    expect(titlesMatch(["Anime 1"], ["Anime 2"])).toBe(false);
  });
  it("normalizes scales and rejects invalid scores", () => {
    expect(normalizeScore(80, 100)).toBe(8);
    expect(() => normalizeScore(11, 10)).toThrow();
    expect(() => normalizeScore(1, 0)).toThrow();
  });
  it("deduplicates by source ID, keeps missing IDs and cross-source provenance", () => {
    expect(
      deduplicate([review, review, { ...review, provider: "community" }]),
    ).toHaveLength(2);
    expect(
      deduplicate([
        { ...review, externalId: "" },
        { ...review, externalId: "" },
      ]),
    ).toHaveLength(2);
  });
  it("uses only classified sample for sentiment percentages", () => {
    const s = statistics([
      review,
      { ...review, id: "b", externalId: "b", sentiment: "positive" },
    ]);
    expect(s.classified).toBe(1);
    expect(s.percentages.positive).toBe(100);
    expect(s.counts.unclassified).toBe(1);
    expect(s.controversy).toBeNull();
  });
  it("measures disagreement only at sample threshold", () => {
    const sample = Array.from({ length: 20 }, (_, i) => ({
      ...review,
      id: String(i),
      externalId: String(i),
      rating: i % 2 ? 100 : 10,
    }));
    const s = statistics(sample);
    expect(s.mean).toBe(5.5);
    expect(s.deviation).toBe(4.5);
    expect(s.controversy).toBe(100);
  });
  it("validates pagination, formats and bounded identifiers", () => {
    expect(searchSchema.parse({}).page).toBe(1);
    for (const p of [0, 101, 1.2, "x"])
      expect(searchSchema.safeParse({ page: p }).success).toBe(false);
    expect(() => parseId("anilist:-1")).toThrow();
    expect(() => parseId("other:1")).toThrow();
    expect(parseId("myanimelist:1").id).toBe(1);
  });
  it("expires and bounds cache", () => {
    vi.useFakeTimers();
    const c = new Cache<number>(100, 1);
    c.set("a", 1);
    expect(c.get("a")).toBe(1);
    c.set("b", 2);
    expect(c.get("a")).toBeUndefined();
    vi.advanceTimersByTime(101);
    expect(c.get("b")).toBeUndefined();
  });
  it("honors remote rate limits and suppresses immediate retries", async () => {
    const fetcher = vi
      .fn()
      .mockResolvedValue(
        new Response("{}", { status: 429, headers: { "retry-after": "60" } }),
      );
    vi.stubGlobal("fetch", fetcher);
    const remote = new Remote(0);
    await expect(remote.json("https://example.invalid")).rejects.toMatchObject({
      code: "PROVIDER_RATE_LIMIT",
    });
    await expect(remote.json("https://example.invalid")).rejects.toMatchObject({
      code: "PROVIDER_BUSY",
    });
    expect(fetcher).toHaveBeenCalledTimes(1);
  });
  it("rejects hallucinated AI evidence and duplicate classifications", () => {
    const base = {
      summary: "Texte",
      positive: [],
      negative: [],
      themes: [],
      disagreements: [],
      classifications: [],
    };
    expect(analysisSchema.safeParse(base).success).toBe(true);
    expect(() =>
      validateEvidence(
        { ...base, positive: [{ text: "Invention", reviewIds: ["absent"] }] },
        [review],
      ),
    ).toThrow();
    expect(() =>
      validateEvidence(
        {
          ...base,
          classifications: [
            { reviewId: review.id, sentiment: "positive", confidence: 1 },
            { reviewId: review.id, sentiment: "positive", confidence: 1 },
          ],
        },
        [review],
      ),
    ).toThrow();
  });
});
