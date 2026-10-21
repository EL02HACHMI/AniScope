import { expect, it } from "vitest";
import { validateMemoryRanking } from "../server/memory-ai";
import type { Anime } from "../src/shared/types";

const anime = (id: string, title: string): Anime => ({
  id,
  title,
  titles: [title],
  poster: null,
  banner: null,
  synopsis: "A sourced synopsis.",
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

const candidates = [
  anime("anilist:1", "School Powers"),
  anime("anilist:2", "Looped Day"),
];

it("keeps only real candidate ids, removes duplicates and normalizes reasons", () => {
  const ranking = validateMemoryRanking(
    {
      status: "matches",
      confidence: "high",
      picks: [
        {
          id: "anilist:1",
          reason: "  The school   and powers match. ",
          score: 0.93,
        },
        { id: "invented:999", reason: "Not in the catalogue.", score: 0.99 },
        { id: "anilist:1", reason: "Duplicate.", score: 0.8 },
      ],
    },
    candidates,
  );
  expect(ranking).toEqual({
    status: "matches",
    confidence: "high",
    picks: [
      {
        id: "anilist:1",
        reason: "The school and powers match.",
        score: 0.93,
      },
    ],
  });
});

it("turns an empty pick list into a low-confidence no-match", () => {
  const ranking = validateMemoryRanking(
    { status: "matches", confidence: "high", picks: [] },
    candidates,
  );
  expect(ranking).toEqual({
    status: "no-match",
    confidence: "low",
    picks: [],
  });
});

it("does not trust a no-match status that still contains picks", () => {
  const ranking = validateMemoryRanking(
    {
      status: "no-match",
      confidence: "high",
      picks: [{ id: "anilist:2", reason: "Plausible.", score: 0.4 }],
    },
    candidates,
  );
  expect(ranking?.status).toBe("uncertain");
  expect(ranking?.confidence).toBe("moderate");
});

it("rejects malformed AI output", () => {
  expect(
    validateMemoryRanking(
      { status: "matches", confidence: "certain", picks: [] },
      candidates,
    ),
  ).toBeNull();
  expect(validateMemoryRanking("not-json", candidates)).toBeNull();
});
