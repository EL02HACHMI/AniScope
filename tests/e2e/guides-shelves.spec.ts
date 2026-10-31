import { test, expect } from "./harness";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem("cookie-consent", "denied"),
  );
});

test("guide categories use horizontally scrolling card shelves", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/guides");

  await page.locator("#guides-drama").scrollIntoViewIfNeeded();
  const drama = page.getByRole("region", { name: "Drama" });
  await expect(drama).toBeVisible();
  await expect(drama.getByRole("listitem")).toHaveCount(19);

  const rail = drama.getByRole("list", { name: "Drama guide cards" });
  expect(
    await rail.evaluate((element) => element.scrollWidth > element.clientWidth),
  ).toBe(true);

  const next = drama.getByRole("button", {
    name: "Scroll Drama guides right",
  });
  await expect(next).toBeEnabled();
  await next.click();
  await expect
    .poll(() => rail.evaluate((element) => element.scrollLeft))
    .toBeGreaterThan(0);

  await expect(
    page.getByRole("navigation", { name: "Jump to a guide category" }),
  ).toContainText("Fantasy");

  await page.getByRole("searchbox", { name: "Search guides" }).fill("Cyberpunk: Edgerunners");
  const results = page.getByRole("region", { name: "Search results" });
  await expect(results.getByRole("listitem")).toHaveCount(1);
  await expect(
    results.getByRole("link", {
      name: /Anime like Cyberpunk: Edgerunners:/,
    }),
  ).toHaveAttribute("href", "/guides/anime-like-cyberpunk-edgerunners");
});

test("guide shelves remain swipeable without page overflow on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/guides");
  await page.locator("#guides-drama").scrollIntoViewIfNeeded();
  const dramaRail = page.getByRole("list", { name: "Drama guide cards" });
  await expect(dramaRail).toBeVisible();
  expect(
    await dramaRail.evaluate((element) => element.scrollWidth > element.clientWidth),
  ).toBe(true);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= window.innerWidth,
    ),
  ).toBe(true);
});
