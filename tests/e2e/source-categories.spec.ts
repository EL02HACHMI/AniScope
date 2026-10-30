import { test, expect } from "./harness";
import { anime } from "../fixtures";

test("disabled community perspectives fall back to the real catalogue rather than an empty community view", async ({
  page,
}) => {
  let communityRequests = 0;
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
  await page.route("**/api/v1/search?**", (route) =>
    route.fulfill({
      json: {
        items: [anime],
        warnings: [],
        page: 1,
        hasNextPage: false,
        availability: "available",
      },
    }),
  );
  await page.route("**/api/v1/discover/community?**", (route) => {
    communityRequests++;
    return route.fulfill({ json: { items: [], warnings: [] } });
  });
  await page.goto("/discover?mode=controversial");
  await expect(page).toHaveURL(/\/discover$/);
  await expect(page.getByRole("combobox", { name: "Perspective" })).toHaveCount(
    0,
  );
  await expect(page.locator(".anime-card")).toHaveCount(1);
  expect(communityRequests).toBe(0);
});
