import { test, expect } from "./harness";
import { anime } from "../fixtures";
test("Jikan fixture travels from search to detail with explicit MAL provenance and histogram", async ({
  page,
}) => {
  const item = {
    ...anime,
    id: "jikan:16498",
    malId: 16498,
    title: "TEST FIXTURE — Attack on Titan",
    scores: [
      {
        provider: "jikan",
        value: 8.5,
        scale: 10,
        votes: 200,
        url: "https://myanimelist.net/anime/16498",
      },
      {
        provider: "anilist",
        value: 84,
        scale: 100,
        votes: 1200,
        url: "https://anilist.co/anime/16498",
      },
      {
        provider: "kitsu",
        value: 4.2,
        scale: 5,
        votes: 80,
        url: "https://kitsu.app/anime/16498",
      },
    ],
  };
  await page.route("**/api/v1/config", (r) =>
    r.fulfill({
      json: {
        authEnabled: false,
        aiEnabled: false,
        genres: [],
        contactEmail: "",
      },
    }),
  );
  await page.route("**/api/v1/search?**", (r) =>
    r.fulfill({
      json: {
        items: [item],
        page: 1,
        hasNextPage: false,
        warnings: [],
        availability: "available",
      },
    }),
  );
  await page.route("**/api/v1/anime/**", (r) => {
    const path = new URL(r.request().url()).pathname;
    return r.fulfill({
      json: path.endsWith("/statistics")
        ? {
            sampleSize: 0,
            classified: 0,
            ratedSample: 0,
            counts: { positive: 0, mixed: 0, negative: 0, unclassified: 0 },
            percentages: { positive: 0, mixed: 0, negative: 0 },
            distribution: [
              { score: 8, count: 30 },
              { score: 9, count: 40 },
            ],
            distributionSource: "jikan",
            warnings: [],
            controversy: null,
          }
        : path.endsWith("/reviews")
          ? { items: [], hasNextPage: false, warnings: [] }
          : path.endsWith("/recommendations")
            ? { items: [] }
            : { ...item, warnings: [] },
    });
  });
  await page.goto("/search?q=attack%20on%20titan");
  await expect(page.locator(".anime-card")).toContainText("MAL · Jikan");
  await page
    .getByRole("link", { name: /TEST FIXTURE — Attack on Titan/ })
    .click();
  await expect(page).toHaveURL(/anime\/test-fixture-attack-on-titan-16498/);
  await expect(page.locator(".hero-scores")).toContainText(
    "MyAnimeList via Jikan",
  );
  const legend = page.locator(".source-score-legend");
  await expect(legend).toContainText("MyAnimeList via Jikan");
  await expect(legend).toContainText("8.5/10");
  await expect(legend).toContainText("200 votes");
  await expect(legend).toContainText("AniList");
  await expect(legend).toContainText("84/100");
  await expect(legend).toContainText("1,200 votes");
  await expect(legend).toContainText("Kitsu");
  await expect(legend).toContainText("4.2/5");
  await expect(legend).toContainText("80 votes");
  await page.getByText("Chart data", { exact: true }).click();
  const table = page.locator("#charts table");
  await expect(table).toContainText("8.5/10");
  await expect(table).toContainText("8.4/10");
  await expect(table).toContainText("200");
  await expect(table).toContainText("1,200");
  await expect(table).toContainText("80");
  await expect(
    page.getByRole("img", {
      name: "Audience score comparison across 3 independent sources",
    }),
  ).toBeVisible();
});
