import { test, expect } from "./harness";
import { anime } from "../fixtures";

test("Jikan fixture keeps explicit MAL provenance in search results", async ({
  page,
}) => {
  const item = {
    ...anime,
    id: "jikan:16498",
    malId: 16498,
    title: "TEST FIXTURE — Attack on Titan",
    scores: [
      {
        provider: "jikan",
        value: 8.5,
        scale: 10,
        votes: 200,
        url: "https://myanimelist.net/anime/16498",
      },
    ],
  };
  await page.route("**/api/v1/config", (r) =>
    r.fulfill({
      json: {
        authEnabled: false,
        aiEnabled: false,
        genres: [],
        contactEmail: "",
      },
    }),
  );
  await page.route("**/api/v1/search?**", (r) =>
    r.fulfill({
      json: {
        items: [item],
        page: 1,
        hasNextPage: false,
        warnings: [],
        availability: "available",
      },
    }),
  );
  await page.goto("/search?q=attack%20on%20titan");
  await expect(page.locator(".anime-card")).toContainText("MAL · Jikan");
  await page
    .getByRole("link", { name: /TEST FIXTURE — Attack on Titan/ })
    .click();
  await expect(page).toHaveURL(
    /\/anime\/test-fixture-attack-on-titan-16498$/,
  );
});
