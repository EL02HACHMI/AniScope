import { expect, test } from "./harness";
import { anime } from "../fixtures";
import { mockAccount } from "./auth-fixture";

test("Premium reports unavailable checkout without pretending payment succeeded", async ({
  page,
}) => {
  await mockAccount(page);
  await page.route("**/api/v1/billing/subscription-session", (r) =>
    r.fulfill({
      status: 503,
      json: {
        error: {
          code: "STRIPE_NOT_CONFIGURED",
          message: "Payments are temporarily unavailable.",
        },
      },
    }),
  );
  await page.goto("/premium");
  await expect(
    page.getByRole("heading", {
      name: "AniWorth Premium",
      exact: true,
      level: 1,
    }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Start Premium", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText(
    "temporarily unavailable",
  );
  await expect(page.locator(".premium-active")).toHaveCount(0);
});
test("a fabricated success URL and sessionStorage do not unlock Premium", async ({
  page,
}) => {
  await page.addInitScript(() =>
    sessionStorage.setItem("aniworth.premium", "active"),
  );
  await page.goto("/premium?stripe=success");
  await expect(page.getByRole("alert")).toContainText("could not be verified");
  await expect(page.locator(".premium-active")).toHaveCount(0);
});
test("verified checkout response unlocks the signed-in account", async ({
  page,
}) => {
  await mockAccount(page);
  await page.route("**/api/v1/billing/verify", (r) => {
    expect(r.request().postDataJSON()).toEqual({
      sessionId: "cs_test_fixture",
    });
    return r.fulfill({ json: { active: true } });
  });
  await page.goto("/premium?stripe=success&session_id=cs_test_fixture");
  await expect(page.locator(".premium-active")).toBeVisible();
  await expect(page).toHaveURL(/\/premium$/);
});
test("locked analysis links to the subscription page", async ({ page }) => {
  await page.route("**/api/v1/anime/**", (r) => {
    const path = new URL(r.request().url()).pathname;
    return r.fulfill({
      json: path.endsWith("/statistics")
        ? {
            counts: { positive: 0, mixed: 0, negative: 0, unclassified: 0 },
            sampleSize: 0,
            classified: 0,
            distribution: anime.distribution,
          }
        : path.endsWith("/reviews") || path.endsWith("/recommendations")
          ? { items: [], hasNextPage: false, warnings: [] }
          : { ...anime, warnings: [] },
    });
  });
  await page.goto("/anime/anilist:1");
  await page.locator(".premium-gate-toggle").first().click();
  await expect(
    page.locator(".premium-gate-note a[href='/premium']").first(),
  ).toBeVisible();
});
