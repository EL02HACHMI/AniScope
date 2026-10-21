import { afterEach, expect, it, vi } from "vitest";
import {
  refineFromMemory,
  searchFromMemory,
} from "../server/memory-search";
import {
  memoryAIConfigured,
  rankMemoryCandidates,
} from "../server/memory-ai";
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

vi.mock("../server/memory-ai.js", () => ({
  memoryAIConfigured: vi.fn(() => false),
  rankMemoryCandidates: vi.fn(),
}));

afterEach(() => {
  vi.clearAllMocks();
  vi.mocked(memoryAIConfigured).mockReturnValue(false);
  vi.mocked(rankMemoryCandidates).mockReset();
});

it("marks ambiguous descriptions as uncertain instead of choosing one anime", async () => {
  const result = await searchFromMemory({
    description: "A story with a school and a repeating day, maybe both.",
    language: "en",
    mode: "memory",
  });
  expect(result.status).toBe("uncertain");
  expect(result.confidence).toBe("low");
  expect(result.warning).toContain("not sufficient");
});

it("returns no-match for an absent catalogue description", async () => {
  const result = await searchFromMemory({
    description: "unknown artifact beneath a silent ocean city",
    language: "en",
    mode: "memory",
  });
  expect(result.status).toBe("no-match");
  expect(result.items).toHaveLength(0);
  expect(result.catalogueSize).toBe(2);
});

it("does not turn a contradictory description into a confirmed match", async () => {
  const result = await searchFromMemory({
    description: "A school story with no school and no powers",
    language: "en",
    mode: "memory",
  });
  expect(["uncertain", "no-match"]).toContain(result.status);
  expect(result.confidence).not.toBe("high");
});

it("uses AI-ranked candidates and drops ids outside the sourced catalogue", async () => {
  vi.mocked(memoryAIConfigured).mockReturnValue(true);
  vi.mocked(rankMemoryCandidates).mockResolvedValue({
    status: "matches",
    confidence: "high",
    picks: [
      { id: "anilist:1", reason: "The school and powers match.", score: 0.93 },
      { id: "invented:999", reason: "This title does not exist.", score: 0.99 },
    ],
  });
  const result = await refineFromMemory({
    description: "A student with strange powers at school",
    language: "en",
    mode: "memory",
  });
  expect(result.method).toBe("ai-assisted");
  expect(result.items).toHaveLength(1);
  expect(result.items[0].id).toBe("anilist:1");
  expect(result.items[0].match).toContain("Clue match");
  expect(result.items[0].match).toContain("school and powers");
  expect(rankMemoryCandidates).toHaveBeenCalledWith(
    expect.objectContaining({ mode: "memory" }),
    expect.any(Array),
  );
});

it("keeps a valid AI no-match instead of inventing a result", async () => {
  vi.mocked(memoryAIConfigured).mockReturnValue(true);
  vi.mocked(rankMemoryCandidates).mockResolvedValue({
    status: "no-match",
    confidence: "low",
    picks: [],
  });
  const result = await refineFromMemory({
    description: "A completely unrelated description of a silent city",
    language: "en",
    mode: "memory",
  });
  expect(result.method).toBe("ai-assisted");
  expect(result.status).toBe("no-match");
  expect(result.items).toHaveLength(0);
});

it("falls back to the local index when AI ranking is unavailable", async () => {
  vi.mocked(memoryAIConfigured).mockReturnValue(true);
  vi.mocked(rankMemoryCandidates).mockResolvedValue(null);
  const result = await refineFromMemory({
    description: "A school story with strange powers",
    language: "en",
    mode: "memory",
  });
  expect(result.method).toBe("local-semantic");
  expect(result.warning).toContain("AI assistance was unavailable");
});

it("keeps the first search local even when AI refinement is configured", async () => {
  vi.mocked(memoryAIConfigured).mockReturnValue(true);
  const result = await searchFromMemory({
    description: "A hero repeats the same day while solving a mystery",
    language: "en",
    mode: "memory",
  });
  expect(result.method).toBe("local-semantic");
  expect(rankMemoryCandidates).not.toHaveBeenCalled();
});
