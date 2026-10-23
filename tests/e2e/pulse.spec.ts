import { test, expect } from "./harness";
import type { Locator, Page } from "@playwright/test";
import { aniwaPosts } from "../../src/shared/aniwa";
import { anime } from "../fixtures";

const featured = aniwaPosts.find(
  (post) => post.category === "In the conversation",
)!;

async function loadedIllustration(image: Locator, source: string) {
  await image.scrollIntoViewIfNeeded();
  await expect(image).toBeVisible();
  await expect(image).toHaveAttribute("src", source);
  await expect
    .poll(
      () =>
        image.evaluate(
          (node: HTMLImageElement) =>
            node.complete && node.naturalWidth > 0 && node.naturalHeight > 0,
        ),
      { timeout: 10_000 },
    )
    .toBe(true);
}

async function noOverflow(page: Page) {
  const dimensions = await page.evaluate(() => ({
    viewport: window.innerWidth,
    document: document.documentElement.scrollWidth,
    body: document.body.scrollWidth,
  }));
  expect(dimensions.document, JSON.stringify(dimensions)).toBeLessThanOrEqual(
    dimensions.viewport,
  );
  expect(dimensions.body, JSON.stringify(dimensions)).toBeLessThanOrEqual(
    dimensions.viewport,
  );
}

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem("cookie-consent", "denied"),
  );
});

test("desktop Explore exposes Guides and Pulse, closes on Escape, and navigates", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/pulse");
  const nav = page.locator(".desktop-nav");
  const explore = nav.getByRole("button", { name: "Explore", exact: true });
  await expect(explore).toHaveAttribute("aria-expanded", "false");
  await expect(
    nav.getByRole("link", { name: "Guides", exact: true }),
  ).toBeHidden();
  await explore.click();
  await expect(
    nav.getByRole("link", { name: "Guides", exact: true }),
  ).toHaveAttribute("href", "/guides");
  const pulse = nav.getByRole("link", { name: "Anime Pulse", exact: true });
  await expect(pulse).toHaveAttribute("href", "/pulse");
  await expect(pulse).toHaveAttribute("aria-current", "page");
  await pulse.focus();
  await page.keyboard.press("Escape");
  await expect(explore).toHaveAttribute("aria-expanded", "false");
  await expect(explore).toBeFocused();
  await expect(pulse).toBeHidden();
  await explore.click();
  await nav.getByRole("link", { name: "Guides", exact: true }).click();
  await expect(page).toHaveURL(/\/guides$/);
  await expect(page.locator("#guides-title")).toBeVisible();
  await expect(explore).toHaveAttribute("aria-expanded", "false");
  await explore.click();
  await expect(
    nav.getByRole("link", { name: "Guides", exact: true }),
  ).toHaveAttribute("aria-current", "page");
  await pulse.click();
  await expect(page).toHaveURL(/\/pulse$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Anime Pulse.",
  );
  await expect(explore).toHaveAttribute("aria-expanded", "false");
});

test("mobile menu has a working Explore disclosure and destination navigation", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/pulse");
  const toggle = page.locator(".mobile-toggle");
  await toggle.click();
  const nav = page.locator(".mobile-nav");
  const explore = nav.getByRole("button", { name: "Explore", exact: true });
  await expect(explore).toHaveAttribute("aria-expanded", "false");
  await explore.click();
  await expect(
    nav.getByRole("link", { name: "Guides", exact: true }),
  ).toBeVisible();
  const pulse = nav.getByRole("link", { name: "Anime Pulse", exact: true });
  await expect(pulse).toBeVisible();
  await pulse.focus();
  await page.keyboard.press("Escape");
  await expect(explore).toHaveAttribute("aria-expanded", "false");
  await expect(explore).toBeFocused();
  await explore.click();
  await nav.getByRole("link", { name: "Guides", exact: true }).click();
  await expect(page).toHaveURL(/\/guides$/);
  await expect(nav).toBeHidden();
  await expect(toggle).toHaveAttribute("aria-expanded", "false");
  await toggle.click();
  await explore.click();
  await pulse.click();
  await expect(page).toHaveURL(/\/pulse$/);
  await expect(nav).toBeHidden();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Anime Pulse.",
  );
});

