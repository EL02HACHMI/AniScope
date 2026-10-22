import type { Page } from "@playwright/test";
import { expect, test } from "./harness";
import { mockAccount } from "./auth-fixture";
import type { Config } from "../../src/api";
import type { PremiumAccess } from "../../src/auth";

test.beforeEach(async ({ page }) => {
  await page.addInitScript(() =>
    localStorage.setItem("cookie-consent", "denied"),
  );
});

const donations = ["3", "8", "17"];
const config: Config = {
  authEnabled: true,
  aiEnabled: false,
  translationEnabled: false,
  contactEmail: "support@example.test",
  genres: [],
  billing: {
    premiumPurchaseEnabled: true,
    subscriptionEnabled: true,
    donations,
  },
};

async function premiumFixture(
  page: Page,
  options: { signedIn?: boolean; config?: Config; access?: PremiumAccess } = {},
) {
  await mockAccount(page, options.signedIn ?? true);
  // The shared legacy fixture has no donation list. Supply a complete public
  // config here without changing account fixtures used by other test suites.
  await page.route("**/api/v1/config", (route) =>
    route.fulfill({ json: options.config ?? config }),
  );
  if (options.access) {
    await page.route("**/api/v1/billing/access", (route) =>
      route.fulfill({ json: options.access }),
    );
  }
}

async function expectLocked(page: Page) {
  await expect(page.locator("main.premium-page .premium-active")).toHaveCount(
    0,
  );
  await expect(page.locator("main.premium-page .premium-offer")).toBeVisible();
}

async function expectNoOverflow(page: Page) {
  await expect
    .poll(() =>
      page.evaluate(() => {
        const width = document.documentElement.clientWidth;
        return (
          Math.max(
            document.documentElement.scrollWidth,
            document.body.scrollWidth,
          ) - width
        );
      }),
    )
    .toBeLessThanOrEqual(1);
}

async function checkArtwork(page: Page) {
  const main = page.locator("main.premium-page");
  await expect(
    main.locator(".premium-hero img.premium-hero-image"),
  ).toHaveCount(1);
  await expect(main.locator("img.premium-card-image")).toHaveCount(2);
  await expect(
    main.locator(".premium-offer img.premium-card-image"),
  ).toHaveCount(1);
  await expect(
    main.locator(".premium-support img.premium-card-image"),
  ).toHaveCount(1);
  const images = main.locator("img.premium-hero-image, img.premium-card-image");
  for (const image of await images.all()) {
    await image.scrollIntoViewIfNeeded();
    await expect(image).toHaveAttribute("alt");
    await expect
      .poll(() =>
        image.evaluate(
          (element: HTMLImageElement) =>
            element.complete &&
            element.naturalWidth > 0 &&
            element.naturalHeight > 0,
        ),
      )
      .toBe(true);
    // Decorative images may have empty alt; informative images must be named.
    if (await image.getAttribute("alt"))
      await expect(image).toHaveAccessibleName(/\S/);
  }
}

