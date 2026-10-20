import { test, expect } from "./harness";
import { anime, review } from "../fixtures";
import { editorialResult } from "../editorial-fixtures";

test("detail redesign preserves expansion, sorting, pagination and section order across screen sizes", async ({
  page,
}) => {
  const item = {
    ...anime,
    japaneseTitle: "カウボーイビバップ",
    titles: [...anime.titles, "カウボーイビバップ"],
    poster: null,
    episodes: 12,
    episodeMinutes: 24,
  };
  const requests: string[] = [];
  const longText =
    "TEST FIXTURE — real expansion contract. " +
    "The provided source text discusses characters and pacing without plot spoilers. ".repeat(
      12,
    );
  await page.route("**/api/v1/billing/access", r => r.fulfill({ json: { active: true } }));
  await page.route("**/api/v1/config", (r) =>
    r.fulfill({
      json: {
        authEnabled: false,
        aiEnabled: true,
        genres: [],
        contactEmail: "",
        translationEnabled: false,
      },
    }),
  );
  await page.route("**/api/v1/anime/**", (r) => {
    const url = new URL(r.request().url());
    if (url.pathname.endsWith("/reviews")) requests.push(url.search);
    return r.fulfill({
      json: url.pathname.endsWith("/editorial")
        ? editorialResult
        : url.pathname.endsWith("/reviews")
          ? {
              items: [
                {
                  ...review,
                  id: "fixture:" + url.searchParams.get("page"),
                  text: longText,
                  textTruncated: true,
                  sentiment: "positive",
                  sentimentOrigin: "source",
                },
              ],
              hasNextPage: url.searchParams.get("page") === "1",
              warnings: [],
            }
          : url.pathname.endsWith("/statistics")
            ? {
                sampleSize: 1,
                counts: { positive: 1, mixed: 0, negative: 0 },
                classificationOrigins: { source: 1, ai: 0 },
                distribution: [{ score: 8, count: 30 }],
              }
            : url.pathname.endsWith("/localization")
              ? { status: "unavailable", reviews: [] }
              : url.pathname.endsWith("/recommendations")
                ? { items: [] }
                : item,
    });
  });
  await page.goto("/anime/tenrai:1?lang=en");
  await expect(page.locator(".native-title")).toHaveText(item.japaneseTitle);
  await expect(page.locator(".detail-poster .poster-empty")).toBeVisible();
  await page.getByRole("button", { name: "Read audience reviews", exact: true }).click();
  await expect(page.locator(".review-text").first()).not.toHaveText(longText);
  await page
    .getByRole("button", { name: "Expand the excerpt", exact: true })
    .click();
  await expect(page.locator(".review-text").first()).toHaveText(longText);
  await expect(page.locator(".review-footer")).toContainText("Source excerpt");
  await page
    .getByRole("button", { name: "Collapse the review", exact: true })
    .click();
  await page.getByLabel("Sort", { exact: true }).selectOption("lowest");
  await expect
    .poll(() => requests.some((query) => query.includes("sort=lowest")))
    .toBe(true);
  await page.getByRole("button", { name: "Next", exact: true }).click();
  await expect
    .poll(() => requests.some((query) => query.includes("page=2")))
    .toBe(true);
  await expect(
    page.getByRole("button", { name: "Next", exact: true }),
  ).toBeDisabled();
  await page
    .getByRole("button", { name: "Get the verdict", exact: true })
    .click();
  await expect(page.locator("#editorial-verdict")).toBeVisible();
  await page.getByRole("button", { name: "See the full analysis", exact: true }).click();
  const order = await page
    .locator(
      "#editorial-verdict, #editorial-experience, #charts, #editorial-debate, #opinions, #for-you, #similar",
    )
    .evaluateAll((nodes) => nodes.map((node) => node.id));
  expect(order).toEqual([
    "editorial-verdict",
    "editorial-experience",
    "editorial-debate",
    "charts",
    "opinions",
    "for-you",
    "similar",
  ]);
  await expect(page.locator("#charts")).toHaveCount(1);
  for (const width of [320, 360, 390, 430, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 1000 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      `width ${width}`,
    ).toBe(true);
  }
  await page
    .getByRole("combobox", { name: "Language", exact: true })
    .selectOption("en");
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  for (const width of [320, 360, 390, 430, 768, 1024, 1440, 1920]) {
    await page.setViewportSize({ width, height: 1000 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
      `RTL width ${width}`,
    ).toBe(true);
  }
  await page.setViewportSize({ width: 390, height: 844 });
  await page.screenshot({
    path: ".local/release/detail-redesign-arabic-fixture.png",
    animations: "disabled",
    fullPage: true,
  });
});
