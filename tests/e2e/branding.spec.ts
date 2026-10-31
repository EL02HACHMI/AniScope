import { test, expect } from "./harness";

test("orange identity, local fonts, pointer focus and keyboard focus work in English including legacy language links", async ({
  page,
}, testInfo) => {
  await page.goto("/?lang=fr");
  await page.evaluate(async () => {
    await document.fonts.load('400 16px "Sora"');
  });
  await expect(page.locator(".brand-logo").first()).toHaveAttribute(
    "src",
    /\/assets\/aniworth-logo-360-[\w-]+\.webp$/,
  );
  const input = page.getByRole("combobox", { name: "Search for an anime" });
  const form = page.getByRole("search");
  const originalShadow = await form.evaluate(
    (el) => getComputedStyle(el).boxShadow,
  );
  await input.click();
  await expect(input).toHaveCSS("outline-style", "none");
  expect(await form.evaluate((el) => getComputedStyle(el).boxShadow)).toBe(
    originalShadow,
  );
  await expect(
    page.getByRole("button", { name: "Search" }),
  ).toHaveCSS("background-color", "rgb(255, 107, 53)");
  await expect(page.locator("html")).toHaveCSS(
    "font-family",
    'Sora, "Segoe UI", sans-serif',
  );
  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  await expect(input).toBeFocused();
  await expect(input).toHaveCSS("outline-style", "solid");
  await expect(input).toHaveCSS("outline-color", "rgb(255, 107, 53)");
  await page.mouse.click(0, 400);
  await page.screenshot({
    path: testInfo.outputPath("aniworth-orange-fr.png"),
  });
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator(".language-selector")).toHaveCount(0);
  await expect(
    page.getByRole("button", { name: "Search", exact: true }),
  ).toBeVisible();
  await expect(page).toHaveTitle(
    "AniWorth | Anime reviews, ratings and recommendations",
  );
  await expect(page.locator("footer")).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?lang=ar");
  await page.evaluate(async () => {
    await document.fonts.load('400 16px "Sora"');
  });
  await expect(page.locator("html")).toHaveCSS(
    "font-family",
    'Sora, "Segoe UI", sans-serif',
  );
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await expect(page.locator(".language-selector")).toHaveCount(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
  ).toBe(false);
  await page.screenshot({
    path: testInfo.outputPath("aniworth-orange-ar-mobile.png"),
  });
});

test("missing configuration is distinct from a search with no matching titles", async ({
  page,
}, testInfo) => {
  await page.route("**/api/v1/search?**", (r) =>
    r.fulfill({
      json: {
        items: [],
        page: 1,
        hasNextPage: false,
        availability: "not_configured",
        warnings: [],
      },
    }),
  );
  await page.goto("/search?q=attack%20on%20titan");
  await expect(
    page.getByRole("heading", {
      name: "Search needs a catalogue provider",
    }),
  ).toBeVisible();
  await expect(
    page.getByText("Your search could not run. No authorised provider is configured; this does not mean the anime cannot be found.", {
      exact: false,
    }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", {
      name: "No titles available for these filters",
    }),
  ).toHaveCount(0);
  await page.screenshot({
    path: testInfo.outputPath("catalogue-not-configured.png"),
    fullPage: true,
  });
  await page
    .getByRole("link", { name: "Check providers", exact: true })
    .click();
  await expect(page).toHaveURL(/sources/);
});
