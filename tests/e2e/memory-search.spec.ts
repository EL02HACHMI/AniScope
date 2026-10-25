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
  await page.goto("/");
  await page.locator('.float-tool[data-key="memory"]').click({ force: true });
  const dialog = page.locator(".fun-dialog");
  await expect(
    dialog.getByRole("heading", { name: "What do you remember?" }),
  ).toBeVisible();
  await dialog
    .getByLabel("Your description", { exact: true })
    .fill("A student discovers supernatural powers at school.");
  await dialog.getByRole("button", { name: "Find that anime" }).click();
  await expect(
    dialog.getByText("Semantic match with your description."),
  ).toBeVisible();
  await expect(
    dialog.getByRole("link", { name: new RegExp(anime.title) }),
  ).toHaveAttribute("href", "/anime/test-fixture-cowboy-bebop-1");
});
