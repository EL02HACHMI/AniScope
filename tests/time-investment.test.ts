import { describe, expect, it } from "vitest";
import {
  calculateTimeInvestment,
  formatMinutes,
  ratingMaturity,
} from "../src/shared/time-investment";

describe("time investment", () => {
  it("calculates total runtime, film equivalent and the three episode checkpoint", () => {
    const result = calculateTimeInvestment({
      episodes: 24,
      episodeMinutes: 24,
      format: "TV",
    });
    expect(result).toEqual({
      episodes: 24,
      episodeMinutes: 24,
      totalMinutes: 576,
      featureFilms: 4.8,
      checkpointMinutes: 72,
    });
    expect(formatMinutes(result!.totalMinutes!)).toBe("9h 36m");
    expect(formatMinutes(result!.checkpointMinutes!)).toBe("1h 12m");
  });

  it("labels rating maturity without pretending to know historical stability", () => {
    expect(
      ratingMaturity({ year: 2026, status: "RELEASING" }, 50_000, 2026).kind,
    ).toBe("EARLY_WINDOW");
    expect(
      ratingMaturity({ year: 2018, status: "FINISHED" }, 50_000, 2026).kind,
    ).toBe("ESTABLISHED_SAMPLE");
    expect(
      ratingMaturity({ year: 2024, status: "FINISHED" }, 900, 2026).kind,
    ).toBe("UNVERIFIED");
  });

  it("uses an explicit movie runtime without inventing an episode count", () => {
    expect(
      calculateTimeInvestment({
        episodes: null,
        episodeMinutes: 103,
        format: "MOVIE",
      }),
    ).toEqual({
      episodes: null,
      episodeMinutes: 103,
      totalMinutes: 103,
      featureFilms: 0.9,
      checkpointMinutes: null,
    });
  });

  it("reports only the fields the catalogue actually supplies", () => {
    expect(
      calculateTimeInvestment({
        episodes: 12,
        episodeMinutes: null,
        format: "TV",
      }),
    ).toEqual({
      episodes: 12,
      episodeMinutes: null,
      totalMinutes: null,
      featureFilms: null,
      checkpointMinutes: null,
    });
    expect(
      calculateTimeInvestment({
        episodes: null,
        episodeMinutes: 24,
        format: "TV",
      }),
    ).toEqual({
      episodes: null,
      episodeMinutes: 24,
      totalMinutes: null,
      featureFilms: null,
      checkpointMinutes: null,
    });
  });
});
