import { test, expect } from "@playwright/test";
import { anime, review } from "../fixtures";
test("deterministic fixture journey: search, authentic-source presentation, charts, AI disabled, recommendations", async ({
  page,
}) => {
  await page.route("**/api/v1/config", (route) =>
    route.fulfill({
      json: {
        authEnabled: false,
        aiEnabled: false,
        genres: [],
        contactEmail: "",
      },
    }),
  );
  const longSynopsis =
    "TEST FIXTURE — Une équipe voyage à travers l’espace pour accomplir ses missions. " +
    "Présentation initiale de l’univers et des personnages, sans révélation de la fin. ".repeat(
      8,
    );
  // API responses below are test fixtures, never a claim of live provider success.
  await page.route("**/api/v1/search?**", (r) =>
    r.fulfill({
      json: {
        items: [anime],
        page: 1,
        hasNextPage: false,
        warnings: ["TEST FIXTURE"],
      },
    }),
  );
  await page.route("**/api/v1/anime/**", (r) => {
    const path = new URL(r.request().url()).pathname;
    const json = path.endsWith("/reviews")
      ? {
          items: [review],
          hasNextPage: false,
          coverage: "TEST FIXTURE",
          warnings: [],
        }
      : path.endsWith("/statistics")
        ? {
            sampleSize: 1,
            classified: 0,
            counts: { positive: 0, mixed: 0, negative: 0, unclassified: 1 },
            distribution: anime.distribution,
            controversy: null,
          }
        : path.endsWith("/recommendations")
          ? {
              items: [
                {
                  anime: {
                    ...anime,
                    id: "anilist:2",
                    title: "TEST FIXTURE — Similar anime",
                  },
                  reason: "TEST FIXTURE — recommandation de source",
                },
              ],
            }
          : { ...anime, synopsis: longSynopsis, warnings: [] };
    return r.fulfill({ json });
  });
  await page.goto("/");
  await expect(page.getByRole("search")).toBeVisible();
  await expect(page.locator("main .content-section")).toHaveCount(0);
  const input = page.getByRole("combobox", { name: "Rechercher un anime" });
  await input.fill("Cowboy");
  await expect(page.getByRole("listbox").getByRole("option")).toBeVisible();
  await input.press("ArrowDown");
  await input.press("Enter");
  await expect(page).toHaveURL(/anime\/anilist:1/);
  await expect(
    page.getByRole("heading", { name: anime.title, exact: true }),
  ).toBeVisible();
  const introduction = page.getByRole("region", {
    name: "Introduction de l’anime",
  });
  await expect(
    introduction.getByRole("heading", { name: "Introduction", exact: true }),
  ).toBeVisible();
  await expect(introduction.locator("p").first()).toContainText(
    "Une équipe voyage à travers l’espace",
  );
  await expect(introduction.locator("p").first()).not.toHaveText(longSynopsis);
  await introduction
    .getByText("Lire le synopsis complet", { exact: true })
    .click();
  await expect(introduction.locator("details p")).toHaveText(longSynopsis);
  await expect(
    page.locator(".score-panel").getByText("85", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText(review.text!, { exact: true })).toBeVisible();
  await expect(
    page.getByText("TEST FIXTURE", { exact: true }).first(),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Analyser les avis" }),
  ).toBeDisabled();
  await expect(
    page.getByRole("link", { name: "Lire à la source" }),
  ).toHaveAttribute("href", review.url!);
  await page.route(review.url!, (route) =>
    route.fulfill({
      contentType: "text/html",
      body: "<h1>Original source navigation — TEST FIXTURE</h1>",
    }),
  );
  const popupPromise = page.waitForEvent("popup");
  await page.getByRole("link", { name: "Lire à la source" }).click();
  const popup = await popupPromise;
  await expect(popup).toHaveURL(review.url!);
  await popup.close();
  await expect(page.getByText("Données du graphique (AniList)")).toBeVisible();
  await expect(page.getByRole("link", { name: /Similar anime/ })).toBeVisible();
  await page.getByRole("link", { name: /Similar anime/ }).click();
  await expect(page).toHaveURL(/anilist:2/);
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
  await page.getByRole("button", { name: "Ouvrir le menu" }).click();
  await page
    .getByRole("navigation", { name: "Navigation mobile" })
    .getByRole("link", { name: "Explorer", exact: true })
    .click();
  await expect(page).toHaveURL(/discover/);
  await expect(
    page.getByRole("heading", {
      name: "La recherche attend une source de catalogue",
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
          message: "Fournisseur indisponible — TEST",
        },
      },
    }),
  );
  await page.goto("/search?q=Cowboy");
  await expect(page.getByRole("alert")).toContainText(
    "Fournisseur indisponible",
  );
  for (const path of ["about", "privacy", "terms", "sources", "methodology"]) {
    await page.goto("/" + path);
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  }
  await page.goto("/missing-page");
  await expect(
    page.getByRole("heading", { name: "Cette page n’existe pas" }),
  ).toBeVisible();
});
