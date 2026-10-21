import { test, expect } from "./harness";
import { anime } from "../fixtures";

test("secondary home posters load on approach and the free verdict remains readable with an accessible Premium window", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("cookie-consent", "denied"));
  await page.route("**/api/v1/search?*", (route) => route.fulfill({ json: { items: [{ ...anime, poster: "/assets/anime-search-bg.jpg" }], page: 1, hasNextPage: false, warnings: [], availability: "available" } }));
  await page.goto("/");
  const poster = page
    .locator(".home-rail")
    .last()
    .locator(".poster img")
    .first();
  await expect(poster).toBeAttached();
  await expect(poster).toHaveAttribute("loading", "lazy");
  await expect(poster).not.toHaveAttribute("src");
  await poster.scrollIntoViewIfNeeded();
  await expect(poster).toHaveAttribute("src", "/assets/anime-search-bg.jpg");
  await expect.poll(() => poster.evaluate((image: HTMLImageElement) => image.naturalWidth)).toBeGreaterThan(0);
  await page.route("**/api/v1/anime/**", (route) => {
    const path = new URL(route.request().url()).pathname;
    return route.fulfill({ json: path.endsWith("/reviews") || path.endsWith("/recommendations") ? { items: [], warnings: [], hasNextPage: false } : path.endsWith("/statistics") ? { distribution: anime.distribution, sampleSize: 0, counts: { positive: 0, negative: 0, mixed: 0, unclassified: 0 } } : anime });
  });
  await page.goto("/anime/anilist:1");
  await expect(page.locator("#anime-title")).toBeVisible();
  for (const width of [320, 360, 390, 430, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(await page.evaluate(() => document.documentElement.scrollWidth - innerWidth)).toBeLessThanOrEqual(1);
    if (width <= 430) expect((await page.locator("#verdict").boundingBox())!.width).toBeGreaterThan(width - 60);
    const trigger = page.locator(".premium-gate-toggle").first();
    await trigger.click();
    const dialog = page.getByRole("dialog", { name: "Unlock the personalized AI analysis" });
    await expect(dialog).toBeVisible();
    await dialog.evaluate((element) => Promise.all(element.getAnimations().map((animation) => animation.finished)));
    const box = (await dialog.boundingBox())!;
    expect(box.x).toBeGreaterThanOrEqual(0);
    expect(box.x + box.width).toBeLessThanOrEqual(width);
    expect(box.y + box.height).toBeLessThanOrEqual(901);
    await page.keyboard.press("Escape");
    await expect(dialog).toHaveCount(0);
    await expect(trigger).toBeFocused();
    await trigger.click();
    await dialog.getByRole("button", { name: "Close Premium window" }).click();
    await expect(dialog).toHaveCount(0);
  }
});
