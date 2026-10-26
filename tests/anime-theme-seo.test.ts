import { afterEach, expect, it, vi } from "vitest";
import { animeSEO, renderAnimeSEO } from "../server/seo";
import { animeThemeResponseSchema, type AnimeThemeResponse } from "../src/shared/anime-theme";
import { statistics } from "../src/shared/analytics";
import { anime, review } from "./fixtures";
import * as catalog from "../server/catalog";
import * as reviewServer from "../server/app";
import * as recommendationServer from "../server/recommendations";
import * as translationServer from "../server/translation";
import * as analysisCache from "../server/community-analysis-cache";
import * as themeEngine from "../server/anime-theme";

afterEach(() => vi.restoreAllMocks());

function theme() {
  return animeThemeResponseSchema.parse({
    version: 1, status: "extracted", poster: "https://cdn.myanimelist.net/images/anime/5/test.jpg",
    generatedAt: "2026-10-26T12:00:00.000Z",
    palette: {primary: "#35A3E8", accent: "#FAC453", background: "#0C1624", surface: "#162337", text: "#F4F7FC", muted: "#AFBCD0", accentText: "#151922"},
  });
}

function snapshot() {
  return {
    anime: {...anime, poster: theme().poster, warnings: []},
    reviews: {items: [review], hasNextPage: false, page: 1, warnings: [], coverage: "TEST FIXTURE"},
    stats: {...statistics([review]), distribution: anime.distribution, distributionSource: "anilist", warnings: []},
    recommendations: {items: [], warnings: []},
  };
}
const content = {language: "en" as const, status: "original" as const, title: anime.title, synopsis: "TEST FIXTURE synopsis ".repeat(10), reviews: []};

it("renders a validated cached theme and boots the same palette without processing an image", () => {
  const prepared = theme();
  const page = renderAnimeSEO(snapshot(), content, "https://aniworth.example.invalid", "/anime/cowboy-bebop-1", null, prepared);
  expect(page.html).toContain("--anime-primary:#35A3E8");
  expect(page.html).toContain("--anime-accent-text:#151922");
  expect(page.html).toContain("background-color:var(--anime-background)");
  const data = JSON.parse(page.bootstrap.replace(/^.*?>/, "").replace(/<\/script>$/, ""));
  expect(data["/anime/cowboy-bebop-1/theme"]).toEqual(prepared);
  expect(page.canonical).toBe("https://aniworth.example.invalid/anime/cowboy-bebop-1");
});

it("keeps the ordinary theme when there is no cached result", () => {
  const page = renderAnimeSEO(snapshot(), content, "https://aniworth.example.invalid", "/anime/cowboy-bebop-1");
  expect(page.html).not.toContain("--anime-primary:");
  expect(page.bootstrap).not.toContain('"/anime/cowboy-bebop-1/theme"');
});

it("ignores malformed palette values and a cache result for another poster", () => {
  const prepared = theme();
  for (const unsafe of [
    {...prepared, palette: {...prepared.palette, background: '#000000;content:"<script>alert(1)</script>"'}},
    {...prepared, poster: "https://cdn.myanimelist.net/images/anime/5/another.jpg"},
  ]) {
    const page = renderAnimeSEO(snapshot(), content, "https://aniworth.example.invalid", "/anime/cowboy-bebop-1", null, unsafe as AnimeThemeResponse);
    expect(page.html).not.toContain("--anime-primary:");
    expect(page.html).not.toContain("<script>alert(1)</script>");
    expect(page.bootstrap).not.toContain('"/anime/cowboy-bebop-1/theme"');
  }
});

it("reads a prepared theme during SSR without invoking image extraction", async () => {
  const prepared = theme();
  const item = {...snapshot().anime, id: "anilist:99604"};
  vi.spyOn(catalog, "detail").mockResolvedValue(item);
  vi.spyOn(catalog, "parseId").mockReturnValue({id: 99604, provider: {...catalog.providers[0], distribution: undefined}});
  vi.spyOn(reviewServer, "reviewPage").mockResolvedValue(snapshot().reviews);
  vi.spyOn(recommendationServer, "recommendations").mockResolvedValue(snapshot().recommendations);
  vi.spyOn(translationServer, "localizedContent").mockResolvedValue(content);
  vi.spyOn(analysisCache, "readCachedCommunityAnalysis").mockResolvedValue(null);
  const cached = vi.spyOn(themeEngine, "readCachedAnimeTheme").mockResolvedValue(prepared);
  const extract = vi.spyOn(themeEngine, "animeTheme");
  const page = await animeSEO(item.id, "en", "https://aniworth.example.invalid");
  expect(cached).toHaveBeenCalledWith(item);
  expect(extract).not.toHaveBeenCalled();
  expect(page.html).toContain("--anime-primary:#35A3E8");
});
