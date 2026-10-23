// @vitest-environment jsdom
import { resolve } from "node:path";
import { afterAll, describe, expect, it, vi } from "vitest";

vi.mock("@fastify/static", () => ({ default: async () => {} }));
vi.mock("node:fs", async (importOriginal) => {
  const fs = await importOriginal<typeof import("node:fs")>();
  return {
    ...fs,
    existsSync: (path: Parameters<typeof fs.existsSync>[0]) =>
      path === resolve("dist/client") || fs.existsSync(path),
    readFileSync: (...args: Parameters<typeof fs.readFileSync>) =>
      fs.readFileSync(
        args[0] === resolve("dist/client/index.html")
          ? resolve("index.html")
          : args[0],
        args[1],
      ),
  };
});

const { app } = await import("../server/index.js");
afterAll(async () => {
  await app.close();
});

describe("home SEO and machine-readable files", () => {
  it("serves a long, localized title and description with one H1", async () => {
    const response = await app.inject({
      url: "/",
      headers: { accept: "text/html" },
    });
    expect(response.statusCode).toBe(200);
    const html = response.body;
    const title = /<title>(.*?)<\/title>/.exec(html)?.[1] || "";
    const description =
      /<meta name="description" content="([^"]*)"/.exec(html)?.[1] || "";
    expect(title.length).toBeGreaterThanOrEqual(50);
    expect(title.length).toBeLessThanOrEqual(70);
    expect(description.length).toBeGreaterThanOrEqual(120);
    expect(description.length).toBeLessThanOrEqual(160);
    expect(html).toContain("Avis, notes et recommandations d&#39;anime");
    expect((html.match(/<h1\b/g) || []).length).toBe(1);
    expect(html).toContain("aniworth-logo.png");
    expect(html).toMatch(/"@type":\s*"WebSite"/);
    expect(html).toMatch(/"@type":\s*"Organization"/);
  });

  it("serves llms.txt with key links and contact details", async () => {
    const response = await app.inject("/llms.txt");
    expect(response.statusCode).toBe(200);
    expect(response.headers["content-type"]).toContain("text/plain");
    expect(response.body).toContain("# AniWorth");
    expect(response.body).toContain("/guides/");
    expect(response.body).toContain("/pulse/");
    expect(response.body).toContain("contact@aniworth.com");
    expect(response.body).toContain("+33 7 66 07 24 76");
  });
});
