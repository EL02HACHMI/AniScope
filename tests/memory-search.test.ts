import { afterEach, expect, it, vi } from "vitest";
import { searchFromMemory } from "../server/memory-search";
import type { Anime } from "../src/shared/types";

const anime = (id: string, title: string, synopsis: string): Anime => ({
  id,
  title,
  titles: [title],
  poster: null,
  banner: null,
  synopsis,
  genres: ["Fantasy"],
  year: 2020,
  format: "TV",
  status: "FINISHED",
  scores: [],
  popularity: 100,
  url: `https://example.test/${id}`,
  updatedAt: new Date().toISOString(),
  distribution: [],
});

vi.mock("../server/catalog.js", () => ({
  search: vi.fn(async () => ({
    items: [
      anime("anilist:1", "School Powers", "A student attends a school with supernatural powers."),
      anime("anilist:2", "Looped Day", "A hero repeats the same day while solving a mystery."),
    ],
  })),
}));

vi.mock("../server/local-ai.js", () => ({
  localAIAvailable: () => true,
  encodeTexts: vi.fn(async (texts: string[]) =>
    texts.map((text) =>
      text.includes("school")
        ? [1, 0]
        : text.includes("unknown")
          ? [0, 1]
          : [0.7, 0.7],
    ),
  ),
}));

afterEach(() => vi.clearAllMocks());

it("marks ambiguous descriptions as uncertain instead of choosing one anime", async () => {
  const result = await searchFromMemory({
    description: "A story with a school and a repeating day, maybe both.",
    language: "en",
  });
  expect(result.status).toBe("uncertain");
  expect(result.confidence).toBe("low");
  expect(result.warning).toContain("not sufficient");
});

it("returns no-match for an absent catalogue description", async () => {
  const result = await searchFromMemory({
    description: "unknown artifact beneath a silent ocean city",
    language: "en",
  });
  expect(result.status).toBe("no-match");
  expect(result.items).toHaveLength(0);
  expect(result.catalogueSize).toBe(2);
});

it("does not turn a contradictory description into a confirmed match", async () => {
  const result = await searchFromMemory({
    description: "A school story with no school and no powers",
    language: "en",
  });
  expect(["uncertain", "no-match"]).toContain(result.status);
  expect(result.confidence).not.toBe("high");
});
