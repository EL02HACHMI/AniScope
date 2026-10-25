import { expect, test } from "./harness";

test("retired account, premium, support and affiliate pages redirect to the free public site", async ({
  page,
}) => {
  for (const path of [
    "/premium",
    "/account",
    "/support",
    "/affiliate-disclosure",
  ]) {
    await page.goto(path);
    await expect(page).toHaveURL(/\/$/);
    await expect(
      page.getByRole("combobox", { name: "Search for an anime" }),
    ).toBeVisible();
  }
});

test("public navigation exposes no account, premium or affiliate controls", async ({
  page,
}) => {
  await page.goto("/");
  await expect(
    page.locator(
      'a[href="/account"], a[href="/premium"], a[href="/support"], a[href="/affiliate-disclosure"]',
    ),
  ).toHaveCount(0);
  await expect(page.getByText("Premium", { exact: true })).toHaveCount(0);
  await expect(page.locator('a[href^="mailto:"]')).toHaveCount(0);
  await expect(page.locator('a[href^="tel:"]')).toHaveCount(0);
  await expect(
    page.locator('input[type="password"]'),
  ).toHaveCount(0);
});
