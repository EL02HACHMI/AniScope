import { test, expect } from "./harness";

test("home cycles loaded backgrounds and offers pause and manual selection", async ({
  page,
}) => {
  await page.clock.install();
  await page.goto("/?lang=fr");
  const slides = page.locator(".home-slide");
  await expect(slides).toHaveCount(3);
  await expect
    .poll(() =>
      slides.evaluateAll((images) =>
        images.every((image) => (image as HTMLImageElement).naturalWidth > 0),
      ),
    )
    .toBe(true);
  await expect(
    page.getByRole("button", { name: "Afficher le décor 3" }),
  ).toBeEnabled();
  await page.clock.fastForward(8100);
  await expect(slides.nth(1)).toHaveClass(/is-active/);
  await page.getByRole("button", { name: "Pause", exact: true }).click();
  await page.clock.fastForward(16000);
  await expect(slides.nth(1)).toHaveClass(/is-active/);
  await page.getByRole("button", { name: "Afficher le décor 3" }).click();
  await expect(slides.nth(2)).toHaveClass(/is-active/);
  await expect(slides.nth(2)).toHaveCSS("opacity", "1");
  await expect(slides.nth(0)).toHaveCSS("opacity", "0");
  await expect(
    page.getByRole("combobox", { name: "Rechercher un anime" }),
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
