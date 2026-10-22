import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import type { Anime, SearchInput, SearchResult } from "../src/shared/types";
import { rouletteRequestSchema } from "../src/shared/roulette";
import { anime } from "./fixtures";

const { searchMock } = vi.hoisted(() => ({ searchMock: vi.fn() }));
vi.mock("../server/catalog.js", () => ({ search: searchMock }));

let rouletteSelection: typeof import("../server/roulette").rouletteSelection;
let fetchMock: ReturnType<typeof vi.fn>;

beforeEach(async () => {
  vi.resetModules();
  searchMock.mockReset();
  fetchMock = vi.fn(() => {
    throw new Error("Unexpected network request in roulette fixture test");
  });
  vi.stubGlobal("fetch", fetchMock);
  ({ rouletteSelection } = await import("../server/roulette"));
});
afterEach(() => {
  expect(fetchMock).not.toHaveBeenCalled();
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

const nato = [
  "Alpha", "Bravo", "Charlie", "Delta", "Echo", "Foxtrot",
  "Golf", "Hotel", "India", "Juliet", "Kilo", "Lima",
];
function item(id: number, overrides: Partial<Anime> = {}): Anime {
  return {
    ...anime,
    id: `anilist:${id}`,
    malId: id,
    title: `TEST FIXTURE — Roulette ${nato[id - 1] ?? nato[0]}`,
    genres: ["Action"],
    episodes: 12,
    popularity: id * 100,
    scores: [{ ...anime.scores[0], value: 60 + id * 2, scale: 100, votes: id }],
    ...overrides,
  };
}
function response(
  items: Anime[] = [],
  availability: SearchResult["availability"] = "available",
): SearchResult {
  return { items, availability, page: 1, hasNextPage: false, warnings: [] };
}
const preferences = (overrides: Record<string, unknown> = {}) =>
  rouletteRequestSchema.parse({ genres: ["Action"], ...overrides });

describe("roulette catalogue service with explicit fixtures and no network", () => {
  it.each(["popular", "score"])(
    "forwards %s priority and returns at most twelve sorted source records",
    async (priority) => {
      const items = Array.from({ length: 12 }, (_, index) =>
        item(index + 1, { popularity: (12 - index) * 1000 }),
      );
      searchMock.mockResolvedValue(response(items));
      const result = await rouletteSelection(preferences({ priority }));
      expect(searchMock).toHaveBeenCalledExactlyOnceWith({
        genre: "Action",
        sort: priority,
        page: 1,
        limit: 24,
      });
      expect(result.items.map((entry) => entry.id)).toEqual(
        priority === "score"
          ? items.slice().reverse().map((entry) => entry.id)
          : items.map((entry) => entry.id),
      );
      expect(result.items).toHaveLength(12);
      expect(result.items[0]).toBe(priority === "score" ? items[11] : items[0]);
      expect(result.considered).toBe(12);
      expect(result.priority).toBe(priority);
      expect(result.partial).toBe(false);
      expect(Number.isNaN(Date.parse(result.collectedAt))).toBe(false);
    },
  );

  it("combines genre searches with OR semantics and deduplicates overlapping pages", async () => {
    const action = item(1);
    const drama = item(2, { genres: ["Drama"] });
    const alias = item(3, { id: "tenrai:1", malId: 1 });
    const unrelated = item(4, { genres: ["Romance"] });
    searchMock.mockImplementation(async (query: SearchInput) =>
      response(query.genre === "Action" ? [action, unrelated] : [drama, alias]),
    );
    const result = await rouletteSelection(
      preferences({ genres: ["Action", "Drama"] }),
    );
    expect(result.items).toHaveLength(2);
    expect(result.items.map((entry) => entry.malId).sort()).toEqual([1, 2]);
    expect(result.items.some((entry) => entry.genres.includes("Action"))).toBe(
      true,
    );
    expect(result.items.some((entry) => entry.genres.includes("Drama"))).toBe(
      true,
    );
    expect(result.items).not.toContain(unrelated);
    expect(searchMock).toHaveBeenCalledTimes(6);
    expect(
      searchMock.mock.calls.map(([query]) => [query.genre, query.page]),
    ).toEqual([
      ["Action", 1],
      ["Drama", 1],
      ["Action", 2],
      ["Drama", 2],
      ["Action", 3],
      ["Drama", 3],
    ]);
  });

  it("shares concurrent equivalent selections and reuses the completed cache", async () => {
    let release!: () => void;
    const barrier = new Promise<void>((resolve) => {
      release = resolve;
    });
    const items = Array.from({ length: 8 }, (_, index) => item(index + 1));
    searchMock.mockImplementation(async () => {
      await barrier;
      return response(items);
    });
    const first = rouletteSelection(
      preferences({
        genres: ["Drama", "Action"],
        excludeIds: ["anilist:90", "anilist:91"],
      }),
    );
    const second = rouletteSelection(
      preferences({
        genres: ["Action", "Drama"],
        excludeIds: ["anilist:91", "anilist:90"],
      }),
    );
    expect(searchMock).toHaveBeenCalledTimes(1);
    release();
    const [left, right] = await Promise.all([first, second]);
    expect(left).toBe(right);
    const cached = await rouletteSelection(
      preferences({
        genres: ["Action", "Drama"],
        excludeIds: ["anilist:90", "anilist:91"],
      }),
    );
    expect(cached).toBe(left);
    expect(searchMock).toHaveBeenCalledTimes(6);
  });

  it("expires the shortlist cache instead of presenting it as fresh indefinitely", async () => {
    vi.useFakeTimers();
    vi.setSystemTime(new Date("2026-10-18T09:00:00Z"));
    searchMock.mockResolvedValue(
      response(Array.from({ length: 8 }, (_, i) => item(i + 1))),
    );
    const input = preferences();
    const first = await rouletteSelection(input);
    vi.advanceTimersByTime(90001);
    const refreshed = await rouletteSelection(input);
    expect(searchMock).toHaveBeenCalledTimes(6);
    expect(refreshed.collectedAt).not.toBe(first.collectedAt);
  });

  it("reports total source failure without caching an invented successful selection", async () => {
    searchMock.mockRejectedValue(
      new Error("TEST FIXTURE — source unavailable"),
    );
    await expect(rouletteSelection(preferences())).rejects.toMatchObject({
      statusCode: 503,
      code: "ROULETTE_UNAVAILABLE",
    });
    searchMock.mockResolvedValue(response([item(1)]));
    const recovered = await rouletteSelection(preferences());
    expect(recovered.items).toHaveLength(1);
    expect(recovered.partial).toBe(false);
  });

  it("distinguishes unconfigured catalogues from a successful empty response", async () => {
    searchMock.mockResolvedValue(response([], "not_configured"));
    await expect(rouletteSelection(preferences())).rejects.toMatchObject({
      code: "ROULETTE_UNAVAILABLE",
    });
    searchMock.mockResolvedValue(response([]));
    const empty = await rouletteSelection(preferences());
    expect(empty).toMatchObject({ items: [], considered: 0, partial: false });
    expect(empty.items).toHaveLength(0); // No candidates exist for the UI to animate.
  });

  it("changes the cache key for already drawn anime and excludes their observed aliases", async () => {
    const first = item(1);
    const alias = item(3, { id: "tenrai:1", malId: 1 });
    const second = item(2);
    searchMock.mockResolvedValue(response([first, second, alias]));
    const original = await rouletteSelection(preferences());
    expect(original.items.some((entry) => entry.malId === 1)).toBe(true);
    const next = await rouletteSelection(
      preferences({ excludeIds: [first.id] }),
    );
    expect(next.items).toEqual([second]);
    expect(searchMock).toHaveBeenCalledTimes(6);
  });

  it("preserves partial availability when an upstream result explicitly reports it", async () => {
    searchMock.mockResolvedValue(response([item(1)], "partial"));
    const partial = await rouletteSelection(preferences());
    expect(partial.partial).toBe(true);
    expect(partial.items).toHaveLength(1);
  });

  it("keeps real candidates and flags partial availability when another genre request fails", async () => {
    searchMock.mockImplementation(async (query: SearchInput) => {
      if (query.genre === "Drama")
        throw new Error("TEST FIXTURE — one genre source failed");
      return response([item(1)]);
    });
    const partial = await rouletteSelection(
      preferences({ genres: ["Action", "Drama"] }),
    );
    expect(partial.partial).toBe(true);
    expect(partial.items.map((entry) => entry.id)).toEqual(["anilist:1"]);
  });
});
