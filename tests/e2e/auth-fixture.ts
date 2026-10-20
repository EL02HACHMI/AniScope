import type { Page } from "@playwright/test";

export const accountFixture = {
  id: "account_test_fixture",
  name: "Anime Fan",
  email: "fan@example.test",
};

/** Explicit browser fixtures only; this helper performs no real authentication. */
export async function mockAccount(page: Page, signedIn = true) {
  let user: typeof accountFixture | null = signedIn ? accountFixture : null;
  await page.route("**/api/v1/config", (route) =>
    route.fulfill({
      json: {
        authEnabled: true,
        aiEnabled: false,
        translationEnabled: false,
        contactEmail: "support@example.test",
        genres: [],
        billing: { subscriptionEnabled: true },
      },
    }),
  );
  await page.route("**/api/v1/auth/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/me"))
      return route.fulfill(
        user
          ? { json: user }
          : {
              status: 401,
              json: {
                error: {
                  code: "UNAUTHENTICATED",
                  message: "Sign in required.",
                },
              },
            },
      );
    if (path.endsWith("/logout")) {
      user = null;
      return route.fulfill({ json: { ok: true } });
    }
    if (path.endsWith("/register") || path.endsWith("/login")) {
      const body = route.request().postDataJSON() as {
        name?: string;
        email: string;
        password: string;
      };
      user = {
        ...accountFixture,
        name: body.name || accountFixture.name,
        email: body.email,
      };
      return route.fulfill({
        status: path.endsWith("/register") ? 201 : 200,
        json: user,
      });
    }
    return route.fulfill({
      status: 404,
      json: { error: { code: "FIXTURE_NOT_DEFINED" } },
    });
  });
  await page.route("**/api/v1/billing/access", (route) =>
    route.fulfill({
      json: { active: false, authenticated: !!user, hasSubscription: false },
    }),
  );
}
