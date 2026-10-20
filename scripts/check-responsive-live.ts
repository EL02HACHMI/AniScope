import { chromium, expect } from "@playwright/test";
import { mkdir, writeFile } from "node:fs/promises";
const base = process.env.PERF_URL || "http://127.0.0.1:4317";
const browser = await chromium.launch();
const page = await browser.newPage();
const results: unknown[] = [];
await mkdir(".local/performance/responsive", { recursive: true });
const errors: string[] = [];
const apiResponses: { path: string; status: number }[] = [];
page.on("response", (response) => {
  const url = new URL(response.url());
  if (url.pathname.startsWith("/api/")) apiResponses.push({ path: url.pathname, status: response.status() });
});
page.on("pageerror", (error) => errors.push(error.message));
try {
  for (const path of [
    "/",
    "/search?q=one%20punch%20man",
    "/anime/tenrai:30276",
  ]) {
    await page.goto(base + path, { waitUntil: "load", timeout: 90000 });
    if (path.startsWith("/anime")) {
      await expect(page.locator("#anime-title")).toContainText(
        /One[- ]Punch Man/i,
        { timeout: 45000 },
      );
      await expect(page.locator("#verdict")).toBeVisible();
      await expect(page.locator("#charts")).toBeAttached();
    }
    if (path.startsWith("/search"))
      await expect(page.locator(".anime-card").first()).toBeVisible({
        timeout: 45000,
      });
    for (const width of [320, 360, 390, 430, 768, 1024, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      await page.evaluate(() => document.fonts.ready);
      const overflow = await page.evaluate(
        () => document.documentElement.scrollWidth - innerWidth,
      );
      expect(overflow, `${path} ${width}`).toBeLessThanOrEqual(1);
      if (path.startsWith("/anime")) {
        if (width <= 430) {
          const verdictBox = await page.locator("#verdict").boundingBox();
          expect(verdictBox!.width).toBeGreaterThan(width - 60);
        }
        const button = page.locator(".premium-gate-toggle").first();
        await button.click();
        const dialog = page.locator(".premium-dialog");
        await expect(dialog).toBeVisible();
        await dialog.evaluate((element) => Promise.all(element.getAnimations().map((animation) => animation.finished)));
        expect(
          await dialog.evaluate((el) => el.scrollWidth - el.clientWidth),
        ).toBeLessThanOrEqual(1);
        const box = await dialog.boundingBox();
        expect(box!.x).toBeGreaterThanOrEqual(0);
        expect(box!.x + box!.width).toBeLessThanOrEqual(width);
        expect(box!.y + box!.height).toBeLessThanOrEqual(901);
        // Native dialog traps focus; Escape closes it and restores the trigger.
        for (let i = 0; i < 8; i++) {
          await page.keyboard.press("Tab");
          expect(
            await dialog.evaluate((el) => el.contains(document.activeElement)),
          ).toBe(true);
        }
        await page.screenshot({
          path: `.local/performance/responsive/premium-${width}.png`,
        });
        await page.keyboard.press("Escape");
        await expect(dialog).toHaveCount(0);
        await expect(button).toBeFocused();
        await button.click();
        await expect(dialog).toBeVisible();
        await dialog
          .getByRole("button", { name: "Close Premium window" })
          .click();
        await expect(dialog).toHaveCount(0);
      }
      await page.evaluate(() => scrollTo(0, 0));
      await page.screenshot({
        path: `.local/performance/responsive/${path === "/" ? "home" : path.startsWith("/anime") ? "detail" : "search"}-${width}.png`,
      });
      results.push({
        path,
        width,
        overflow,
        premium: path.startsWith("/anime")
          ? "opened, keyboard trapped, Escape/close, reopened, focus restored"
          : undefined,
      });
    }
  }
  expect(errors).toEqual([]);
} finally {
  await writeFile(
    ".local/performance/responsive/results.json",
    JSON.stringify(
      {
        mode: "real local compiled server and upstream APIs, no mocks",
      results,
      apiResponses,
        errors,
      },
      null,
      2,
    ),
  );
  await browser.close();
}
console.log(`PASS ${results.length} real responsive checks`);
