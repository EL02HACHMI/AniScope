import type { Page } from "@playwright/test";
import { test, expect } from "./harness";
import { analyzeAnimeEvaluation } from "../../src/shared/evaluation";
import { anime, positiveEvaluationReviews } from "../fixtures";

const detailPath = "/anime/test-fixture-cowboy-bebop-1";
const evaluation = analyzeAnimeEvaluation(positiveEvaluationReviews);

async function routeDetail(page: Page) {
  await page.route(`**/api/v1/anime/test-fixture-cowboy-bebop-1`, (route) =>
    route.fulfill({
      json: {
        ...anime,
        publicPath: detailPath,
        episodes: 26,
        episodeMinutes: 24,
        warnings: [],
      },
    }),
  );
  await page.route(
    `**/api/v1/anime/test-fixture-cowboy-bebop-1/evaluation`,
    (route) => route.fulfill({ json: evaluation }),
  );
  await page.route(
    `**/api/v1/anime/test-fixture-cowboy-bebop-1/recommendations`,
    (route) => route.fulfill({ json: { items: [] } }),
  );
}

test("the anime index redirects to Discover", async ({ page }) => {
  await page.goto("/anime");
  await expect(page).toHaveURL(/\/discover$/);
  await expect(page.locator("main")).toBeVisible();
});

test("a direct anime URL answers whether it is worth watching", async ({
  page,
}) => {
  await routeDetail(page);
  await page.goto(detailPath);
  await expect(page).toHaveURL(/\/anime\/test-fixture-cowboy-bebop-1$/);
  await expect(
    page.getByRole("heading", { level: 1, name: anime.title }),
  ).toBeVisible();
  await expect(page.getByRole("heading", { name: "Watch", exact: true })).toBeVisible();
  await expect(page.getByLabel("Worth It Score 89.4 out of 100")).toHaveText(
    "89.4/100",
  );
  await expect(
    page.getByRole("heading", { name: "Behind the verdict" }),
  ).toBeVisible();
  await expect(
    page.getByRole("heading", { name: "The watch plan" }),
  ).toBeVisible();
  await expect(
    page.getByText("10h 24m", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("Why watch")).toBeVisible();
  const reviews = page.locator(".evidence-excerpts");
  await expect(reviews.locator("blockquote").first()).toBeHidden();
  await reviews.locator("summary").click();
  await expect(reviews.getByText(/The characters are excellent/)).toBeVisible();
  await reviews.locator("summary").click();
  await expect(reviews.locator("blockquote").first()).toBeHidden();
  await expect(
    page.getByRole("heading", { name: "Check official catalogues" }),
  ).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "On this page" }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Find where to watch" }),
  ).toHaveAttribute("href", "#watch-section");
});

test("the evaluation has no horizontal overflow on mobile", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await routeDetail(page);
  await page.goto(detailPath);
  await expect(page.getByRole("heading", { name: "Watch", exact: true })).toBeVisible();
  await expect(
    page.getByRole("navigation", { name: "On this page" }),
  ).toBeVisible();
  await expect(
    page.getByRole("img", { name: /Rating distribution/ }),
  ).toBeVisible();
  await expect(
    page.getByLabel("Three episode checkpoint: 1h 12m"),
  ).toBeVisible();
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth + 1,
  );
  expect(overflow).toBe(false);
});

test("branded loading follows the real request and respects reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 320, height: 844 });
  await routeDetail(page);
  let release!: () => void;
  const ready = new Promise<void>((resolve) => {
    release = resolve;
  });
  await page.route(
    "**/api/v1/anime/test-fixture-cowboy-bebop-1/evaluation",
    async (route) => {
      await ready;
      await route.fulfill({ json: evaluation });
    },
  );
  try {
    await page.goto(detailPath);
    const loader = page.getByRole("status", { name: "Calculating your score" });
    await expect(loader).toBeVisible();
    const logo = loader.getByRole("img", { name: "AniWorth" });
    await expect
      .poll(() =>
        logo.evaluate((element) => (element as HTMLImageElement).naturalWidth),
      )
      .toBeGreaterThan(0);
    expect(
      await logo.evaluate((element) => getComputedStyle(element).animationName),
    ).toBe("none");
    await expect(page.getByLabel("Worth It Score 89.4 out of 100")).toHaveCount(
      0,
    );
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth > innerWidth,
      ),
    ).toBe(false);
    release();
    await expect(
      page.getByLabel("Worth It Score 89.4 out of 100"),
    ).toBeVisible();
    await expect(loader).toHaveCount(0);
  } finally {
    release();
  }
});

