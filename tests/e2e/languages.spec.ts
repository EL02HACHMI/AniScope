import { test, expect } from "@playwright/test";
import { anime, review } from "../fixtures";
test("language switch translates loaded pages immediately and persists through navigation and reload", async ({
  page,
}) => {
  await page.goto("/");
  await page
    .getByRole("combobox", { name: "Langue", exact: true })
    .selectOption("en");
  await expect(page.locator("html")).toHaveAttribute("lang", "en");
  await expect(
    page.getByRole("combobox", { name: "Search for an anime", exact: true }),
  ).toHaveAttribute("placeholder", "Enter an anime title…");
  await page.goto("/about");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Another perspective on anime.",
  );
  await page
    .getByRole("combobox", { name: "Language", exact: true })
    .selectOption("ar");
  await expect(page).toHaveURL(/about$/);
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "منظور آخر للأنمي.",
  );
  await page.getByRole("link", { name: "الخصوصية", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "سياسة الخصوصية",
  );
  await page
    .getByRole("combobox", { name: "اللغة", exact: true })
    .selectOption("en");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Privacy policy",
  );
  await page.reload();
  await expect(
    page.getByRole("combobox", { name: "Language", exact: true }),
  ).toHaveValue("en");
  await page
    .getByRole("combobox", { name: "Language", exact: true })
    .selectOption("fr");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "Politique de confidentialité",
  );
  await expect(page.locator("html")).toHaveAttribute("dir", "ltr");
});
test("Arabic mobile navigation and canonical genre filters remain usable without overflow", async ({
  page,
}) => {
  await page.setViewportSize({ width: 390, height: 844 });
  await page.goto("/?lang=ar");
  await expect(page.locator("html")).toHaveAttribute("dir", "rtl");
  await page.getByRole("button", { name: "فتح القائمة", exact: true }).click();
  await page
    .getByRole("navigation", { name: "التنقل على الهاتف" })
    .getByRole("link", { name: "اكتشف", exact: true })
    .click();
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "اكتشف عالمك القادم.",
  );
  await page
    .getByRole("combobox", { name: "التصنيف", exact: true })
    .selectOption("Sci-Fi");
  await expect(page).toHaveURL(/genre=Sci-Fi/);
  await expect(
    page.getByRole("combobox", { name: "التصنيف", exact: true }),
  ).toHaveValue("Sci-Fi");
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
  ).toBe(false);
  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("lang", "ar");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(
    "اكتشف عالمك القادم.",
  );
});
test("English and Arabic account forms translate labels without changing submitted field values", async ({
  page,
}) => {
  // Explicit UI-only fixtures: no live account or database success is claimed.
  await page.route("**/api/v1/config", (route) =>
    route.fulfill({
      json: {
        authEnabled: true,
        aiEnabled: false,
        contactEmail: "",
        genres: [],
      },
    }),
  );
  await page.route("**/api/v1/auth/me", (route) =>
    route.fulfill({
      status: 401,
      json: {
        error: { code: "UNAUTHENTICATED", message: "Connexion requise." },
      },
    }),
  );
  await page.goto("/account?lang=en");
  await expect(page.getByText("Email address", { exact: true })).toBeVisible();
  await page
    .getByRole("button", { name: "Create an account", exact: true })
    .click();
  await expect(page.getByText("Public name", { exact: true })).toBeVisible();
  await page
    .locator('input[autocomplete="nickname"]')
    .fill("TEST FIXTURE NAME");
  await page
    .getByRole("combobox", { name: "Language", exact: true })
    .selectOption("ar");
  await page.getByRole("button", { name: "إنشاء حساب", exact: true }).click();
  await expect(page.getByText("الاسم العلني", { exact: true })).toBeVisible();
  await expect(page.locator('input[autocomplete="nickname"]')).toHaveValue(
    "TEST FIXTURE NAME",
  );
  await expect(page.locator('input[type="email"]')).toBeVisible();
  await expect(page.locator('input[type="password"]')).toHaveAttribute(
    "minlength",
    "12",
  );
});
test("Arabic detail keeps original review text and requests an Arabic AI analysis", async ({
  page,
}) => {
  let requestedLanguage: string | null = null;
  await page.route("**/api/v1/config", (route) =>
    route.fulfill({
      json: {
        authEnabled: false,
        aiEnabled: true,
        contactEmail: "",
        genres: [],
      },
    }),
  );
  await page.route("**/api/v1/anime/**", (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith("/summary")) {
      requestedLanguage = url.searchParams.get("lang");
      return route.fulfill({
        status: 422,
        json: {
          error: {
            code: "INSUFFICIENT_SAMPLE",
            message:
              "Échantillon insuffisant : 1/5 avis exploitables. Un avis n’est pas une preuve de visionnage.",
          },
        },
      });
    }
    const json = url.pathname.endsWith("/reviews")
      ? {
          items: [review],
          hasNextPage: false,
          warnings: [],
          coverage: "TEST FIXTURE",
        }
      : url.pathname.endsWith("/statistics")
        ? {
            sampleSize: 1,
            classified: 0,
            counts: { positive: 0, mixed: 0, negative: 0, unclassified: 1 },
            distribution: [],
            controversy: null,
          }
        : url.pathname.endsWith("/recommendations")
          ? { items: [] }
          : { ...anime, warnings: [] };
    return route.fulfill({ json });
  });
  await page.goto("/anime/anilist:1?lang=ar");
  await expect(page.getByRole("heading", { level: 1 })).toHaveText(anime.title);
  await expect(page.getByText(review.text!, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "تحليل الآراء", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("العينة غير كافية");
  expect(requestedLanguage).toBe("ar");
});
