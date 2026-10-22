import { describe, expect, it } from "vitest";
import {
  rouletteRequestSchema,
  selectRouletteCandidates,
} from "../src/shared/roulette";
import type { Anime } from "../src/shared/types";
import { anime } from "./fixtures";

function item(id: number, overrides: Partial<Anime> = {}): Anime {
  return {
    ...anime,
    id: `anilist:${id}`,
    malId: id,
    genres: ["Action"],
    episodes: 12,
    popularity: 100,
    scores: [{ ...anime.scores[0], value: 80, scale: 100, votes: 100 }],
    ...overrides,
  };
}
const preferences = (overrides: Record<string, unknown> = {}) =>
  rouletteRequestSchema.parse({ genres: ["Action"], ...overrides });
const ids = (items: Anime[]) => items.map((anime) => anime.id);

describe("roulette request and observed catalogue selection", () => {
  it("requires one to three real genre names and bounds exclusions", () => {
    expect(preferences()).toEqual({
      genres: ["Action"],
      format: "any",
      length: "any",
      priority: "popular",
      mood: "",
      excludeIds: [],
      watchedIds: [],
      yearFrom: null,
      yearTo: null,
    });
    for (const input of [
      {},
      { genres: [] },
      { genres: [" "] },
      { genres: ["Action", "Drama", "Comedy", "Fantasy"] },
      { genres: ["Action"], format: "OVA" },
      { genres: ["Action"], length: "medium" },
      { genres: ["Action"], excludeIds: Array(51).fill("anilist:1") },
      { genres: ["Action"], watchedIds: Array(601).fill("anilist:1") },
      { genres: ["Action"], yearFrom: 1959 },
      { genres: ["Action"], yearFrom: "old" },
      { genres: ["Action"], inventedScore: 99 },
    ])
      expect(rouletteRequestSchema.safeParse(input).success).toBe(false);
  });

  it("honours the release-year window and the pinned watched list", () => {
    const old = item(1, { year: 1988 });
    const recent = item(2, { year: 2023 });
    const undated = item(3, { year: null });
    expect(
      ids(
        selectRouletteCandidates(
          [old, recent, undated],
          preferences({ yearFrom: 2000, yearTo: 2025 }),
        ),
      ),
    ).toEqual([recent.id]);
    expect(
      ids(
        selectRouletteCandidates(
          [old, recent, undated],
          preferences({ watchedIds: [recent.id] }),
        ),
      ),
    ).toEqual([old.id, undated.id]);
  });

  it("collapses seasons and films of one story into a single slot", () => {
    const series = item(1, { title: "Attack on Titan", year: 2013 });
    const season2 = item(2, {
      title: "Attack on Titan Season 2",
      year: 2017,
    });
    const final = item(3, {
      title: "Attack on Titan: The Final Season",
      year: 2020,
    });
    const unrelated = item(4, { title: "Cowboy Bebop", year: 1998 });
    expect(
      ids(
        selectRouletteCandidates([series, season2, final, unrelated], preferences(), {
          franchise: true,
        }),
      ),
    ).toEqual([series.id, unrelated.id]);
    // Without the option the raw ranked records are kept.
    expect(
      selectRouletteCandidates([series, season2, final, unrelated], preferences()),
    ).toHaveLength(4);
  });

  it("matches any selected genre rather than demanding all of them", () => {
    const items = [
      item(1, { genres: ["Action"] }),
      item(2, { genres: ["Drama"] }),
      item(3, { genres: ["Romance"] }),
      item(4, { genres: [] }),
    ];
    expect(
      ids(
        selectRouletteCandidates(
          items,
          preferences({ genres: [" action ", "DRAMA"] }),
        ),
      ),
    ).toEqual(["anilist:1", "anilist:2"]);
  });

  it("keeps TV and TV_SHORT for series and only MOVIE for movies", () => {
    const items = [
      item(1, { format: "TV" }),
      item(2, { format: "TV_SHORT" }),
      item(3, { format: "MOVIE" }),
      item(4, { format: "ONA" }),
    ];
    expect(
      ids(selectRouletteCandidates(items, preferences({ format: "series" }))),
    ).toEqual(["anilist:1", "anilist:2"]);
    expect(
      ids(selectRouletteCandidates(items, preferences({ format: "movie" }))),
    ).toEqual(["anilist:3"]);
  });

  it("uses the 26 episode boundary and never guesses missing lengths", () => {
    const items = [
      item(1, { episodes: 26 }),
      item(2, { episodes: 27 }),
      item(3, { episodes: null }),
      item(4, { episodes: 0 }),
      item(5, { episodes: Number.NaN }),
      item(6, { format: "MOVIE", episodes: null }),
    ];
    expect(
      ids(selectRouletteCandidates(items, preferences({ length: "short" }))),
    ).toEqual(["anilist:1", "anilist:6"]);
    expect(
      ids(selectRouletteCandidates(items, preferences({ length: "long" }))),
    ).toEqual(["anilist:2"]);
    expect(selectRouletteCandidates(items, preferences())).toHaveLength(6);
  });

  it("ranks larger member counts ahead of smaller counts for popularity", () => {
    const low = item(1, { popularity: 1 });
    const high = item(2, { popularity: 100_000 });
    const missing = item(3, { popularity: null });
    expect(
      ids(selectRouletteCandidates([low, missing, high], preferences())),
    ).toEqual([high.id, low.id, missing.id]);
  });

  it("normalizes observed score scales and uses votes to break ties", () => {
    const hundred = item(1, {
      scores: [{ ...anime.scores[0], value: 85, scale: 100, votes: 20 }],
    });
    const ten = item(2, {
      scores: [{ ...anime.scores[0], value: 8.5, scale: 10, votes: 200 }],
    });
    const best = item(3, {
      popularity: 1,
      scores: [{ ...anime.scores[0], value: 9, scale: 10, votes: 1 }],
    });
    expect(
      ids(
        selectRouletteCandidates(
          [hundred, ten, best],
          preferences({ priority: "score" }),
        ),
      ),
    ).toEqual([best.id, ten.id, hundred.id]);
  });

  it("does not replace the primary source score with a more favorable audience", () => {
    const primary = item(1, {
      scores: [
        { ...anime.scores[0], value: 60, scale: 100 },
        { ...anime.scores[0], provider: "tenrai", value: 10, scale: 10 },
      ],
    });
    const alternative = item(2);
    expect(
      ids(
        selectRouletteCandidates(
          [primary, alternative],
          preferences({ priority: "score" }),
        ),
      ),
    ).toEqual([alternative.id, primary.id]);
  });

  it.each(["popular", "score"])(
    "puts missing and invalid ratings last for %s priority without inventing scores",
    (priority) => {
      const rated = item(3, { popularity: 1 });
      const missing = item(1, { scores: [], popularity: 1_000_000 });
      const invalid = item(2, {
        scores: [{ ...anime.scores[0], value: 101, scale: 100 }],
        popularity: 10_000,
      });
      const zeroScale = item(4, {
        scores: [{ ...anime.scores[0], value: 1, scale: 0 }],
      });
      const result = selectRouletteCandidates(
        [missing, invalid, rated, zeroScale],
        preferences({ priority }),
      );
      expect(result[0]).toBe(rated);
      expect(missing.scores).toEqual([]);
      expect(result).toContain(missing);
      expect(result).toContain(invalid);
    },
  );

  it("deduplicates by either observed MAL ID or provider ID after ranking", () => {
    const first = item(1, { popularity: 10 });
    const alias = item(2, { malId: 1, popularity: 100 });
    const sameId = item(2, { malId: undefined, popularity: 1 });
    const distinct = item(3, { malId: undefined, popularity: 20 });
    expect(
      selectRouletteCandidates([first, alias, sameId, distinct], preferences()),
    ).toEqual([alias, distinct]);
  });

  it("excludes unreleased titles and observed aliases of excluded anime", () => {
    const watched = item(1);
    const alias = item(2, { malId: 1 });
    const future = item(3, { status: "NOT_YET_RELEASED" });
    const current = item(4, { status: "RELEASING" });
    expect(
      selectRouletteCandidates(
        [watched, alias, future, current],
        preferences({ excludeIds: [watched.id] }),
      ),
    ).toEqual([current]);
    expect(selectRouletteCandidates([future], preferences())).toEqual([]);
  });

  it("returns at most twelve original records without changing input order or data", () => {
    const items = Array.from({ length: 16 }, (_, i) =>
      item(i + 1, { popularity: i + 1, title: `Title ${i + 1}` }),
    );
    const snapshot = structuredClone(items);
    const selected = selectRouletteCandidates(items, preferences());
    expect(selected).toHaveLength(12);
    expect(selected[0]).toBe(items[15]);
    expect(items).toEqual(snapshot);
    expect(selectRouletteCandidates(items, preferences())).toEqual(selected);
  });
});
