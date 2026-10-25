import { test, expect } from "./harness";

test("legacy French language links render English and remove the query", async ({
  page,
}) => {
  await page.goto("/?lang=fr");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator(".language-selector")).toHaveCount(0);
  await expect(page.locator(".searchbox input").first()).toBeVisible();
});

test("legacy Arabic links stay English and fit mobile without overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/discover?lang=ar");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await expect(page).toHaveURL(/\/discover$/);
  await expect(page.locator(".language-selector")).toHaveCount(0);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
});

test("public edition does not expose retired account controls", async ({
  page,
}) => {
  await page.goto("/account");
  await expect(page).toHaveURL(/\/$/);
  await expect(page.locator('a[href="/account"]')).toHaveCount(0);
  await expect(page.locator('input[type="password"]')).toHaveCount(0);
});
