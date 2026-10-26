import { test, expect } from "./harness";
import { anime } from "../fixtures";

test("the free verdict remains readable across screens without a Premium window", async ({
  page,
}) => {
  await page.addInitScript(() => localStorage.setItem("cookie-consent", "denied"));
  await page.route("**/api/v1/anime/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    return route.fulfill({ json: path.endsWith("/reviews") || path.endsWith("/recommendations") ? { items: [], warnings: [], hasNextPage: false } : path.endsWith("/statistics") ? { distribution: anime.distribution, sampleSize: 0, counts: { positive: 0, negative: 0, mixed: 0, unclassified: 0 } } : anime });
  });
  await page.goto("/anime/anilist:1");
  await expect(page.locator("#anime-title")).toBeVisible();
  await expect(page.locator(".premium-gate-toggle")).toHaveCount(0);
  for (const width of [320, 360, 390, 430, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    // The dynamic theme adds a 16px opaque reading-surface inset on phones.
    if (width <= 430) expect((await page.locator("#verdict").boundingBox())!.width).toBeGreaterThan(width - 80);
    await expect(page.locator("#verdict")).toBeVisible();
  }
});
