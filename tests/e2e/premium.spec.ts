import { expect, test } from "@playwright/test";
import { baseUrl } from "./harness";

test("premium page lists the offer and routes billing through Stripe", async ({
  page,
}) => {
  await page.goto(`${baseUrl()}/premium`);
  await expect(page.getByRole("heading", { name: /Premium/i })).toBeVisible();
  await expect(page.getByText(/4\.99/)).toBeVisible();
  // Without Stripe keys configured in the test environment the app must
  // fail honestly instead of pretending checkout is available.
  const start = page.getByRole("button", { name: /Start Premium/i });
  if (await start.isEnabled().catch(() => false)) {
    const response = page.waitForResponse((r) =>
      r.url().includes("/billing/subscription-session"),
    );
    await start.click();
    const body = await (await response).json();
    expect(body.error?.code ?? "OK").toMatch(/STRIPE_NOT_CONFIGURED|OK/);
  } else {
    await expect(
      page.getByText(/payments are temporarily unavailable|configure stripe/i),
    ).toBeVisible();
  }
});

test("premium gate links visitors to the subscription page", async ({ page }) => {
  await page.goto(`${baseUrl()}/anime/anilist:1`);
  const gate = page.locator(".premium-gate-toggle");
  if (await gate.count()) {
    await gate.first().click();
    await expect(page.locator(".premium-gate-note a[href='/premium']")).toBeVisible();
  }
});
