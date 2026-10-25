import { expect, it } from "vitest";
import { escapeHTML, languageURL, renderAnimeSEO } from "../server/seo";
import { statistics } from "../src/shared/analytics";
import { anime, review } from "./fixtures";
function snapshot() {
  return {
    anime: {
      ...anime,
      title: "TEST FIXTURE <script>alert(1)</script>",
      poster: "https://example.invalid/poster.jpg",
      warnings: [],
    },
    reviews: {
      items: [review],
      hasNextPage: false,
      page: 1,
      warnings: [],
      coverage: "TEST FIXTURE",
    },
    stats: {
      ...statistics([review]),
      distribution: anime.distribution,
      distributionSource: "anilist",
      warnings: [],
    },
    recommendations: { items: [], warnings: [] },
  };
}
it("renders real source content in HTML and safe JSON without relying on JavaScript", () => {
  const page = renderAnimeSEO(
    snapshot(),
    {
      language: "en",
      status: "original",
      title: anime.title,
      synopsis: "TEST FIXTURE synopsis ".repeat(10),
      reviews: [{ id: review.id, text: review.text! }],
    },
    "https://aniworth.example.invalid",
  );
  expect(page.indexable).toBe(true);
  expect(page.html).toContain(review.text!);
  expect(page.html).toContain("&lt;script&gt;");
  expect(page.head).toContain('"@type":"TVSeries"');
  expect(page.title).toContain("Sci-Fi anime series review");
  expect(page.description).toContain("Should you watch");
  expect(page.head).toContain("anime recommendations");
  expect(page.head).not.toContain("AggregateRating");
  expect(page.bootstrap).not.toContain("<script>alert");
  expect(page.canonical).toBe(
    "https://aniworth.example.invalid/anime/test-fixture-script-alert-1-script-1",
  );
});
it("uses query-free URLs for every language", () => {
  expect(languageURL("https://aniworth.example.invalid/", "/", "fr")).toBe(
    "https://aniworth.example.invalid/",
  );
  expect(
    languageURL("https://aniworth.example.invalid", "/discover", "en"),
  ).toBe("https://aniworth.example.invalid/discover");
  expect(
    languageURL("https://aniworth.example.invalid", "/discover", "ar"),
  ).toBe("https://aniworth.example.invalid/discover");
});
it("does not index an untranslated language variant or a thin page", () => {
  const page = renderAnimeSEO(
    snapshot(),
    {
      language: "ar",
      status: "unavailable",
      title: anime.title,
      synopsis: anime.synopsis,
      reviews: [],
    },
    "https://aniworth.example.invalid",
  );
  expect(page.indexable).toBe(false);
  expect(page.html).toContain('dir="rtl"');
  expect(escapeHTML('<img onerror="test">')).toBe(
    "&lt;img onerror=&quot;test&quot;&gt;",
  );
});
