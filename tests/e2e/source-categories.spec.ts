import { test, expect } from "./harness";
import { anime, review } from "../fixtures";

test("source recommendation categories render without AI and keep their provenance in English", async ({
  page,
}) => {
  const item = {
    ...anime,
    id: "tenrai:16498",
    malId: 16498,
    scores: [{ ...anime.scores[0], provider: "tenrai", scale: 10, value: 8.5 }],
  };
  const reviews = [
    ["positive", "Recommended"],
    ["mixed", "Mixed feelings"],
    ["negative", "Not recommended"],
  ].map(([sentiment, sourceLabel], index) => ({
    ...review,
    id: `tenrai:${900 + index}`,
    externalId: String(900 + index),
    animeId: item.id,
    provider: "tenrai",
    author: `TEST FIXTURE ${index}`,
    sentiment,
    sentimentOrigin: "source",
    sourceLabel,
  }));
  await page.route("**/api/v1/config", (route) =>
    route.fulfill({
      json: {
        authEnabled: false,
        aiEnabled: false,
        genres: [],
        contactEmail: "",
      },
    }),
  );
  await page.route("**/api/v1/anime/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    return route.fulfill({
      json: path.endsWith("/reviews")
        ? {
            items: reviews,
            warnings: [],
            hasNextPage: false,
            coverage: "TEST FIXTURE",
          }
        : path.endsWith("/statistics")
          ? {
              sampleSize: 3,
              classified: 3,
              ratedSample: 3,
              counts: { positive: 1, mixed: 1, negative: 1, unclassified: 0 },
              classificationOrigins: { source: 3, ai: 0 },
              distribution: [{ score: 8, count: 30 }],
              distributionSource: "tenrai",
              warnings: [],
              controversy: null,
            }
          : path.endsWith("/recommendations")
            ? { items: [] }
            : { ...item, warnings: [] },
    });
  });
  await page.goto("/anime/tenrai:16498");
  await expect(page.locator(".hero-scores")).toContainText(
    "MyAnimeList via Tenrai",
  );
  await expect(
    page.getByRole("heading", { name: "Recommend, qualify, advise against." }),
  ).toBeVisible();
  await expect(
    page.getByRole("img", {
      name: "Breakdown of recommendation categories published by the source",
    }),
  ).toBeVisible();
  await expect(page.locator(".sentiment-legend")).toContainText(
    "Recommended : 1 (33 %)",
  );
  await page.getByRole("button", { name: "Read audience reviews", exact: true }).click();
  await expect(page.locator(".review-category").first()).toContainText(
    "Recommended",
  );
  await expect(page.locator(".review-category").first()).not.toContainText(
    "AI analysis",
  );
  await expect(page.getByRole("button", { name: "Get the verdict", includeHidden: true })).toHaveCount(0);
  await expect(page.locator(".premium-gate-toggle").first()).toBeVisible();
  await page
    .getByRole("combobox", { name: "Filter reviews by sentiment" })
    .selectOption("negative");
  await expect(page.locator(".review")).toHaveCount(1);
  await expect(page.locator(".review-category")).toContainText(
    "Not recommended",
  );
  await page.getByRole("combobox", { name: "Language" }).selectOption("en");
  await expect(
    page.getByRole("heading", { name: "Recommend, qualify, advise against." }),
  ).toBeVisible();
  await expect(page.locator(".review-category")).toContainText("Not recommended");
});

test("disabled community perspectives fall back to the real catalogue rather than an empty community view", async ({
  page,
}) => {
  let communityRequests = 0;
  await page.route("**/api/v1/config", (route) =>
    route.fulfill({
      json: {
        authEnabled: false,
        aiEnabled: false,
        genres: [],
        contactEmail: "",
      },
    }),
  );
  await page.route("**/api/v1/search?**", (route) =>
    route.fulfill({
      json: {
        items: [anime],
        warnings: [],
        page: 1,
        hasNextPage: false,
        availability: "available",
      },
    }),
  );
  await page.route("**/api/v1/discover/community?**", (route) => {
    communityRequests++;
    return route.fulfill({ json: { items: [], warnings: [] } });
  });
  await page.goto("/discover?mode=controversial");
  await expect(page).toHaveURL(/\/discover$/);
  await expect(page.getByRole("combobox", { name: "Perspective" })).toHaveCount(
    0,
  );
  await expect(page.locator(".anime-card")).toHaveCount(1);
  expect(communityRequests).toBe(0);
});
