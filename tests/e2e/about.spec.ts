import { test, expect } from "./harness";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem("cookie-consent", "denied"),
  );
});

for (const width of [1280, 390]) {
  test(`About uses local illustrations and infographics without overflow at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: 900 });
    await page.goto("/about");

    await expect(
      page.getByRole("heading", {
        level: 1,
        name: "Another perspective on anime.",
      }),
    ).toBeVisible();
    await expect(page.locator(".about-hero-visual")).toBeVisible();
    await expect(page.locator(".about-flow > li")).toHaveCount(3);
    await expect(page.locator(".about-principle-grid > article")).toHaveCount(4);

    const images = page.locator(".about-hero-visual img");
    await expect(images).toHaveCount(6);
    for (let index = 0; index < (await images.count()); index += 1) {
      expect(
        await images.nth(index).evaluate((image: HTMLImageElement) => ({
          complete: image.complete,
          naturalWidth: image.naturalWidth,
        })),
      ).toEqual(
        expect.objectContaining({ complete: true, naturalWidth: expect.any(Number) }),
      );
      expect(
        await images.nth(index).evaluate((image: HTMLImageElement) => image.naturalWidth),
      ).toBeGreaterThan(0);
    }

    await page.locator(".about-tagline").scrollIntoViewIfNeeded();
    await expect(page.locator(".about-tagline")).toHaveClass(/visible/);
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  });
}
