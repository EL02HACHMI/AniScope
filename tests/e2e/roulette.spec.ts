import { test, expect } from "./harness";
import { anime } from "../fixtures";

const contenders = Array.from({ length: 8 }, (_, index) => ({
  ...anime,
  id: `tenrai:${index + 100}`,
  malId: index + 100,
  title: `TEST PICK ${index + 1}`,
  genres: ["Action"],
  episodes: 12,
}));
async function start(
  page: import("@playwright/test").Page,
  options: { markFirstAsSeen?: boolean } = {},
) {
  await page.addInitScript(() =>
    localStorage.setItem("cookie-consent", "denied"),
  );
  await page.goto("/?lang=en");
  await page.locator('.float-tool[data-key="fate"]').click({ force: true });
  const dialog = page.locator(".roulette-dialog");
  await expect(dialog).toBeVisible();
  await dialog.getByLabel("From year").selectOption("2000");
  await dialog.getByLabel("To year").selectOption("2025");
  if (options.markFirstAsSeen) {
    const first = dialog
      .locator(".roulette-watched-results")
      .getByRole("button", { name: /TEST PICK 1/ });
    await expect(first).toBeVisible();
    await first.click();
    await expect(first).toHaveAttribute("aria-pressed", "true");
  }
  await dialog.getByRole("button", { name: "Continue", exact: true }).click();
  await dialog.getByRole("button", { name: "Action", exact: true }).click();
  await dialog.getByRole("button", { name: "Continue", exact: true }).click();
  await dialog.getByRole("button", { name: "Series", exact: true }).click();
  await dialog
    .getByRole("button", { name: "Up to 26 episodes", exact: true })
    .click();
  await dialog.getByRole("button", { name: "Continue", exact: true }).click();
  await dialog.getByRole("button", { name: "The highest rated" }).click();
  return dialog;
}
test("mobile quiz uses real response candidates, reduced motion, remembered tastes and rerolls", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setViewportSize({ width: 390, height: 844 });
  await page.addInitScript(() =>
    Object.defineProperty(window.crypto, "getRandomValues", {
      value: (array: Uint32Array) => {
        array.fill(0);
        return array;
      },
    }),
  );
  const requests: unknown[] = [];
  let finishSelection!: () => void;
  const selectionGate = new Promise<void>((resolve) => {
    finishSelection = resolve;
  });
  await page.route("**/api/v1/search*", (route) =>
    route.fulfill({ json: { items: contenders.slice(0, 1) } }),
  );
  await page.route("**/api/v1/roulette", async (route) => {
    requests.push(route.request().postDataJSON());
    await selectionGate;
    return route.fulfill({
      json: { items: contenders, considered: 48, partial: false },
    });
  });
  const dialog = await start(page);
  await dialog.screenshot({
    path: ".local/review-decision/roulette-quiz-mobile.png",
    animations: "disabled",
  });
  await dialog.getByRole("button", { name: "Let fate choose" }).click();
  await expect(dialog.locator(".roulette-loader-icon")).toBeVisible();
  finishSelection();
  await expect(dialog.locator(".roulette-winner h3")).toHaveText("TEST PICK 1");
  await dialog.screenshot({
    path: ".local/review-decision/roulette-result-mobile.png",
    animations: "disabled",
  });
  expect(requests).toEqual([
    {
      genres: ["Action"],
      format: "series",
      length: "short",
      priority: "score",
      mood: "",
      excludeIds: [],
      watchedIds: [],
      yearFrom: 2000,
      yearTo: 2025,
    },
  ]);
  await expect(
    dialog.getByRole("link", { name: "Is it worth my time?" }),
  ).toHaveAttribute("href", "/anime/test-pick-1-100");
  await dialog.getByRole("button", { name: "Give me another pick" }).click();
  await expect(dialog.locator(".roulette-winner h3")).toHaveText("TEST PICK 2");
  expect(requests).toHaveLength(1);
  expect(await dialog.evaluate((el) => el.scrollWidth <= el.clientWidth)).toBe(
    true,
  );
  await dialog.getByRole("button", { name: "Close anime roulette" }).click();
  await page.locator('.float-tool[data-key="fate"]').click({ force: true });
  await page.getByRole("button", { name: "Change my taste" }).click();
  await page
    .locator(".roulette-dialog")
    .getByRole("button", { name: "Continue", exact: true })
    .click();
  await expect(
    page.getByRole("button", { name: "Action", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
});

test("watched anime stay excluded from the roulette request and winner", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.addInitScript(() =>
    Object.defineProperty(window.crypto, "getRandomValues", {
      value: (array: Uint32Array) => {
        array.fill(0);
        return array;
      },
    }),
  );
  await page.route("**/api/v1/search*", (route) =>
    route.fulfill({ json: { items: contenders.slice(0, 1) } }),
  );
  const requests: Array<Record<string, unknown>> = [];
  await page.route("**/api/v1/roulette", (route) => {
    const body = route.request().postDataJSON() as Record<string, unknown>;
    requests.push(body);
    const watchedIds = body.watchedIds as string[];
    return route.fulfill({
      json: {
        items: contenders.filter((anime) => !watchedIds.includes(anime.id)),
        considered: contenders.length,
        partial: false,
      },
    });
  });

  const dialog = await start(page, { markFirstAsSeen: true });
  await dialog.getByRole("button", { name: "Let fate choose" }).click();
  await expect(dialog.locator(".roulette-winner h3")).toHaveText(
    "TEST PICK 2",
  );
  expect(requests).toHaveLength(1);
  expect(requests[0].watchedIds).toEqual(["tenrai:100"]);
  expect(requests[0].yearFrom).toBe(2000);
  expect(requests[0].yearTo).toBe(2025);
  await expect(
    dialog.locator(".roulette-winner h3"),
  ).not.toHaveText("TEST PICK 1");
});

test("a browser that used its weekly free session is offered Premium", async ({
  page,
}) => {
  await page.route("**/api/v1/roulette", (route) =>
    route.fulfill({
      status: 429,
      json: {
        error: {
          code: "ROULETTE_WEEKLY_LIMIT",
          message:
            "Your free roulette pick is used for this week. Premium gives you unlimited picks.",
        },
      },
    }),
  );
  const dialog = await start(page);
  await dialog.getByRole("button", { name: "Let fate choose" }).click();
  await expect(dialog.locator(".roulette-empty")).toContainText(
    "Your free roulette pick is used for this week.",
  );
  await expect(
    dialog.getByRole("link", { name: "Get Premium for unlimited picks" }),
  ).toHaveAttribute("href", "/premium");
});

test("desktop wheel rotates then lands on the exact selected segment", async ({
  page,
}) => {
  await page.addInitScript(() =>
    Object.defineProperty(window.crypto, "getRandomValues", {
      value: (array: Uint32Array) => {
        array.fill(0);
        return array;
      },
    }),
  );
  await page.route("**/api/v1/roulette", (route) =>
    route.fulfill({
      json: { items: contenders, considered: 48, partial: false },
    }),
  );
  const dialog = await start(page);
  await dialog.screenshot({
    path: ".local/review-decision/roulette-quiz-desktop.png",
    animations: "disabled",
  });
  await dialog.getByRole("button", { name: "Let fate choose" }).click();
  await expect(dialog.locator(".roulette-wheel-frame")).toHaveClass(
    /is-spinning/,
  );
  const before = await dialog
    .locator(".roulette-disk")
    .evaluate((el) => getComputedStyle(el).transform);
  await page.waitForTimeout(350);
  const after = await dialog
    .locator(".roulette-disk")
    .evaluate((el) => getComputedStyle(el).transform);
  expect(after).not.toBe(before);
  await expect(dialog.locator(".roulette-winner h3")).toHaveText(
    "TEST PICK 1",
    { timeout: 8000 },
  );
  const degrees = await dialog
    .locator(".roulette-disk")
    .evaluate((el) =>
      Number(
        (el as HTMLElement).style.transform.match(
          /rotate\(([-\d.]+)deg\)/,
        )?.[1],
      ),
    );
  expect(degrees % 360).toBeCloseTo(337.5, 2);
  await dialog.getByRole("button", { name: "Close anime roulette" }).click();
});
for (const state of ["empty", "failure"] as const) {
  test(`roulette handles ${state} without drawing an invented winner`, async ({
    page,
  }) => {
    await page.route("**/api/v1/roulette", (route) =>
      state === "empty"
        ? route.fulfill({ json: { items: [], considered: 0, partial: false } })
        : route.fulfill({
            status: 503,
            json: {
              error: {
                code: "ROULETTE_UNAVAILABLE",
                message: "Catalogue fixture unavailable",
              },
            },
          }),
    );
    const dialog = await start(page);
    await dialog.getByRole("button", { name: "Let fate choose" }).click();
    await expect(dialog.locator("h2")).toHaveText(
      state === "empty"
        ? "Let's widen the possibilities."
        : "The catalogue needs a moment.",
    );
    await expect(dialog.locator(".roulette-winner")).toHaveCount(0);
    await expect(
      dialog.getByRole("button", { name: "Adjust my choices" }),
    ).toBeEnabled();
    await page.keyboard.press("Escape");
    await expect(dialog).not.toBeVisible();
  });
}
