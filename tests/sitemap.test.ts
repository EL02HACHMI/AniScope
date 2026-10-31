import { expect, it, vi } from "vitest";

vi.mock("../server/anime-universe", async (original) => ({
  ...await original<typeof import("../server/anime-universe")>(),
  universeEntries: vi.fn(),
}));
vi.mock("../server/seo-index", () => ({ seoEntries: vi.fn() }));

import { universeEntries } from "../server/anime-universe";
import { seoEntries } from "../server/seo-index";
import { sitemapAnimeXml } from "../server/sitemap";

it("prefers resolved slugs without collapsing different provider identities", async () => {
  vi.mocked(universeEntries).mockResolvedValue([{
    key: "anilist:1",
    path: "/anime/discovery-title-1",
    title: "TEST FIXTURE discovery title",
    year: null,
    format: "TV",
    genres: [],
    popularity: null,
    poster: "https://example.invalid/poster.jpg",
  }]);
  vi.mocked(seoEntries).mockResolvedValue([
    { id: "tenrai:1", slug: "resolved-title-1" },
    { id: "anilist:1", slug: "other-title-a1" },
    { id: "kitsu:1", slug: "old-title-k1" },
    { id: "kitsu:1", slug: "updated-title-k1" },
  ].map((row) => ({
    ...row,
    title: "TEST FIXTURE resolved title",
    updatedAt: "2026-10-31T00:00:00Z",
    languages: ["en" as const],
  })));
  const result = await sitemapAnimeXml();
  const paths = [...result.matchAll(/<loc>([^<]+)<\/loc>/g)].map((match) => new URL(match[1]!).pathname);
  expect(paths).toEqual([
    "/anime/resolved-title-1",
    "/anime/other-title-a1",
    "/anime/updated-title-k1",
  ]);
});
