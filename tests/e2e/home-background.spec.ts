import { test, expect } from "./harness";
import { anime } from "../fixtures";

test("home methodology intro stays in flow above the method", async ({
  page,
}) => {
  await page.goto("/");
  await expect(page.locator(".home-seo-intro")).toBeVisible();
  const layout = await page.evaluate(() => {
    const intro = document.querySelector<HTMLElement>(".home-seo-intro")!;
    const lead = document.querySelector<HTMLElement>(".home-seo-intro .lead")!;
    const methodHeading = document.querySelector<HTMLElement>(
      "#home-seo-method-title",
    )!;
    const leadBox = lead.getBoundingClientRect();
    const methodBox = methodHeading.getBoundingClientRect();
    return {
      position: getComputedStyle(intro).position,
      leadBottom: leadBox.bottom + scrollY,
      methodTop: methodBox.top + scrollY,
    };
  });
  expect(layout.position).not.toBe("absolute");
  expect(layout.methodTop).toBeGreaterThanOrEqual(layout.leadBottom);
});

test("home cycles loaded backgrounds and offers pause and manual selection", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/?lang=en");
  const slides = page.locator(".home-slide");
  await expect(slides).toHaveCount(3);
  await expect(slides.nth(1)).not.toHaveAttribute("src");
  await expect(slides.nth(2)).not.toHaveAttribute("src");
  await expect.poll(() => slides.first().evaluate((image: HTMLImageElement) => image.naturalWidth > 0)).toBe(true);
  await page.clock.fastForward(6100);
  await expect
    .poll(() =>
      slides.evaluateAll((images) =>
        (images[1] as HTMLImageElement).naturalWidth > 0,
      ),
    )
    .toBe(true);
  await expect(
    page.getByRole("button", { name: "Show background 3" }),
  ).toBeEnabled();
  await page.clock.fastForward(8100);
  await expect(slides.nth(1)).toHaveClass(/is-active/);
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await page.clock.fastForward(16000);
  await expect(slides.nth(1)).toHaveClass(/is-active/);
  await page.getByRole("button", { name: "Show background 3" }).click();
  await expect(slides.nth(2)).toHaveClass(/is-active/);
  await expect(slides.nth(2)).toHaveCSS("opacity", "1");
  await expect(slides.nth(0)).toHaveCSS("opacity", "0");
  await expect(
    page.getByRole("combobox", { name: "Search for an anime" }),
  ).toBeVisible();
  await page.screenshot({
    path: ".local/release/home-fantasy-desktop.png",
    animations: "disabled",
  });
});

test("home respects reduced motion and fits Arabic mobile", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.clock.install();
  await page.goto("/?lang=ar");
  await expect(page.locator(".home-backdrops")).toHaveAttribute(
    "data-paused",
    "true",
  );
  await page.clock.fastForward(17000);
  await expect(page.locator(".home-slide").first()).toHaveClass(/is-active/);
  expect(
    await page
      .locator(".home-slide")
      .first()
      .evaluate((el) => getComputedStyle(el).animationName),
  ).toBe("none");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.screenshot({ path: ".local/release/home-arabic-mobile.png" });
});

test("home keeps the hero clean and story-based suggestions still work", async ({
  page,
}) => {
  await page.route("**/api/v1/memory-search", (route) =>
    route.fulfill({
      json: {
        method: "local-semantic",
        items: [
          {
            ...anime,
            match: "Cette histoire correspond à votre description.",
            similarity: 0.8,
          },
        ],
      },
    }),
  );
  await page.addInitScript(() =>
    localStorage.setItem("cookie-consent", "denied"),
  );
  await page.goto("/?lang=fr");
  await expect(page.locator(".search-screen")).toBeVisible();
  await expect(page.locator(".home-discovery")).toHaveCount(0);
  await expect(page.locator(".home-rail")).toHaveCount(0);
  await expect(page.locator(".home-about")).toHaveCount(0);
  await page.locator('.float-tool[data-key="story"]').click({ force: true });
  const story = page.locator(".fun-dialog");
  await expect(story).toBeVisible();
  await story
    .locator("textarea")
    .fill("Une aventure fantastique avec une héroïne déterminée.");
  await story.locator('button[type="submit"]').click();
  await expect(story.locator(".fun-result").first()).toContainText(
    "Cette histoire correspond",
  );
  await expect(page.locator('.float-tool[data-key="memory"]')).toBeVisible();
});
