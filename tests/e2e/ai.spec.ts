import { test, expect } from "@playwright/test";
import { anime, review } from "../fixtures";
test("explicit AI fixture renders evidence, sample denominator and sentiment filtering", async ({
  page,
}, testInfo) => {
  const reviews = Array.from({ length: 5 }, (_, i) => ({
    ...review,
    id: `anilist:${10 + i}`,
    externalId: String(10 + i),
    publishedAt:
      i === 4 ? null : i < 2 ? "2026-01-05T12:00:00Z" : "2026-02-05T12:00:00Z",
    sentiment: "positive",
    confidence: 0.8,
    model: "TEST FIXTURE MODEL",
    analyzedAt: "2026-01-01T00:00:00Z",
  }));
  await page.route("**/api/v1/config", (r) =>
    r.fulfill({
      json: {
        authEnabled: false,
        aiEnabled: true,
        genres: [],
        contactEmail: "",
      },
    }),
  );
  await page.route("**/api/v1/anime/**", (r) => {
    const path = new URL(r.request().url()).pathname;
    const stats = {
      sampleSize: 5,
      classified: 5,
      counts: { positive: 5, mixed: 0, negative: 0, unclassified: 0 },
      percentages: { positive: 100, mixed: 0, negative: 0 },
      distribution: [],
      controversy: null,
    };
    const json = path.endsWith("/summary")
      ? {
          summary: "TEST FIXTURE — Synthèse des avis accessibles.",
          positive: [
            {
              text: "TEST FIXTURE — Une qualité récurrente.",
              reviewIds: [reviews[0].id],
            },
          ],
          negative: [],
          themes: [],
          disagreements: [],
          sampleSize: 5,
          sources: ["anilist"],
          model: "TEST FIXTURE MODEL",
          analyzedAt: "2026-01-01T00:00:00Z",
          classifications: reviews.map((r) => ({
            reviewId: r.id,
            sentiment: "positive",
            confidence: 0.8,
          })),
          statistics: stats,
          reviews,
        }
      : path.endsWith("/reviews")
        ? {
            items: reviews,
            hasNextPage: false,
            coverage: "TEST FIXTURE",
            warnings: [],
          }
        : path.endsWith("/statistics")
          ? {
              ...stats,
              classified: 0,
              counts: { positive: 0, mixed: 0, negative: 0, unclassified: 5 },
            }
          : path.endsWith("/recommendations")
            ? { items: [] }
            : { ...anime, warnings: [] };
    return r.fulfill({ json });
  });
  await page.goto("/anime/anilist:1");
  await expect(page.locator("#review-coverage")).toHaveAttribute("value", "0");
  const activity = page.locator(".review-activity");
  await expect(
    activity.getByText(
      "4 avis datés sur 5 avis accessibles dans la page consultée.",
      { exact: true },
    ),
  ).toBeVisible();
  await activity
    .getByText("Données du graphique des publications", { exact: true })
    .click();
  await expect(activity.locator("details li")).toHaveCount(2);
  for (const item of await activity.locator("details li").all())
    await expect(item).toContainText(": 2");
  await page.getByRole("button", { name: "Analyser les avis" }).click();
  await expect(
    page.getByText("TEST FIXTURE — Synthèse des avis accessibles."),
  ).toBeVisible();
  await expect(
    page.getByText("TEST FIXTURE — Une qualité récurrente."),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "[anilist:10]" }),
  ).toHaveAttribute("href", review.url!);
  await expect(page.locator("#review-coverage")).toHaveAttribute("value", "5");
  await expect(page.getByText("Positifs : 5 (100 %)")).toBeVisible();
  await page
    .getByRole("combobox", { name: "Filtrer les avis par sentiment" })
    .selectOption("negative");
  await expect(
    page.getByText("Aucun avis accessible pour cette sélection.", {
      exact: false,
    }),
  ).toBeVisible();
  await expect(page.locator(".recharts-pie-sector").first()).toBeVisible();
  await page.mouse.move(0, 0);
  await page
    .locator(".analysis-grid")
    .screenshot({ path: testInfo.outputPath("review-charts.png") });
  await page
    .locator(".review-activity")
    .screenshot({ path: testInfo.outputPath("review-publications.png") });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: testInfo.outputPath("mobile.png"),
    fullPage: true,
  });
  await expect(page.locator("body")).toHaveJSProperty("scrollWidth", 390);
});
