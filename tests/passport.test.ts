import { describe, expect, it } from "vitest";
import {
  emptyPassport,
  genreDistribution,
  passportBadges,
  passportCounts,
  parsePassport,
  radarPoints,
  radarValues,
  setRating,
  toggleWatchlist,
  trackViewed,
  type PassportRecord,
} from "../src/shared/passport";
import type { Anime } from "../src/shared/types";

const NOW = "2026-10-26T12:00:00.000Z";

function anime(id: string, title: string, genres: string[]): Anime {
  return {
    id,
    title,
    poster: null,
    genres,
    publicPath: `/anime/${id.replace(":", "-")}`,
  } as unknown as Anime;
}

const FRIEREN = anime("myanimelist:58567", "Frieren", ["Adventure", "Fantasy", "Drama"]);
const FMAB = anime("myanimelist:5114", "Fullmetal Alchemist: Brotherhood", [
  "Action",
  "Adventure",
  "Drama",
]);
const OPM = anime("myanimelist:30276", "One Punch Man", ["Action", "Comedy"]);

describe("passport record reducers", () => {
  it("tracks a view once and refreshes it on a second visit", () => {
    let record = emptyPassport();
    record = trackViewed(record, FRIEREN, NOW);
    record = trackViewed(record, FRIEREN, "2026-10-27T09:00:00.000Z");
    expect(record.viewed).toHaveLength(1);
    expect(record.viewed[0].viewedAt).toBe("2026-10-27T09:00:00.000Z");
    expect(record.viewed[0].genres).toEqual(["Adventure", "Fantasy", "Drama"]);
  });

  it("toggles a watchlist entry without duplicating it", () => {
    let record = emptyPassport();
    record = toggleWatchlist(record, FMAB, NOW);
    expect(passportCounts(record).saved).toBe(1);
    record = toggleWatchlist(record, FMAB, NOW);
    expect(passportCounts(record).saved).toBe(0);
  });

  it("stores a rating between 1 and 10 and replaces it", () => {
    let record = emptyPassport();
    record = setRating(record, OPM, 9, NOW);
    record = setRating(record, OPM, 7, NOW);
    expect(record.ratings).toHaveLength(1);
    expect(record.ratings[0].rating).toBe(7);
  });

  it("ignores out-of-scale ratings instead of storing them", () => {
    let record = emptyPassport();
    record = setRating(record, OPM, 11, NOW);
    record = setRating(record, OPM, 0, NOW);
    expect(record.ratings).toHaveLength(0);
  });

  it("clears a rating with null", () => {
    let record = setRating(emptyPassport(), OPM, 8, NOW);
    record = setRating(record, OPM, null, NOW);
    expect(record.ratings).toHaveLength(0);
  });
});

describe("passport aggregation", () => {
  const record: PassportRecord = [
    (current: PassportRecord) => trackViewed(current, FRIEREN, NOW),
    (current: PassportRecord) => trackViewed(current, FMAB, NOW),
    (current: PassportRecord) => toggleWatchlist(current, OPM, NOW),
    (current: PassportRecord) => setRating(current, FMAB, 9, NOW),
  ].reduce((current, step) => step(current), emptyPassport());

  it("counts each anime once per genre across all lists", () => {
    const distribution = genreDistribution(record, 6);
    // Frieren (viewed), FMAB (viewed + rated → counts once), OPM (saved).
    expect(distribution[0]).toEqual({ genre: "Action", count: 2 });
    expect(distribution[1]).toEqual({ genre: "Adventure", count: 2 });
    expect(distribution[2]).toEqual({ genre: "Drama", count: 2 });
  });

  it("limits the radar to the requested number of genres", () => {
    expect(genreDistribution(record, 2)).toHaveLength(2);
  });

  it("computes honest badge progress", () => {
    const badges = passportBadges(record);
    const firstSteps = badges.find((badge) => badge.id === "first-steps");
    const explorer = badges.find((badge) => badge.id === "explorer");
    expect(firstSteps?.achieved).toBe(true);
    expect(explorer).toMatchObject({ achieved: false, current: 2, target: 10 });
  });
});

describe("passport persistence contract", () => {
  it("round-trips a record through JSON parsing", () => {
    let record = trackViewed(emptyPassport(), FRIEREN, NOW);
    record = setRating(record, FRIEREN, 10, NOW);
    const restored = parsePassport(JSON.parse(JSON.stringify(record)));
    expect(restored).toEqual(record);
  });

  it("rejects malformed or oversized data", () => {
    expect(parsePassport(null)).toBeNull();
    expect(parsePassport({ version: 1 })).toBeNull();
    expect(parsePassport({ ...emptyPassport(), version: 2 })).toBeNull();
    expect(
      parsePassport({
        ...emptyPassport(),
        ratings: [{ id: "x", publicPath: "/anime/x", title: "x", poster: null, genres: [], rating: 42, ratedAt: NOW }],
      }),
    ).toBeNull();
  });
});

describe("radar geometry", () => {
  it("normalises counts to a 0-1 scale", () => {
    const values = radarValues([
      { genre: "Action", count: 8 },
      { genre: "Drama", count: 4 },
    ]);
    expect(values).toEqual([1, 0.5]);
  });

  it("keeps empty radars at the centre without NaN", () => {
    const points = radarPoints([], 100, 150);
    expect(points).toBe("");
  });

  it("starts the first axis at the top and closes the polygon", () => {
    const points = radarPoints(radarValues([{ genre: "A", count: 1 }, { genre: "B", count: 1 }, { genre: "C", count: 1 }]), 100, 150);
    const [firstX, firstY] = points.split(" ")[0].split(",").map(Number);
    expect(firstY).toBeCloseTo(50);
    expect(firstX).toBeCloseTo(150);
    expect(points.split(" ")).toHaveLength(3);
  });
});