for (const viewport of [
  { name: "desktop", width: 1280, height: 900 },
  { name: "mobile", width: 390, height: 844 },
]) {
  test(`Premium ${viewport.name} keeps artwork, layout and payment actions usable`, async ({
    page,
  }) => {
    await page.setViewportSize(viewport);
    await premiumFixture(page);
    await page.route("**/api/v1/billing/subscription-session", (route) => {
      expect(route.request().method()).toBe("POST");
      expect(route.request().postDataJSON()).toEqual({ language: "en" });
      return route.fulfill({
        status: 503,
        json: {
          error: {
            code: "STRIPE_NOT_CONFIGURED",
            message: "Payments are temporarily unavailable.",
          },
        },
      });
    });
    await page.route("**/api/v1/billing/donation-session", (route) => {
      expect(route.request().method()).toBe("POST");
      expect(route.request().postDataJSON()).toEqual({
        amount: "8",
        language: "en",
      });
      return route.fulfill({
        status: 503,
        json: {
          error: {
            code: "STRIPE_NOT_CONFIGURED",
            message: "Contributions are temporarily unavailable. Please retry.",
          },
        },
      });
    });
    await page.goto("/premium");
    const main = page.locator("main.premium-page");
    await expect(
      main.getByRole("heading", {
        name: "AniWorth Premium",
        exact: true,
        level: 1,
      }),
    ).toBeVisible();
    const start = main.getByRole("button", {
      name: "Start Premium",
      exact: true,
    });
    await expect(start).toBeEnabled();
    await expect(main.getByRole("button", { name: /^Contribute / })).toHaveText(
      donations.map((amount) => `Contribute ${amount} €`),
    );
    await expect(
      main.getByText("One payment. No automatic renewal. Secured by Stripe."),
    ).toBeVisible();
    await expect(
      main.getByText(
        "The exact one-time price and currency are shown securely at checkout before you pay.",
      ),
    ).toBeVisible();
    await expect(main.locator(".premium-offer")).not.toContainText(
      /(?:[€$£]\s*\d|\d[\d.,]*\s*(?:€|\$|£|EUR|USD)|per month|\/month)/i,
    );
    await checkArtwork(page);
    await expectNoOverflow(page);
    await page.evaluate(() =>
      window.scrollTo({ top: 0, left: 0, behavior: "instant" }),
    );
    await expect.poll(() => page.evaluate(() => window.scrollY)).toBe(0);
    await page.screenshot({
      path: `test-results/premium-${viewport.name}.png`,
      fullPage: true,
      animations: "disabled",
    });

    await start.click();
    await expect(main.getByRole("alert")).toContainText(
      "Payments are temporarily unavailable.",
    );
    await expect(start).toBeEnabled();
    await expectLocked(page);
    await main
      .getByRole("button", { name: "Contribute 8 €", exact: true })
      .click();
    await expect(main.getByRole("alert")).toContainText(
      "Contributions are temporarily unavailable. Please retry.",
    );
    for (const amount of donations)
      await expect(
        main.getByRole("button", {
          name: `Contribute ${amount} €`,
          exact: true,
        }),
      ).toBeEnabled();
    await expectLocked(page);
    await expectNoOverflow(page);
  });
}

test("Premium disables all three card and pass animations for reduced motion", async ({
  page,
}) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await premiumFixture(page);
  await page.goto("/premium");
  await expect(
    page.getByRole("button", { name: "Start Premium", exact: true }),
  ).toBeEnabled();
  const animated = page.locator(
    "main.premium-page .premium-energy-line, main.premium-page .premium-hero-pass",
  );
  await expect(animated).toHaveCount(3);
  for (const element of await animated.all()) {
    await expect(element).toHaveCSS("animation-name", "none");
  }
  await expectLocked(page);
});

