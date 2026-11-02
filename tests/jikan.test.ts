import { afterEach, expect, it, vi } from "vitest";
import { jikan, mapJikan } from "../src/providers/jikan/index";
import { env } from "../server/config";
import { buildApp } from "../server/app";
const original = { ...env };
afterEach(() => {
  Object.assign(env, original);
  vi.unstubAllGlobals();
});
const fixture = {
  mal_id: 16498,
  title: "TEST FIXTURE: Shingeki no Kyojin",
  title_english: "TEST FIXTURE: Attack on Titan",
  title_japanese: "TEST FIXTURE",
  synopsis: "TEST FIXTURE: A sourced synopsis.",
  genres: [{ mal_id: 1, name: "Action" }],
  score: 8.5,
  scored_by: 200,
  members: 1000,
  year: 2013,
  type: "TV",
  status: "Finished Airing",
};
function mockAPI(handler: (url: URL) => unknown) {
  env.JIKAN_ENABLED = true;
  env.ANILIST_ENABLED = false;
  env.ANILIST_PERMISSION_CONFIRMED = false;
  env.EXTERNAL_REVIEW_TEXT_ALLOWED = false;
  env.KITSU_ENABLED = false;
  env.TENRAI_ENABLED = false;
  const mock = vi.fn(
    async (url: string) =>
      new Response(JSON.stringify(handler(new URL(url))), {
        headers: { "Content-Type": "application/json" },
      }),
  );
  vi.stubGlobal("fetch", mock);
  return mock;
}
it("maps Jikan with MAL provenance and rejects invalid ratings and unsafe images", () => {
  const result = mapJikan(fixture);
  expect(result.id).toBe("jikan:16498");
  expect(result.malId).toBe(16498);
  expect(result.title).toBe(fixture.title_english);
  expect(result.scores[0]).toMatchObject({
    provider: "jikan",
    scale: 10,
    value: 8.5,
    votes: 200,
  });
  expect(result.distribution).toEqual([]);
  expect(result.status).toBe("FINISHED");
  expect(mapJikan({ ...fixture, score: 0, scored_by: 0 }).scores).toEqual([]);
  expect(() => mapJikan({ ...fixture, score: 11 })).toThrow();
  expect(() =>
    mapJikan({
      ...fixture,
      images: { jpg: { image_url: "javascript:alert(1)" } },
    }),
  ).toThrow();
});
it("applies documented remote search parameters and deduplicates editions by MAL ID", async () => {
  const mock = mockAPI((url) =>
    url.pathname.endsWith("/genres/anime")
      ? { data: [{ mal_id: 1, name: "Action" }] }
      : { data: [fixture, fixture], pagination: { has_next_page: true } },
  );
  const result = await jikan.search({
    q: "TEST FIXTURE",
    page: 2,
    limit: 3,
    sort: "score",
    genre: "Action",
    year: 2013,
    format: "TV",
  });
  expect(result.items).toHaveLength(1);
  expect(result.hasNextPage).toBe(true);
  const url = new URL(mock.mock.calls[1][0]);
  expect(url.origin + url.pathname).toBe("https://api.jikan.moe/v4/anime");
  for (const [key, value] of Object.entries({
    q: "TEST FIXTURE",
    page: "2",
    limit: "3",
    sfw: "true",
    genres: "1",
    start_date: "2013-01-01",
    end_date: "2013-12-31",
    type: "tv",
    order_by: "score",
    sort: "desc",
  }))
    expect(url.searchParams.get(key)).toBe(value);
  await jikan.search({
    q: "TEST FIXTURE",
    page: 2,
    limit: 3,
    sort: "score",
    genre: "Action",
    year: 2013,
    format: "TV",
  });
  expect(mock).toHaveBeenCalledTimes(2);
});
it("counts sourced filler and recap episode classifications", async () => {
  const mock = mockAPI((url) => {
    expect(url.pathname).toBe("/v4/anime/777777/episodes");
    return {
      data: [
        { mal_id: 1, filler: false, recap: false },
        { mal_id: 2, filler: true, recap: false },
        { mal_id: 3, filler: false, recap: true },
      ],
      pagination: { has_next_page: false, last_visible_page: 1 },
    };
  });
  await expect(jikan.episodeBreakdown!(777777)).resolves.toEqual({
    classified: 3,
    filler: 1,
    recap: 1,
    provider: "jikan",
    url: "https://myanimelist.net/anime/777777/episode",
  });
  expect(mock).toHaveBeenCalledTimes(1);
});
it("serves Jikan search, detail, authentic histogram and recommendations through the local API", async () => {
  mockAPI((url) =>
    url.pathname.endsWith("/statistics")
      ? {
          data: {
            scores: [
              { score: 8, votes: 30 },
              { score: 9, votes: 40 },
            ],
          },
        }
      : url.pathname.endsWith("/recommendations")
        ? {
            data: Array.from({ length: 6 }, (_, i) => ({
              entry: {
                mal_id: 900 + i,
                title: "TEST FIXTURE: Recommendation " + i,
              },
            })),
          }
        : url.pathname.endsWith("/anime")
          ? { data: [fixture], pagination: { has_next_page: false } }
          : { data: fixture },
  );
  const app = await buildApp();
  try {
    const search = await app.inject("/api/v1/search?q=API%20FIXTURE&limit=2");
    expect(search.statusCode).toBe(200);
    expect(search.json().items[0].id).toBe("jikan:16498");
    expect(search.json().availability).toBe("available");
    const detail = await app.inject("/api/v1/anime/jikan:16498");
    expect(detail.statusCode).toBe(200);
    expect(detail.json().synopsis).toBe(fixture.synopsis);
    const stats = await app.inject("/api/v1/anime/jikan:16498/statistics");
    expect(stats.statusCode).toBe(200);
    expect(stats.json().distributionSource).toBe("jikan");
    expect(stats.json().distribution).toEqual([
      { score: 8, count: 30 },
      { score: 9, count: 40 },
    ]);
    expect(stats.json().warnings).toEqual(
      expect.arrayContaining([
        expect.stringContaining(
          "Textes d’avis externes non activés : droits de réutilisation à confirmer.",
        ),
      ]),
    );
    const rec = await app.inject("/api/v1/anime/jikan:16498/recommendations");
    expect(rec.statusCode).toBe(200);
    expect(rec.json().items).toHaveLength(6);
  } finally {
    await app.close();
  }
});
it("does not fetch written reviews before permission and deduplicates permitted non-spoiler reviews", async () => {
  const sample = {
    mal_id: 991,
    url: "https://myanimelist.net/reviews.php?id=991",
    date: "2026-01-01T00:00:00+00:00",
    review:
      "TEST FIXTURE: An explicitly authorised test review, not a real user opinion.",
    score: 8,
    user: {
      username: "TEST FIXTURE",
      url: "https://myanimelist.net/profile/TEST_FIXTURE",
      images: {
        jpg: {
          image_url:
            "https://cdn.myanimelist.net/images/userimages/test-fixture.jpg",
        },
      },
    },
    is_spoiler: false,
  };
  const mock = mockAPI(() => ({
    data: [sample, sample, { ...sample, mal_id: 992, is_spoiler: true }],
    pagination: { has_next_page: false },
  }));
  env.EXTERNAL_REVIEW_TEXT_ALLOWED = false;
  await expect(jikan.reviews(998, 1)).rejects.toMatchObject({
    code: "REVIEW_PERMISSION_REQUIRED",
  });
  expect(mock).not.toHaveBeenCalled();
  env.EXTERNAL_REVIEW_TEXT_ALLOWED = true;
  const result = await jikan.reviews(998, 1);
  expect(result.items).toHaveLength(1);
  expect(result.items[0]).toMatchObject({
    provider: "jikan",
    externalId: "991",
    animeId: "jikan:998",
    sentiment: "unclassified",
    publishedAt: sample.date,
    author: "TEST FIXTURE",
    authorUrl: "https://myanimelist.net/profile/TEST_FIXTURE",
    authorAvatar:
      "https://cdn.myanimelist.net/images/userimages/test-fixture.jpg",
  });
  expect(result.items[0].collectedAt).toBeTruthy();
});
it("rejects disabled access and malformed upstream search data", async () => {
  const mock = mockAPI(() => ({ data: [{ ...fixture, title: "" }] }));
  env.JIKAN_ENABLED = false;
  await expect(jikan.detail(997)).rejects.toMatchObject({
    code: "PROVIDER_DISABLED",
  });
  expect(mock).not.toHaveBeenCalled();
  env.JIKAN_ENABLED = true;
  await expect(
    jikan.search({ q: "INVALID FIXTURE", page: 1, limit: 2, sort: "popular" }),
  ).rejects.toMatchObject({ code: "PROVIDER_INVALID_DATA" });
});
