import { test, expect } from "./harness";

test("the public interface is English-only", async ({ page }) => {
  await page.goto("/?lang=fr");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await expect(
    page.getByRole("combobox", { name: "Language", exact: true }),
  ).toHaveValue("en");
  await expect(
    page.getByRole("combobox", { name: "Language", exact: true }).locator("option"),
  ).toHaveCount(1);
  await expect(
    page.getByRole("combobox", { name: "Search for an anime", exact: true }),
  ).toBeVisible();
  await expect(page).not.toHaveURL(/lang=/);
});

test("unsupported language links remain English and mobile pages do not switch to RTL", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/discover?lang=ar");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "Explore your next world.",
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
