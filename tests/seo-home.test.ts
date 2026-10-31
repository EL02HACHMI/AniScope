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
const { env } = await import("../server/config.js");
afterAll(async () => {
  await app.close();
});

describe("home SEO and machine-readable files", () => {
  it("serves a long, English title and description with one H1", async () => {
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
    expect(html).toContain("Anime reviews, ratings and recommendations");
    expect((html.match(/<h1\b/g) || []).length).toBe(1);
    expect(html).toContain("aniworth-logo.png");
    expect(html).toMatch(/"@type":\s*"WebSite"/);
    expect(html).toMatch(/"@type":\s*"Organization"/);
    const root = new DOMParser().parseFromString(html, "text/html");
    expect(
      root.querySelector('meta[name="robots"]')?.getAttribute("content"),
    ).toContain("index, follow");
    expect(response.headers["x-robots-tag"]).toContain("index, follow");
    expect(
      root.querySelector('meta[name="keywords"]')?.getAttribute("content"),
    ).toContain("anime reviews");
    expect(
      root.querySelector('meta[name="publisher"]')?.getAttribute("content"),
    ).toBe("AniWorth");
    expect(
      root.querySelector('link[hreflang="x-default"]')?.getAttribute("href"),
    ).toBe(new URL("/", env.PUBLIC_URL).href);
    const crawlableHome = root.querySelector("main.home-server");
    expect(crawlableHome?.querySelectorAll("h1")).toHaveLength(1);
    expect(crawlableHome?.querySelector(".home-seo")).toBeNull();
    expect(
      crawlableHome
        ?.querySelector('form[role="search"]')
        ?.getAttribute("action"),
    ).toBe("/search");
  });

  it("serves a concise robots policy for every crawler", async () => {
    const response = await app.inject("/robots.txt");
    expect(response.statusCode).toBe(200);
    expect(response.headers["content-type"]).toContain("text/plain");
    expect(response.body).toContain("User-agent: *\nAllow: /");
    expect(response.body).toContain("Disallow: /api/");
    expect(response.body).toContain("Disallow: /health");
    expect(response.body).toContain(
      `Sitemap: ${env.PUBLIC_URL.replace(/\/+$/, "")}/sitemap.xml`,
    );
    expect(response.body).not.toContain("Disallow: /cgi-bin/");
  });

  it("adds trustworthy dates and language alternates to the sitemap index", async () => {
    const index = await app.inject("/sitemap.xml");
    expect(index.statusCode).toBe(200);
    expect(index.body).toContain("<sitemapindex");
    expect(index.body).toContain("/sitemap-anime.xml");
    expect(index.body).toContain("/sitemap-compare.xml");
    expect(index.body).toContain("/sitemap-pages.xml");

    const response = await app.inject("/sitemap-pages.xml");
    expect(response.statusCode).toBe(200);
    const root = new DOMParser().parseFromString(response.body, "application/xml");
    expect(root.querySelector("parsererror")).toBeNull();
    const guide = [...root.querySelectorAll("url")].find(
      (url) =>
        url.querySelector("loc")?.textContent ===
        new URL("/guides/anime-like-frieren", env.PUBLIC_URL).href,
    );
    expect(guide?.querySelector("lastmod")?.textContent).toMatch(/^\d{4}-\d{2}-\d{2}$/);
    const alternates = [
      ...(guide?.getElementsByTagNameNS(
        "http://www.w3.org/1999/xhtml",
        "link",
      ) || []),
    ];
    expect(alternates.map((link) => link.getAttribute("hreflang"))).toEqual([
      "en",
      "x-default",
    ]);
  });

  it("serves llms.txt with key links and no private contact details", async () => {
    const response = await app.inject("/llms.txt");
    expect(response.statusCode).toBe(200);
    expect(response.headers["content-type"]).toContain("text/plain");
    expect(response.body).toContain("# AniWorth");
    expect(response.body).toContain("/guides/");
    expect(response.body).toContain("/pulse/");
    expect(response.body).toContain("/contact");
    expect(response.body).toContain("AniWorth is available in English.");
    expect(response.body).not.toContain("contact@aniworth.com");
    expect(response.body).not.toContain("+33 7 66 07 24 76");
    expect(response.body).toContain("/compare");
    expect(response.body).toContain("/methodology");
  });
});

describe("decision-intent surfaces", () => {
  it("serves the public methodology page as an indexable page", async () => {
    const response = await app.inject({
      url: "/methodology",
      headers: { accept: "text/html" },
    });
    expect(response.statusCode).toBe(200);
    expect(response.headers["x-robots-tag"]).toContain("index, follow");
    expect(response.body).toContain('rel="canonical"');
    expect(response.body).toContain("methodology");
  });

  it("serves the comparison hub with a canonical URL and crawlable links", async () => {
    const response = await app.inject({
      url: "/compare",
      headers: { accept: "text/html" },
    });
    expect(response.statusCode).toBe(200);
    expect(response.headers["x-robots-tag"]).toContain("index, follow");
    const root = new DOMParser().parseFromString(response.body, "text/html");
    expect(root.querySelector("h1")?.textContent).toBe("Anime vs anime");
    expect(root.querySelector('link[rel="canonical"]')?.getAttribute("href")).toBe(
      new URL("/compare", env.PUBLIC_URL).href,
    );
  });

  it("rejects a comparison URL that names no contender instead of indexing it", async () => {
    const response = await app.inject({
      url: "/compare/not-a-duel",
      headers: { accept: "text/html" },
    });
    expect(response.statusCode).toBe(404);
    expect(response.headers["x-robots-tag"]).toBe("noindex");
  });
});
