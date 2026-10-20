import { test, expect } from "./harness";
import { anime } from "../fixtures";

test("memory search submits a description and links honest catalogue matches", async ({
  page,
}) => {
  await page.route("**/api/v1/memory-search", (route) =>
    route.fulfill({
      json: {
        method: "local-semantic",
        items: [
          {
            ...anime,
            match: "Semantic match with your description.",
            similarity: 0.82,
          },
        ],
      },
    }),
  );
  await page.goto("/memory-search?lang=en");
  await page
    .getByLabel("Your memory", { exact: true })
    .fill("A student discovers supernatural powers at school.");
  await page.getByRole("button", { name: "Find this anime", exact: true }).click();
  await expect(page.getByRole("heading", { name: anime.title })).toBeVisible();
  await expect(page.getByText("Semantic match with your description.")).toBeVisible();
  await expect(page.getByRole("link", { name: "View anime" })).toHaveAttribute(
    "href",
      "/anime/test-fixture-cowboy-bebop-1",
  );
});
