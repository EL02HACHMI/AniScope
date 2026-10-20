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
  await expect(
    page.getByText(
      "70 ratings provided by MyAnimeList via Jikan, separate from written reviews.",
    ),
  ).toBeVisible();
  await page
    .getByText("Chart data (MyAnimeList via Jikan)", { exact: true })
    .click();
  await expect(
    page.locator("#charts table tr").filter({ hasText: "8/10" }),
  ).toContainText("30");
  await expect(
    page.getByRole("img", {
      name: "MyAnimeList via Jikan rating histogram, separate from written reviews",
    }),
  ).toBeVisible();
});
