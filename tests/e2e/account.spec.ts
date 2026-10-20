import { expect, test } from "./harness";
import { mockAccount } from "./auth-fixture";

test("anonymous visitors must sign in before checkout and registration returns to Premium", async ({
  page,
}) => {
  await mockAccount(page, false);
  let checkoutCalls = 0;
  await page.route("**/api/v1/billing/subscription-session", (route) => {
    checkoutCalls++;
    return route.fulfill({
      status: 503,
      json: {
        error: {
          code: "STRIPE_NOT_CONFIGURED",
          message: "TEST FIXTURE — payments unavailable.",
        },
      },
    });
  });
  await page.goto("/premium");
  await expect(
    page.getByRole("button", { name: "Start Premium", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("link", { name: "Sign in or create an account" })
    .click();
  await page
    .getByRole("button", { name: "Create an account", exact: true })
    .click();
  await page.getByLabel("Name", { exact: true }).fill("Anime Fan");
  await page.getByLabel("Email", { exact: true }).fill("fan@example.test");
  await page
    .getByLabel("Password", { exact: true })
    .fill("Only a test password 123");
  expect(checkoutCalls).toBe(0);
  await page
    .getByRole("button", { name: "Create account", exact: true })
    .click();
  await expect(page).toHaveURL(/\/premium$/);
  await page
    .getByRole("button", { name: "Start Premium", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText("payments unavailable");
  expect(checkoutCalls).toBe(1);
  await page.goto("/account");
  await expect(
    page.getByText("fan@example.test", { exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Sign out", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Sign in", exact: true }),
  ).toBeVisible();
  await expect(page.getByText("fan@example.test", { exact: true })).toHaveCount(
    0,
  );
});

test("checkout return is retained through login and verified only after authentication", async ({
  page,
}) => {
  await mockAccount(page, false);
  let verificationCalls = 0;
  await page.route("**/api/v1/billing/verify", (route) => {
    verificationCalls++;
    expect(route.request().postDataJSON()).toEqual({
      sessionId: "cs_test_login_return",
    });
    return route.fulfill({
      json: { active: true, authenticated: true, hasSubscription: true },
    });
  });
  await page.goto("/premium?stripe=success&session_id=cs_test_login_return");
  await page
    .getByRole("link", { name: "Sign in or create an account" })
    .click();
  expect(verificationCalls).toBe(0);
  await page.getByLabel("Email", { exact: true }).fill("fan@example.test");
  await page
    .getByLabel("Password", { exact: true })
    .fill("Only a test password 123");
  await page.getByRole("button", { name: "Sign in", exact: true }).click();
  await expect(
    page.getByRole("heading", { name: "Premium is active on your account" }),
  ).toBeVisible();
  await expect(page).toHaveURL(/\/premium$/);
  expect(verificationCalls).toBe(1);
});

test("inactive subscriptions retain billing management and previous purchases can be restored", async ({
  page,
}) => {
  await mockAccount(page);
  await page.route("**/api/v1/billing/access", (route) =>
    route.fulfill({
      json: {
        active: false,
        authenticated: true,
        hasSubscription: true,
        legacyAvailable: true,
      },
    }),
  );
  await page.route("**/api/v1/billing/restore", (route) =>
    route.fulfill({
      json: {
        active: true,
        authenticated: true,
        hasSubscription: true,
        legacyAvailable: false,
      },
    }),
  );
  await page.route("**/api/v1/billing/portal", (route) =>
    route.fulfill({
      status: 503,
      json: {
        error: {
          code: "STRIPE_NOT_CONFIGURED",
          message: "TEST FIXTURE — portal unavailable.",
        },
      },
    }),
  );
  await page.goto("/premium");
  await expect(
    page.getByRole("button", { name: "Manage billing", exact: true }),
  ).toBeVisible();
  await expect(
    page.getByRole("button", { name: "Start Premium", exact: true }),
  ).toHaveCount(0);
  await page
    .getByRole("button", { name: "Restore previous purchase", exact: true })
    .click();
  await expect(
    page.getByRole("heading", { name: "Premium is active on your account" }),
  ).toBeVisible();
  await page
    .getByRole("button", { name: "Manage billing", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText(
    "Billing management is temporarily unavailable",
  );
});

test("account forms and navigation fit all required viewport widths", async ({
  page,
}, testInfo) => {
  await mockAccount(page, false);
  await page.goto("/account?next=https%3A%2F%2Fattacker.test");
  await expect(
    page.getByRole("button", { name: "Sign in", exact: true }),
  ).toBeVisible();
  const consent = page.getByRole("button", { name: "Reject", exact: true });
  if (await consent.isVisible()) await consent.click();
  for (const width of [320, 360, 390, 430, 768, 1024, 1440]) {
    await page.setViewportSize({ width, height: 900 });
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth - window.innerWidth,
      ),
    ).toBeLessThanOrEqual(1);
    if (width === 320 || width === 1440)
      await page.screenshot({
        path: testInfo.outputPath(`account-${width}.png`),
        fullPage: true,
      });
  }
});
