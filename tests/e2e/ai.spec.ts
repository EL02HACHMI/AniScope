import { test, expect } from "./harness";
import { anime, review } from "../fixtures";

test("AI evidence never replaces the real source recommendation chart", async ({
  page,
}, testInfo) => {
  const reviews = Array.from({ length: 5 }, (_, index) => ({
    ...review,
    id: `tenrai:${index + 10}`,
    provider: "tenrai",
    sentiment: "positive",
    sentimentOrigin: "source",
    sourceLabel: "Recommended",
  }));
  await page.route("**/api/v1/config", (route) =>
    route.fulfill({
      json: {
        authEnabled: false,
        aiEnabled: true,
        translationEnabled: false,
        genres: [],
        contactEmail: "",
      },
    }),
  );
  await page.route("**/api/v1/anime/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    const stats = {
      sampleSize: 5,
      classified: 5,
      classificationOrigins: { source: 5, ai: 0 },
      counts: { positive: 5, mixed: 0, negative: 0, unclassified: 0 },
      distribution: [{ score: 8, count: 70 }],
      distributionSource: "tenrai",
    };
    const json = path.endsWith("/summary")
      ? {
          summary: "TEST FIXTURE — grounded summary",
          positive: [
            {
              text: "TEST FIXTURE — source-supported finding",
              reviewIds: [reviews[0].id],
            },
          ],
          negative: [],
          themes: [],
          disagreements: [],
          classifications: [
            { reviewId: reviews[0].id, sentiment: "negative", confidence: 0.7 },
          ],
          sampleSize: 5,
          model: "TEST FIXTURE MODEL",
          sources: ["tenrai"],
          analyzedAt: "2026-10-16T00:00:00Z",
          reviews,
        }
      : path.endsWith("/reviews")
        ? { items: reviews, hasNextPage: false, warnings: [] }
        : path.endsWith("/statistics")
          ? stats
          : path.endsWith("/recommendations")
            ? { items: [] }
            : path.endsWith("/localization")
              ? {
                  status: "unavailable",
                  language: "fr",
                  title: anime.title,
                  synopsis: anime.synopsis,
                  reviews: [],
                }
              : { ...anime, warnings: [] };
    return route.fulfill({ json });
  });
  await page.goto("/anime/tenrai:1");
  await expect(page.locator(".sentiment-legend")).toContainText(
    "Recommandés : 5 (100 %)",
  );
  await page
    .getByRole("button", { name: "Analyser les avis", exact: true })
    .click();
  await expect(page.locator(".ai-summary")).toContainText(
    "TEST FIXTURE — grounded summary",
  );
  await expect(page.locator(".evidence a")).toHaveAttribute(
    "href",
    review.url!,
  );
  await expect(page.locator(".sentiment-legend")).toContainText(
    "Recommandés : 5 (100 %)",
  );
  await page
    .getByRole("combobox", { name: "Filtrer les avis par sentiment" })
    .selectOption("negative");
  await expect(page.locator(".review")).toHaveCount(0);
  await expect(
    page.getByText("Aucun avis pour ce filtre sur cette page."),
  ).toBeVisible();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: testInfo.outputPath("detail-mobile.png"),
    fullPage: true,
  });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
  ).toBe(false);
});
