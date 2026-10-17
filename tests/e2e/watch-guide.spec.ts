import { test, expect } from "./harness";
import { anime, review } from "../fixtures";
import { generateVerdict } from "../../src/shared/verdict";
import type { WatchGuideResult } from "../../src/shared/watch-guide";

const explanation: WatchGuideResult = {
  verdict: generateVerdict(anime, [{ ...review, sentiment: "mixed" }]),
  mode: "themes",
  summary: {
    text: "The expressive animation appeals to viewers, while rushed pacing can weaken character development.",
    reviewIds: [review.id],
  },
  watch: [
    {
      text: "The animation is praised for its expressive visual presentation.",
      reviewIds: [review.id],
    },
  ],
  cautions: [
    {
      text: "Rushed pacing can leave character development feeling thin.",
      reviewIds: [review.id],
    },
  ],
  fit: {
    text: "Try it if visual energy matters more to you than a gradual story.",
    reviewIds: [review.id],
  },
  sampleSize: 8,
  excludedSpoilers: 2,
  analyzedAt: "2026-10-17T10:00:00Z",
  model: "review-themes:v1",
  sources: [{ id: review.id, provider: review.provider, url: review.url }],
};

for (const state of ["success", "quota", "outage"] as const) {
  test(`public audience explanation: ${state}, automatic and stable during pagination`, async ({
    page,
  }) => {
    let calls = 0;
    await page.route("**/api/v1/anime/**", (route) => {
      const url = new URL(route.request().url());
      if (url.pathname.endsWith("/watch-guide")) {
        calls++;
        expect(route.request().postDataJSON()).toEqual({
          language: "en",
          hideSpoilers: true,
        });
        return state === "outage"
          ? route.fulfill({
              status: 503,
              json: {
                error: {
                  code: "SOURCE_REVIEWS_UNAVAILABLE",
                  message: "fixture unavailable",
                },
              },
            })
          : route.fulfill({
              json: {
                ...explanation,
                ...(state === "quota" ? { aiUnavailable: "AI_QUOTA" } : {}),
              },
            });
      }
      return route.fulfill({
        json: url.pathname.endsWith("/reviews")
          ? {
              items: [
                { ...review, id: review.id + url.searchParams.get("page") },
              ],
              hasNextPage: url.searchParams.get("page") === "1",
              warnings: [],
            }
          : url.pathname.endsWith("/statistics")
            ? { sampleSize: 1, classified: 0, counts: {}, distribution: [] }
            : url.pathname.endsWith("/recommendations")
              ? { items: [] }
              : url.pathname.endsWith("/localization")
                ? { status: "unavailable", reviews: [] }
                : anime,
      });
    });
    await page.goto("/anime/anilist:1");
    const card = page.locator(".verdict-card");
    if (state === "outage") {
      await expect(card).toContainText(
        "audience explanation is temporarily unavailable",
      );
      await expect(card.locator(".watch-guide-reasons")).toHaveCount(0);
    } else {
      await expect(card).toContainText(explanation.summary!.text);
      await expect(card).toContainText("Why give it a try");
      await expect(card).toContainText("What could put you off");
      await expect(card).toContainText("8 distinct reviews");
      await card.locator(".watch-guide-evidence summary").first().click();
      await expect(
        card.locator(".watch-guide-evidence a").first(),
      ).toHaveAttribute("href", review.url!);
      if (state === "quota") {
        await card.locator(".watch-guide-method summary").click();
        await expect(card).toContainText(
          "AI writing is temporarily unavailable",
        );
      }
    }
    await page.locator(".pager").getByRole("button", { name: "Next" }).click();
    await expect(page.locator(".pager")).toContainText("Page 2");
    expect(calls).toBe(1);
    await expect(card).not.toContainText(
      "The available audience perspectives are mixed",
    );
    for (const width of [390, 1440]) {
      await page.setViewportSize({ width, height: 900 });
      expect(
        await page.evaluate(
          () => document.documentElement.scrollWidth <= innerWidth,
        ),
      ).toBe(true);
    }
  });
}