test("Pulse filters and searches actual stories, resets, then opens an article", async ({
  page,
}) => {
  await page.goto("/pulse");
  const archive = page.getByRole("region", {
    name: "Less scrolling. More substance.",
  });
  await expect(archive.getByRole("article")).toHaveCount(24);
  await page
    .getByRole("button", { name: "In the conversation", exact: true })
    .click();
  const categoryPosts = aniwaPosts.filter(
    (post) => post.category === "In the conversation",
  );
  await expect(archive.getByRole("article")).toHaveCount(categoryPosts.length);
  await expect(
    page.getByRole("button", { name: "In the conversation", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  const search = page.getByRole("searchbox", { name: "Search Anime Pulse" });
  await search.fill("Frieren");
  await expect(archive.getByRole("article")).toHaveCount(1);
  await expect(archive.getByRole("status")).toHaveText(
    "1 article / In the conversation",
  );
  await search.fill("no-such-pulse-story");
  await expect(archive.getByRole("article")).toHaveCount(0);
  await page.getByRole("button", { name: "Reset filters" }).click();
  await expect(search).toHaveValue("");
  await expect(archive.getByRole("article")).toHaveCount(24);
  const card = archive
    .getByRole("article")
    .filter({
      has: page.getByRole("heading", { name: featured.title, exact: true }),
    });
  await card.getByRole("link").click();
  await expect(page).toHaveURL(`/pulse/${featured.slug}`);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    featured.title,
  );
  await expect(page).toHaveTitle(`${featured.title} — Anime Pulse — AniWorth`);
  await expect(
    page.getByRole("complementary", { name: "Why this topic is in Pulse" }),
  ).toContainText(featured.sections[0].paragraphs[0]);
  await loadedIllustration(page.locator(".aniwa-article-hero"), featured.image);
  await page.getByRole("link", { name: "All Anime Pulse articles" }).click();
  await expect(archive.getByRole("article")).toHaveCount(24);
});

test("personal poll persists across reloads, is article-local, and clears persistently", async ({
  page,
}) => {
  await page.goto(`/pulse/${featured.slug}`);
  const poll = page.getByRole("region", { name: "Personal poll" });
  await expect(poll).toContainText("No public vote counts.");
  await poll.getByRole("button", { name: "On my list", exact: true }).click();
  await expect(poll.getByRole("status")).toHaveText(
    "Your choice is saved on this device.",
  );
  expect(
    await page.evaluate(
      (slug) => localStorage.getItem(`aniworth:pulse:poll:${slug}`),
      featured.slug,
    ),
  ).toBe("On my list");
  await page.reload();
  await expect(
    poll.getByRole("button", { name: "On my list", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  const other = aniwaPosts.find((post) => post.slug !== featured.slug)!;
  await page.goto(`/pulse/${other.slug}`);
  await expect(poll.getByRole("button", { pressed: true })).toHaveCount(0);
  await page.goto(`/pulse/${featured.slug}`);
  await expect(
    poll.getByRole("button", { name: "On my list", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await poll.getByRole("button", { name: "Clear choice" }).click();
  await expect(poll.getByRole("status")).toHaveText(
    "Your choice has been cleared.",
  );
  await page.reload();
  await expect(poll.getByRole("button", { pressed: true })).toHaveCount(0);
  await expect(poll.getByRole("button", { name: "Clear choice" })).toHaveCount(
    0,
  );
  expect(
    await page.evaluate(
      (slug) => localStorage.getItem(`aniworth:pulse:poll:${slug}`),
      featured.slug,
    ),
  ).toBeNull();
});

for (const width of [390, 1280]) {
  test(`Pulse archive and article load local illustrations without horizontal overflow at ${width}px`, async ({
    page,
  }) => {
    await page.setViewportSize({ width, height: width === 390 ? 844 : 900 });
    await page.goto("/pulse");
    await expect(page.locator(".aniwa-card")).toHaveCount(24);
    await loadedIllustration(
      page.locator(".aniwa-feature > img"),
      featured.image,
    );
    for (const [index, post] of aniwaPosts.entries()) {
      await loadedIllustration(
        page.locator(".aniwa-card-art").nth(index),
        post.image,
      );
    }
    await noOverflow(page);
    await page.evaluate(() => window.scrollTo(0, 0));
    await page.screenshot({
      path: `test-results/pulse-${width === 390 ? "mobile" : "desktop"}.png`,
      animations: "disabled",
    });
    await page.goto(`/pulse/${featured.slug}`);
    await loadedIllustration(
      page.locator(".aniwa-article-hero"),
      featured.image,
    );
    await page
      .getByRole("region", { name: "Sources & further reading" })
      .scrollIntoViewIfNeeded();
    await noOverflow(page);
    await page
      .getByRole("complementary", {
        name: "From the conversation to your watchlist.",
      })
      .scrollIntoViewIfNeeded();
    await noOverflow(page);
  });
}

test("failed remote catalogue artwork leaves the loaded local article illustration", async ({
  page,
}) => {
  await page.route("**/api/v1/search?**", (route) =>
    route.fulfill({
      json: {
        items: [
          {
            ...anime,
            title: featured.anime,
            titles: [featured.anime],
            banner: "https://aniworth.test/broken-pulse-cover.jpg",
          },
        ],
        page: 1,
        hasNextPage: false,
        warnings: [],
      },
    }),
  );
  await page.route("**/broken-pulse-cover.jpg", (route) =>
    route.fulfill({ status: 404, body: "Missing test image" }),
  );
  const failedCover = page.waitForResponse(
    (response) =>
      response.url().endsWith("/broken-pulse-cover.jpg") &&
      response.status() === 404,
  );
  await page.goto(`/pulse/${featured.slug}`);
  await failedCover;
  await expect(page.locator(".aniwa-article-catalogue img")).toHaveCount(0);
  await loadedIllustration(page.locator(".aniwa-article-hero"), featured.image);
});
