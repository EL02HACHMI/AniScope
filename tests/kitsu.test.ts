import { afterEach, expect, it, vi } from "vitest";
import { env } from "../server/config";
import { kitsu, mapKitsu } from "../src/providers/kitsu/index";

const original = { ...env };

afterEach(() => {
  Object.assign(env, original);
  vi.unstubAllGlobals();
});

const fixture = {
  id: "1",
  attributes: {
    canonicalTitle: "TEST FIXTURE",
    titles: { en: "TEST FIXTURE", ja_jp: "テスト" },
    synopsis: "A sourced synopsis.",
    averageRating: "84.50",
    userCount: 1234,
    startDate: "2020-01-02",
    episodeCount: 12,
    episodeLength: 24,
    subtype: "TV",
    status: "finished",
    posterImage: { original: "https://media.kitsu.io/poster.jpg" },
  },
};

it("maps Kitsu ratings without converting away its native 100-point scale", () => {
  const anime = mapKitsu(fixture);
  expect(anime).toMatchObject({
    id: "kitsu:1",
    title: "TEST FIXTURE",
    year: 2020,
    episodes: 12,
    episodeMinutes: 24,
  });
  expect(anime.scores).toEqual([
    {
      provider: "kitsu",
      value: 84.5,
      scale: 100,
      votes: 1234,
      url: "https://kitsu.io/anime/1",
    },
  ]);
});

it("searches Kitsu by title and exposes a cross-rating result", async () => {
  env.KITSU_ENABLED = true;
  const mock = vi.fn(async (url: string) => {
    expect(new URL(url).hostname).toBe("kitsu.io");
    expect(new URL(url).searchParams.get("filter[text]")).toBe(
      "TEST FIXTURE",
    );
    return new Response(JSON.stringify({ data: [fixture] }), {
      headers: { "Content-Type": "application/vnd.api+json" },
    });
  });
  vi.stubGlobal("fetch", mock);

  const result = await kitsu.match!({
    id: "anilist:1",
    title: "TEST FIXTURE",
    titles: ["TEST FIXTURE"],
    poster: null,
    banner: null,
    synopsis: "",
    genres: [],
    year: 2020,
    format: "TV",
    status: "FINISHED",
    scores: [],
    popularity: null,
    url: "https://anilist.co/anime/1",
    updatedAt: new Date().toISOString(),
    distribution: [],
  });

  expect(result?.scores[0].provider).toBe("kitsu");
  expect(mock).toHaveBeenCalledTimes(1);
});