test("signed-out visitors can contribute but must sign in for account-bound Premium", async ({
  page,
}) => {
  await premiumFixture(page, { signedIn: false });
  await page.route("**/api/v1/billing/donation-session", (route) => {
    expect(route.request().postDataJSON()).toEqual({
      amount: "17",
      language: "en",
    });
    return route.fulfill({
      status: 503,
      json: {
        error: {
          code: "PAYMENT_UNAVAILABLE",
          message: "Contribution checkout unavailable.",
        },
      },
    });
  });
  await page.goto("/premium?stripe=donation-success");
  await expect(
    page
      .getByRole("status")
      .filter({ hasText: "Thank you for supporting AniWorth." }),
  ).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Sign in or create an account" }),
  ).toHaveAttribute(
    "href",
    "/account?next=%2Fpremium%3Fstripe%3Ddonation-success",
  );
  await expect(page.getByRole("button", { name: "Start Premium" })).toHaveCount(
    0,
  );
  await page
    .getByRole("button", { name: "Contribute 17 €", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText(
    "Contribution checkout unavailable.",
  );
  await expectLocked(page);
});

for (const state of ["account-disabled", "purchase-disabled"] as const) {
  test(`Premium does not offer checkout when ${state}`, async ({ page }) => {
    await premiumFixture(page, {
      config: {
        ...config,
        authEnabled: state !== "account-disabled",
        billing: {
          ...config.billing!,
          premiumPurchaseEnabled: state !== "purchase-disabled",
        },
      },
    });
    await page.goto("/premium");
    await expect(page.getByRole("status")).toContainText(
      state === "account-disabled"
        ? "account services are being configured"
        : "One-time Premium purchases are temporarily unavailable",
    );
    await expect(
      page.getByRole("button", { name: "Start Premium" }),
    ).toHaveCount(0);
    await expectLocked(page);
  });
}

test("active Premium retains account and billing actions when the billing portal fails", async ({
  page,
}) => {
  await premiumFixture(page, {
    access: { active: true, authenticated: true, hasSubscription: true },
  });
  await page.route("**/api/v1/billing/portal", (route) => {
    expect(route.request().postDataJSON()).toEqual({});
    return route.fulfill({
      status: 503,
      json: { error: { code: "PORTAL_UNAVAILABLE", message: "Unavailable" } },
    });
  });
  await page.goto("/premium");
  await expect(page.locator(".premium-active")).toBeVisible();
  await expect(
    page.getByRole("link", { name: "Your account", exact: true }),
  ).toHaveAttribute("href", "/account");
  await expect(page.getByRole("button", { name: "Start Premium" })).toHaveCount(
    0,
  );
  await page.getByRole("button", { name: "Manage billing" }).click();
  await expect(page.getByRole("alert")).toContainText(
    "Billing management is temporarily unavailable",
  );
  await expect(
    page.getByRole("button", { name: "Manage billing" }),
  ).toBeEnabled();
  await expect(page.locator(".premium-active")).toBeVisible();
  await expect(page.locator(".premium-support")).toBeVisible();
});

test("legacy purchases are restored only after server confirmation, never by another checkout", async ({
  page,
}) => {
  await premiumFixture(page, {
    access: { active: false, legacyAvailable: true, authenticated: true },
  });
  let attempts = 0;
  await page.route("**/api/v1/billing/restore", (route) => {
    expect(route.request().postDataJSON()).toEqual({});
    attempts += 1;
    return route.fulfill({
      json: {
        active: attempts > 1,
        legacyAvailable: true,
        hasSubscription: true,
      },
    });
  });
  await page.goto("/premium");
  await expect(page.getByRole("button", { name: "Start Premium" })).toHaveCount(
    0,
  );
  await page.getByRole("button", { name: "Restore previous purchase" }).click();
  await expect(page.getByRole("status")).toContainText(
    "No active Premium subscription was found",
  );
  await expect(
    page.getByRole("button", { name: "Manage billing" }),
  ).toBeEnabled();
  await expectLocked(page);
  await page.getByRole("button", { name: "Restore previous purchase" }).click();
  await expect(page.locator(".premium-active")).toBeVisible();
});

test("a success URL remains locked until checkout verification confirms the signed-in account", async ({
  page,
}) => {
  await premiumFixture(page);
  let confirm!: () => void;
  const confirmation = new Promise<void>((resolve) => {
    confirm = resolve;
  });
  await page.route("**/api/v1/billing/verify", async (route) => {
    expect(route.request().method()).toBe("POST");
    expect(route.request().postDataJSON()).toEqual({
      sessionId: "cs_design_confirmation",
    });
    await confirmation;
    return route.fulfill({ json: { active: true, authenticated: true } });
  });
  await page.goto("/premium?stripe=success&session_id=cs_design_confirmation");
  try {
    await expect(page.getByRole("status")).toContainText(
      "Verifying your payment",
    );
    await expect(
      page.getByRole("button", { name: "Start Premium", exact: true }),
    ).toBeDisabled();
    await expectLocked(page);
  } finally {
    confirm();
  }
  await expect(page.locator(".premium-active")).toBeVisible();
  await expect(page).toHaveURL(/\/premium$/);
});

test("fabricated checkout verification cannot unlock Premium through URL or session storage", async ({
  page,
}) => {
  await premiumFixture(page);
  await page.addInitScript(() =>
    sessionStorage.setItem("aniworth.premium", "active"),
  );
  await page.route("**/api/v1/billing/verify", (route) =>
    route.fulfill({
      status: 400,
      json: {
        error: { code: "INVALID_SESSION", message: "Unknown checkout session" },
      },
    }),
  );
  await page.goto("/premium?stripe=success&session_id=cs_fabricated");
  await expect(page.getByRole("alert")).toContainText(
    "Payment verification is unavailable",
  );
  await expect(
    page.getByRole("button", { name: "Start Premium", exact: true }),
  ).toBeEnabled();
  await expectLocked(page);
});
