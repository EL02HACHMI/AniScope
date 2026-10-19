import { test, expect } from "./harness";
import { anime, review } from "../fixtures";
test("personal affinity explains its percentage, cites evidence and clears stale estimates", async ({
  page,
}, testInfo) => {
  await page.route("**/api/v1/billing/access", r => r.fulfill({ json: { active: true } }));
  await page.route("**/api/v1/config", (r) =>
    r.fulfill({
      json: {
        aiEnabled: true,
        authEnabled: false,
        genres: [],
        contactEmail: "",
      },
    }),
  );
  const requests: { preferences: string; language: string }[] = [];
  await page.route("**/api/v1/anime/**", (r) => {
    const path = new URL(r.request().url()).pathname;
    if (path.endsWith("/affinity")) {
      requests.push(r.request().postDataJSON());
      return r.fulfill({
        json: {
          percentage: 76,
          explanation: "TEST FIXTURE — These tastes fit this anime.",
          reasons: [
            {
              text: "TEST FIXTURE — Character development.",
              reviewIds: [review.id],
            },
          ],
          cautions: [],
          sampleSize: 5,
          model: "TEST FIXTURE MODEL",
          analyzedAt: "2026-10-16T00:00:00Z",
          evidence: [
            {
              id: review.id,
              source: review.provider,
              author: review.author,
              url: review.url,
            },
          ],
        },
      });
    }
    return r.fulfill({
      json: path.endsWith("/reviews")
        ? { items: [review], hasNextPage: false, warnings: [] }
        : path.endsWith("/recommendations")
          ? { items: [] }
          : path.endsWith("/statistics")
            ? {
                sampleSize: 1,
                classified: 0,
                counts: { positive: 0, mixed: 0, negative: 0, unclassified: 1 },
                percentages: { positive: 0, mixed: 0, negative: 0 },
                distribution: [],
                controversy: null,
              }
            : { ...anime, warnings: [] },
    });
  });
  await page.goto("/anime/anilist:1");
  const panel = page.locator(".affinity-panel");
  await expect(
    panel.getByRole("button", { name: "Estimate my affinity" }),
  ).toBeDisabled();
  await panel
    .getByLabel("Your tastes", { exact: true })
    .fill("J’aime les personnages travaillés et les aventures.");
  await panel.getByRole("button", { name: "Estimate my affinity" }).click();
  await expect(panel.getByText("76%", { exact: true })).toBeVisible();
  await expect(
    panel.getByText("TEST FIXTURE — Character development."),
  ).toBeVisible();
  await expect(panel.getByRole("link")).toHaveAttribute("href", review.url!);
  await panel.screenshot({ path: testInfo.outputPath("affinity.png") });
  expect(requests[0].language).toBe("en");
  expect(requests[0].preferences).toContain("personnages");
  await panel
    .getByLabel("Your tastes", { exact: true })
    .fill("Je préfère les comédies romantiques.");
  await expect(panel.getByText("76%", { exact: true })).toHaveCount(0);
  await page.getByRole("combobox", { name: "Language" }).selectOption("en");
  await expect(
    panel.getByRole("heading", { name: "Could I enjoy this anime?" }),
  ).toBeVisible();
  await expect(panel.getByLabel("Your tastes", { exact: true })).toHaveValue(
    "Je préfère les comédies romantiques.",
  );
});
