import { test, expect } from "./harness";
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
  await expect(page).toHaveURL(/about\?lang=ar$/);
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
test("public edition redirects retired accounts and exposes no favourites", async ({
  page,
}) => {
  await page.goto("/account?lang=en");
  await expect(page).toHaveURL(/\/(?:\?lang=en)?$/);
  await expect(page.locator('a[href="/account"]')).toHaveCount(0);
  await expect(page.locator('input[type="password"]')).toHaveCount(0);
  await expect(page.getByRole("search")).toBeVisible();
});
test("Arabic translated reviews retain their original and request Arabic AI analysis", async ({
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
    if (url.pathname.endsWith("/editorial")) {
      requestedLanguage = route.request().postDataJSON().language;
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
    if (url.pathname.endsWith("/localization"))
      return route.fulfill({
        json: {
          language: "ar",
          status: "translated",
          title: anime.title,
          synopsis: "ملخص اختبار مترجم للأنمي",
          reviews: [{ id: review.id, text: "رأي اختباري مترجم إلى العربية" }],
          model: "TEST FIXTURE TRANSLATOR",
          translatedAt: "2026-10-16T00:00:00Z",
        },
      });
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
  await expect(
    page.getByText("رأي اختباري مترجم إلى العربية", { exact: true }),
  ).toBeVisible();
  await expect(page.getByText("ترجمة آلية", { exact: true })).toBeVisible();
  await page.getByText("عرض الرأي الأصلي", { exact: true }).click();
  await expect(page.getByText(review.text!, { exact: true })).toBeVisible();
  await page.getByRole("button", { name: "تحليل الآراء", exact: true }).click();
  await expect(page.getByRole("alert")).toContainText("نحتاج إلى آراء");
  expect(requestedLanguage).toBe("ar");
});
