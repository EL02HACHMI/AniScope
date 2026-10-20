import { test as base, expect } from "@playwright/test";
import { readFile } from "node:fs/promises";
import { resolve, extname, sep } from "node:path";

// Offline QA only: Chromium receives local build files and explicit fixtures.
// Every network request is fulfilled here or by a test's higher-priority page route.
export const test = base.extend({
  context: async ({ context }, use) => {
    if (process.env.OFFLINE_E2E === "true") {
      const root = resolve("dist/client");
      await context.route("**/*", async (route) => {
        const url = new URL(route.request().url());
        if (url.origin !== "https://aniworth.test")
          return route.fulfill({
            contentType: "text/html",
            body: "<p>TEST FIXTURE — external source navigation, no network</p>",
          });
        if (url.pathname === "/api/v1/billing/access")
          return route.fulfill({ json: { active: false } });
        if (url.pathname === "/api/v1/config")
          return route.fulfill({
            json: {
              authEnabled: false,
              aiEnabled: false,
              translationEnabled: false,
              contactEmail: "",
              genres: [
                "Action",
                "Adventure",
                "Comedy",
                "Drama",
                "Fantasy",
                "Horror",
                "Mystery",
                "Romance",
                "Sci-Fi",
                "Slice of Life",
                "Sports",
                "Supernatural",
                "Thriller",
              ],
            },
          });
        if (url.pathname === "/api/v1/search")
          return route.fulfill({
            json: {
              items: [],
              page: 1,
              hasNextPage: false,
              availability: "not_configured",
              warnings: ["TEST FIXTURE — offline catalogue"],
            },
          });
        if (url.pathname === "/api/v1/providers/status")
          return route.fulfill({
            json: {
              providers: [],
              community: {
                enabled: false,
                reason: "Accounts and favorites are disabled in this version.",
              },
              ai: { enabled: false },
            },
          });
        if (url.pathname.startsWith("/api/"))
          return route.fulfill({
            status: 404,
            json: {
              error: {
                code: "TEST_FIXTURE_NOT_DEFINED",
                message: "TEST FIXTURE — endpoint not defined",
              },
            },
          });
        const asset = /\.[a-z0-9]+$/i.test(url.pathname);
        const path = asset
          ? resolve(root, "." + decodeURIComponent(url.pathname))
          : resolve(root, "index.html");
        if (!path.startsWith(root + sep)) return route.abort();
        try {
          const body = await readFile(path);
          const type =
            (
              {
                ".js": "application/javascript",
                ".css": "text/css",
                ".html": "text/html",
                ".svg": "image/svg+xml",
                ".png": "image/png",
                ".jpg": "image/jpeg",
                ".webp": "image/webp",
                ".ttf": "font/ttf",
                ".woff2": "font/woff2",
              } as Record<string, string>
            )[extname(path)] || "application/octet-stream";
          return route.fulfill({ body, contentType: type });
        } catch {
          return route.fulfill({
            status: 404,
            body: "Missing offline build asset",
          });
        }
      });
    }
    await use(context);
  },
});
export { expect };
