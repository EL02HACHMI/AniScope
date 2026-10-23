import { test, expect } from "./harness";

test("French pages declare French and keep a left-to-right layout", async ({
  page,
}) => {
  await page.goto("/?lang=fr");
  await expect(page.locator("html")).toHaveAttribute("lang", "fr");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  const language = page.locator(".language-selector select");
  await expect(language).toHaveValue("fr");
  await expect(language.locator("option")).toHaveCount(3);
  await expect(page.locator(".searchbox input").first()).toBeVisible();
});

test("Arabic pages switch to RTL on mobile without horizontal overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/discover?lang=ar");
  await expect(page.locator("html")).toHaveAttribute("lang", "ar");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  const language = page.locator(".language-selector select");
  await expect(language).toHaveValue("ar");
  await expect(language.locator("option")).toHaveCount(3);
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "اكتشف عالمك القادم.",
  );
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
  await expect(page.locator('a[href="/account"]')).toHaveCount(0);
  await expect(page.locator('input[type="password"]')).toHaveCount(0);
});
