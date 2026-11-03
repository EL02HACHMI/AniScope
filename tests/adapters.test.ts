import { describe, it, expect, vi, afterEach } from "vitest";
import { mapAniList } from "../src/providers/anilist/index";
import { mapMAL, myanimelist } from "../src/providers/myanimelist/index";
import { anilist } from "../src/providers/anilist/index";
import { Remote } from "../server/lib";
import { env } from "../server/config";
import { mergeAnimeMetadata } from "../server/catalog";
import { anime as animeFixture } from "./fixtures";
const originalEnv = { ...env };
afterEach(() => {
  vi.unstubAllGlobals();
  Object.assign(env, originalEnv);
});
describe("provider contracts", () => {
  it("maps AniList fields without inventing vote counts or author data", () => {
    const a = mapAniList({
      id: 1,
      title: { romaji: "Fixture" },
      averageScore: 80,
      episodes: 26,
      duration: 24,
      siteUrl: "https://anilist.co/anime/1",
      stats: { scoreDistribution: [{ score: 80, amount: 30 }] },
    });
    expect(a.scores[0].votes).toBeNull();
    expect(a.distribution).toEqual([{ score: 8, count: 30 }]);
    expect(a.titles).toEqual(["Fixture"]);
    expect(a.episodes).toBe(26);
    expect(a.episodeMinutes).toBe(24);
  });
  it("prefers the English MAL title so slugs match the sitemap", () => {
    const a = mapMAL({
      id: 16498,
      title: "Shingeki no Kyojin",
      alternative_titles: { en: "Attack on Titan", ja: "進撃の巨人" },
    });
    expect(a.title).toBe("Attack on Titan");
    expect(a.titles).toContain("Shingeki no Kyojin");
  });
  it("does not make a histogram from a MAL aggregate mean", () => {
    const a = mapMAL({
      id: 1,
      title: "Fixture",
      mean: 8.3,
      num_scoring_users: 99,
      num_episodes: 12,
      average_episode_duration: 1440,
      status: "finished_airing",
    });
    expect(a.distribution).toEqual([]);
    expect(a.scores[0].votes).toBe(99);
    expect(a.episodes).toBe(12);
    expect(a.episodeMinutes).toBe(24);
    expect(a.status).toBe("FINISHED");
  });
  it("fills missing runtime metadata without replacing requested catalogue values", () => {
    const primary = {
      ...animeFixture,
      titles: [...animeFixture.titles],
      episodes: null,
      episodeMinutes: null,
      format: "UNKNOWN",
      status: "UNKNOWN",
    };
    mergeAnimeMetadata(primary, {
      ...animeFixture,
      title: "Fallback title",
      titles: ["Fallback title"],
      episodes: 12,
      episodeMinutes: 24,
      format: "TV",
      status: "FINISHED",
    });
    expect(primary).toMatchObject({
      title: animeFixture.title,
      episodes: 12,
      episodeMinutes: 24,
      format: "TV",
      status: "FINISHED",
    });
    expect(primary.titles).toContain("Fallback title");
  });
  it("never fabricates missing ratings", () =>
    expect(mapMAL({ id: 1, title: "Fixture" }).scores).toEqual([]));
  it("MAL written reviews are unsupported and AniList text requires permission", async () => {
    env.ANILIST_ENABLED = false;
    env.ANILIST_PERMISSION_CONFIRMED = false;
    env.EXTERNAL_REVIEW_TEXT_ALLOWED = false;
    expect((await myanimelist.reviews(1, 1)).items).toEqual([]);
    expect((await anilist.reviews(1, 1)).items).toEqual([]);
  });
  it("gates disabled providers", async () => {
    await expect(
      anilist.search({ page: 1, limit: 1, sort: "popular" }),
    ).rejects.toMatchObject({ code: "PROVIDER_DISABLED" });
  });
  it("handles GraphQL errors and network failures", async () => {
    vi.stubGlobal(
      "fetch",
      vi
        .fn()
        .mockResolvedValue(
          new Response(JSON.stringify({ errors: [{ message: "no" }] })),
        ),
    );
    await expect(
      new Remote(0).json("https://example.invalid"),
    ).rejects.toMatchObject({ code: "PROVIDER_ERROR" });
    vi.stubGlobal("fetch", vi.fn().mockRejectedValue(new Error("network")));
    await expect(
      new Remote(0).json("https://example.invalid"),
    ).rejects.toMatchObject({ code: "PROVIDER_NETWORK" });
  });
});

it("stops queued requests after a network failure instead of stacking timeouts", async () => {
  const mock = vi
    .fn()
    .mockRejectedValue(new Error("TEST FIXTURE: connection timeout"));
  vi.stubGlobal("fetch", mock);
  const remote = new Remote(0);
  const results = await Promise.allSettled([
    remote.json("https://example.invalid/1"),
    remote.json("https://example.invalid/2"),
    remote.json("https://example.invalid/3"),
  ]);
  expect(mock).toHaveBeenCalledTimes(1);
  expect(
    results.every(
      (result) =>
        result.status === "rejected" &&
        result.reason.code === "PROVIDER_NETWORK",
    ),
  ).toBe(true);
});
