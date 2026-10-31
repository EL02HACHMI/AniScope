import { test, expect } from "./harness";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem("cookie-consent", "denied"),
  );
});

test("source status cards show a local logo for every provider", async ({
  page,
}) => {
  await page.route("**/api/v1/providers/status", (route) =>
    route.fulfill({
      json: {
        providers: [
          "anilist",
          "jikan",
          "kitsu",
          "tenrai",
          "myanimelist",
        ].map((name) => ({
          name,
          enabled: true,
          available: true,
          reason: "Available for testing.",
          capabilities: ["catalogue"],
          lastSuccess: "2026-10-31T12:00:00.000Z",
        })),
        community: { enabled: false, reason: "Disabled for testing." },
        ai: { enabled: false },
      },
    }),
  );

  await page.goto("/sources");
  await expect(page.locator(".source-provider-panel")).toHaveCount(5);

  for (const provider of [
    "anilist",
    "jikan",
    "kitsu",
    "tenrai",
    "myanimelist",
  ]) {
    const logo = page.locator(`.source-provider-logo-${provider} img`);
    await expect(logo).toBeVisible();
    const loaded = await logo.evaluate((image: HTMLImageElement) => {
      const source = new URL(image.currentSrc || image.src);
      return {
        complete: image.complete,
        naturalWidth: image.naturalWidth,
        local: source.protocol === "data:" || source.origin === location.origin,
      };
    });
    expect(loaded.complete).toBe(true);
    expect(loaded.naturalWidth).toBeGreaterThan(0);
    expect(loaded.local).toBe(true);
  }

  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
