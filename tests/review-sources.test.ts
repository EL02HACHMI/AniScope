import { afterEach, expect, it, vi } from "vitest";
import { providers } from "../server/catalog";
import { externalReviews } from "../server/review-sources";
import { crossSourceSample } from "../src/shared/review-filter";
import { anime, review } from "./fixtures";
afterEach(() => vi.restoreAllMocks());

it("joins verified IDs, preserves independent platforms and deduplicates MAL mirrors despite an outage", async () => {
  for (const provider of providers)
    vi.spyOn(provider, "status").mockReturnValue({
      name: provider.name,
      enabled: ["tenrai", "jikan", "anilist"].includes(provider.name),
      available: true,
      capabilities: ["reviews"],
      reason: "fixture",
    });
  const tenrai = providers.find((p) => p.name === "tenrai")!;
  const jikan = providers.find((p) => p.name === "jikan")!;
  const anilist = providers.find((p) => p.name === "anilist")!;
  vi.spyOn(tenrai, "detail").mockResolvedValue({
    ...anime,
    id: "tenrai:5114",
    malId: 5114,
  });
  vi.spyOn(anilist, "match").mockResolvedValue({
    ...anime,
    id: "anilist:1",
    malId: 5114,
  });
  vi.spyOn(tenrai, "reviews").mockResolvedValue({
    items: [
      { ...review, id: "tenrai:10", provider: "tenrai", externalId: "10" },
    ],
    hasNextPage: true,
  });
  vi.spyOn(jikan, "reviews").mockResolvedValue({
    items: [{ ...review, id: "jikan:10", provider: "jikan", externalId: "10" }],
    hasNextPage: false,
  });
  vi.spyOn(anilist, "reviews").mockRejectedValue(new Error("fixture outage"));
  const partial = await externalReviews("tenrai:5114", 2);
  expect(partial.items).toHaveLength(1);
  expect(partial.hasNextPage).toBe(true);
  expect(partial.warnings.join(" ")).toContain("anilist: fixture outage");
  expect(jikan.reviews).toHaveBeenCalledWith(5114, 2, "recent");
  vi.mocked(anilist.reviews).mockResolvedValue({
    items: [
      { ...review, id: "anilist:10", provider: "anilist", externalId: "10" },
    ],
    hasNextPage: false,
  });
  const complete = await externalReviews("tenrai:5114", 2);
  expect(complete.items).toHaveLength(2);
  expect(complete.items.every((r) => r.animeId === "tenrai:5114")).toBe(true);
});

it("takes input from each platform without excluding very low ratings", () => {
  const first = Array.from({ length: 20 }, (_, i) => ({
    ...review,
    id: `a${i}`,
    provider: "tenrai" as const,
  }));
  const other = {
    ...review,
    id: "critical",
    provider: "anilist" as const,
    rating: 1,
    sentiment: "negative" as const,
  };
  expect(crossSourceSample([...first, other], 4)).toContain(other);
});