test("infographics and the editorial hero remain readable across screen sizes", async ({
  page,
}, testInfo) => {
  await routeDetail(page);
  const takeText =
    "Believable relationships give the story's twists their weight. We would recommend this for viewers who want a character drama, with the animation and music reinforcing that emotional pull.";
  await page.route(
    "**/api/v1/anime/test-fixture-cowboy-bebop-1/evaluation",
    (route) => route.fulfill({
      json: {
        ...evaluation,
        editorialTake: {
          text: takeText,
          citedReviewIds: [positiveEvaluationReviews[0].id],
        },
      },
    }),
  );
  await page.goto(detailPath);
  await expect(page.getByRole("heading", { name: "Watch", exact: true })).toBeVisible();
  await expect(
    page.getByRole("complementary", { name: "AniWorth's take" }),
  ).toContainText(takeText);
  const cookieChoice = page.getByRole("button", { name: "Reject", exact: true });
  if (await cookieChoice.isVisible()) await cookieChoice.click();
  for (const width of [320, 390, 768, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    const layout = await page.evaluate(() => {
      const hero = document
        .querySelector(".detail-hero")!
        .getBoundingClientRect();
      const verdict = document
        .querySelector(".hero-verdict")!
        .getBoundingClientRect();
      const take = document
        .querySelector(".editorial-take")!
        .getBoundingClientRect();
      const heading = document
        .querySelector("#hero-verdict-title")!
        .getBoundingClientRect();
      const charts = [
        ...document.querySelectorAll(
          ".score-ring, .audience-columns, .criteria-chart, .episode-checkpoints",
        ),
      ].map((element) => element.getBoundingClientRect());
      return {
        clippedVerdict: verdict.bottom > hero.bottom,
        clippedTake:
          take.bottom > hero.bottom ||
          take.left < verdict.left ||
          take.right > verdict.right,
        takeBelowVerdict: take.top >= heading.bottom,
        overflow: document.documentElement.scrollWidth > innerWidth + 1,
        clippedChart: charts.some(
          (rect) => rect.width < 80 || rect.left < 0 || rect.right > innerWidth,
        ),
      };
    });
    expect(layout, `viewport ${width}`).toEqual({
      clippedVerdict: false,
      clippedTake: false,
      takeBelowVerdict: true,
      overflow: false,
      clippedChart: false,
    });
    if (width === 390 || width === 1440) {
      const path = testInfo.outputPath(`editorial-hero-${width}.png`);
      await page.locator(".detail-hero").screenshot({ path });
      await testInfo.attach(`editorial-hero-${width}`, {
        path,
        contentType: "image/png",
      });
    }
  }
  const summary = page.locator("#worth-score-section summary");
  await summary.focus();
  await page.keyboard.press("Enter");
  await expect(page.locator("#worth-score-section details")).toHaveAttribute(
    "open",
    "",
  );
  await expect(
    page.locator("#worth-score-section .detail-method-list"),
  ).toBeVisible();
});
test("mobile navigation and missing provider state", async ({ page }) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.route("**/api/v1/search?**", (r) =>
    r.fulfill({
      json: {
        items: [],
        page: 1,
        hasNextPage: false,
        availability: "not_configured",
        warnings: [],
      },
    }),
  );
  await page.goto("/");
  await page.getByRole("button", { name: "Open menu" }).click();
  await page
    .getByRole("navigation", { name: "Mobile navigation" })
    .getByRole("link", { name: "Discover", exact: true })
    .click();
  await expect(page).toHaveURL(/discover/);
  await expect(
    page.getByRole("heading", {
      name: "Search needs a catalogue provider",
    }),
  ).toBeVisible();
  await expect(page.locator("body")).not.toHaveJSProperty("scrollWidth", 1000);
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > window.innerWidth,
  );
  expect(overflow).toBe(false);
});
test("provider outage is visible and legal pages work", async ({ page }) => {
  await page.route("**/api/v1/search?**", (r) =>
    r.fulfill({
      status: 503,
      json: {
        error: {
          code: "PROVIDER_ERROR",
          message: "Fournisseur indisponible. TEST",
        },
      },
    }),
  );
  await page.goto("/search?q=Cowboy");
  await expect(page.getByRole("alert")).toContainText(
    "Fournisseur indisponible",
  );
  for (const path of ["about", "privacy", "terms", "sources"]) {
    await page.goto("/" + path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }
  await page.goto("/missing-page");
  await expect(
    page.getByRole("heading", { name: "This page does not exist" }),
  ).toBeVisible();
});
