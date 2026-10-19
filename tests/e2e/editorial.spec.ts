import { test, expect } from "./harness";
import { anime } from "../fixtures";
import { editorialResult, editorialReviews } from "../editorial-fixtures";
import type { Page } from "@playwright/test";
import type { EditorialResult } from "../../src/shared/editorial";

async function sources(page: Page) {
  await page.route("**/api/v1/billing/access", r => r.fulfill({ json: { active: true } }));
  await page.route("**/api/v1/config", (r) =>
    r.fulfill({
      json: {
        authEnabled: false,
        aiEnabled: true,
        aiProvider: "openai-compatible",
        translationEnabled: false,
        genres: [],
        contactEmail: "",
      },
    }),
  );
  await page.route("**/api/v1/anime/**", (r) => {
    const path = new URL(r.request().url()).pathname;
    return r.fulfill({
      json: path.endsWith("/reviews")
        ? { items: editorialReviews, warnings: [], hasNextPage: false }
        : path.endsWith("/statistics")
          ? {
              sampleSize: 12,
              classified: 12,
              counts: { positive: 9, negative: 3, mixed: 0 },
              distribution: [],
              classificationOrigins: { source: 12, ai: 0 },
            }
          : path.endsWith("/recommendations")
            ? { items: [] }
            : path.endsWith("/localization")
              ? {
                  status: "unavailable",
                  reviews: [],
                  title: anime.title,
                  synopsis: anime.synopsis,
                }
              : anime,
    });
  });
}
test("editorial sections expose real fixture evidence, time, preferences and spoiler controls", async ({
  page,
}) => {
  await sources(page);
  const requests: {
    language: string;
    preferences: string;
    hideSpoilers: boolean;
  }[] = [];
  await page.route("**/api/v1/anime/*/editorial", (r) => {
    const input = r.request().postDataJSON();
    requests.push(input);
    return r.fulfill({
      json: {
        ...editorialResult,
        hasPreferences: !!input.preferences,
        personalized: input.preferences
          ? {
              ...editorialResult.strengths[0],
              text: "TEST FIXTURE — Tes envies de personnages développés rejoignent cet avis.",
            }
          : null,
      },
    });
  });
  await page.goto("/anime/tenrai:1?lang=fr");
  await page
    .getByRole("button", { name: "Get the verdict", exact: true })
    .click();
  await expect(page.locator("#editorial-verdict h3")).toHaveText(
    "Watch if you accept its trade-offs",
  );
  await expect(page.locator("#editorial-forWhom")).toHaveCount(0);
  await expect(page.locator("#editorial-time")).toHaveCount(0);
  await page.getByRole("button", { name: "See the full analysis", exact: true }).click();
  await expect(page.locator("#editorial-forWhom")).toContainText(
    "You will probably enjoy it if…",
  );
  await expect(page.locator("#editorial-time")).toContainText("4.8");
  await expect(page.locator(".editorial-result .editorial-argument").first()).toContainText(editorialResult.introduction!.text);
  await expect(
    page.locator('.editorial-result a[href^="https://"]').first(),
  ).toHaveAttribute(
    "href",
    editorialReviews[0].url,
  );
  await page.locator('.editorial-nav a[href="#editorial-debate"]').click();
  await expect(page).toHaveURL(/#editorial-debate/);
  await expect(page.locator("#editorial-debate h4")).toContainText("The pacing");
  await page
    .locator("#editorial-preferences")
    .fill("J’aime les relations entre personnages.");
  await expect(page.locator(".editorial-result")).toHaveCount(0);
  await page
    .getByRole("checkbox", { name: "Exclude identified spoilers" })
    .uncheck();
  await page
    .getByRole("button", { name: "Get the verdict", exact: true })
    .click();
  await page.getByRole("button", { name: "See the full analysis", exact: true }).click();
  await expect(page.locator(".editorial-personalized")).toContainText(
    "Tes envies",
  );
  expect(requests[0]).toEqual({
    language: "en",
    preferences: "",
    hideSpoilers: true,
  });
  expect(requests[1].preferences).toContain("personnages");
  expect(requests[1].hideSpoilers).toBe(false);
  await page.locator("#editorial").screenshot({
    path: ".local/release/editorial-desktop-fixture.png",
    animations: "disabled",
  });
});

test("Legacy Arabic URL renders English editorial and safe errors on mobile", async ({
  page,
}) => {
  await sources(page);
  await page.setViewportSize({ width: 390, height: 844 });
  const arabic = structuredClone(editorialResult);
  let failing = false;
  await page.route("**/api/v1/anime/*/editorial", (r) =>
    failing
      ? r.fulfill({
          status: 502,
          json: {
            error: {
              code: "AI_INVALID_EVIDENCE",
              message: "French server error must not leak into Arabic UI",
            },
          },
        })
      : r.fulfill({ json: arabic }),
  );
  await page.goto("/anime/tenrai:1?lang=ar");
  await page.getByRole("button", { name: "Get the verdict", exact: true }).click();
  await expect(page.locator("#editorial-verdict h3")).toHaveText(
    "Watch if you accept its trade-offs",
  );
  await expect(page.locator("#editorial-forWhom")).toHaveCount(0);
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth <= innerWidth,
    ),
  ).toBe(true);
  await page.locator("#editorial").screenshot({
    path: ".local/release/editorial-arabic-mobile-fixture.png",
    animations: "disabled",
  });
  failing = true;
  await page.getByRole("button", { name: "Get the verdict", exact: true }).click();
  await expect(page.locator("#editorial [role='alert']")).toContainText(
    "could not be validated",
  );
  await expect(page.locator(".editorial-result")).toHaveCount(0);
});

test("insufficient reviews give an honest limited reading without profiles or invented runtime", async ({
  page,
}) => {
  await sources(page);
  const limited: EditorialResult = {
    ...editorialResult,
    mode: "insufficient",
    verdict: "limited",
    introduction: null,
    strengths: [],
    risks: [],
    sample: {
      ...editorialResult.sample,
      analyzed: 1,
      confidence: "low",
      reasons: ["small_sample", "paged_sample"],
    },
    time: {
      episodes: null,
      episodeMinutes: null,
      totalMinutes: null,
      complete: false,
      engagement: "unknown",
      sourceUrl: anime.url,
    },
  };
  await page.route("**/api/v1/anime/*/editorial", (r) =>
    r.fulfill({ json: limited }),
  );
  await page.goto("/anime/tenrai:1?lang=en");
  await page
    .getByRole("button", { name: "Get the verdict", exact: true })
    .click();
  await expect(page.locator("#editorial-verdict")).toContainText(
    "Not enough evidence",
  );
  await expect(page.locator("#editorial-forWhom")).toHaveCount(0);
  await page.getByRole("button", { name: "See the full analysis", exact: true }).click();
  await expect(page.locator("#editorial-time")).toContainText(
    "metadata is incomplete",
  );
});
