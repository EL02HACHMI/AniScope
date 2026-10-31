import { test, expect } from "./harness";
import type { Locator, Page } from "@playwright/test";
import { aniwaPosts } from "../../src/shared/aniwa";
import { anime } from "../fixtures";

const featured = aniwaPosts.find(
  (post) => post.category === "In the conversation",
)!;

test.describe.configure({ timeout: 60_000 });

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

test("navigation groups editorial links and puts transparency and legal pages in the help menu", async ({
  page,
}) => {
  await page.setViewportSize({ width: 1280, height: 900 });
  await page.goto("/pulse");
  const nav = page.locator(".desktop-nav");
  await expect(
    nav.getByRole("button", { name: "Explore", exact: true }),
  ).toHaveCount(0);
  for (const name of [
    "Anime vs Anime",
    "Guides",
    "Anime Pulse",
  ]) {
    await expect(nav.getByRole("link", { name, exact: true })).toHaveCount(1);
  }
  for (const name of [
    "About",
    "Contact",
    "Methodology",
    "Sources and status",
    "Legal notices",
    "Privacy",
    "Terms",
  ]) {
    await expect(nav.getByRole("link", { name, exact: true })).toHaveCount(0);
  }
  const footer = page.getByRole("contentinfo");
  const guides = footer.getByRole("link", { name: "Guides", exact: true });
  const pulse = footer.getByRole("link", {
    name: "Anime Pulse",
    exact: true,
  });
  await expect(guides).toHaveAttribute("href", "/guides");
  await expect(pulse).toHaveAttribute("href", "/pulse");
  await nav.getByRole("link", { name: "Guides", exact: true }).click();
  await expect(page).toHaveURL(/\/guides$/);
  await expect(page.locator("#guides-title")).toBeVisible();
  await page.goto("/pulse");
  await nav.getByRole("link", { name: "Anime Pulse", exact: true }).click();
  await expect(page).toHaveURL(/\/pulse$/);
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Anime Pulse.",
  );

  const helpButton = page.getByRole("button", {
    name: "Help and information",
    exact: true,
  });
  await helpButton.hover();
  const help = page.getByRole("navigation", {
    name: "Help and information",
  });
  await expect(help).toBeVisible();
  const helpLinks = [
    ["About", "/about"],
    ["Contact", "/contact"],
    ["Methodology", "/methodology"],
    ["Sources and status", "/sources"],
    ["Legal notices", "/legal"],
    ["Privacy", "/privacy"],
    ["Terms", "/terms"],
  ];
  for (const [name, href] of helpLinks) {
    await expect(
      help.getByRole("link", { name: name!, exact: true }),
    ).toHaveAttribute("href", href!);
  }
  await help.getByRole("link", { name: "Privacy", exact: true }).click();
  await expect(page).toHaveURL(/\/privacy$/);
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();

  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/pulse");
  await page.locator(".mobile-toggle").click();
  const mobile = page.locator(".mobile-nav");
  await expect(
    mobile.getByRole("button", { name: "Explore", exact: true }),
  ).toHaveCount(0);
  for (const name of [
    "Anime vs Anime",
    "Guides",
    "Anime Pulse",
  ]) {
    await expect(mobile.getByRole("link", { name, exact: true })).toHaveCount(1);
  }
  for (const name of [
    "About",
    "Contact",
    "Methodology",
    "Sources and status",
    "Legal notices",
    "Privacy",
    "Terms",
  ]) {
    await expect(mobile.getByRole("link", { name, exact: true })).toHaveCount(0);
  }
  await page.getByRole("button", {
    name: "Help and information",
    exact: true,
  }).click();
  await expect(help).toBeVisible();
  await expect(
    help.getByRole("link", { name: "Terms", exact: true }),
  ).toHaveAttribute("href", "/terms");
});

test("Pulse filters and searches actual stories, resets, then opens an article", async ({
  page,
}) => {
  await page.goto("/pulse");
  const archive = page.getByRole("region", {
    name: "Less scrolling. More substance.",
  });
  await expect(archive.getByRole("article")).toHaveCount(29);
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
  await expect(archive.getByRole("article")).toHaveCount(29);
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
  await expect(page).toHaveTitle(`${featured.title} | Anime Pulse | AniWorth`);
  await expect(
    page.getByRole("complementary", { name: "Why this topic is in Pulse" }),
  ).toContainText(featured.sections[0].paragraphs[0]);
  await loadedIllustration(page.locator(".aniwa-article-hero"), featured.image);
  await page.getByRole("link", { name: "All Anime Pulse articles" }).click();
  await expect(archive.getByRole("article")).toHaveCount(29);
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
    await expect(page.locator(".aniwa-card")).toHaveCount(29);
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
