// @vitest-environment jsdom
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { afterAll, describe, expect, it, vi } from "vitest";
import { aniwaIndexSEO, aniwaPageSEO } from "../server/aniwa.js";
import {
  aniwaDescription,
  aniwaPostBySlug,
  aniwaPosts,
  aniwaReadingMinutes,
  aniwaShareImage,
} from "../src/shared/aniwa.js";
import { env } from "../server/config.js";
import { crunchyrollSearchUrl } from "../src/shared/affiliate.js";
import { guideCardMeta, guides } from "../src/shared/guides.js";

// Exercise production page routing without a Vite build or serving assets.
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

const origin = "https://aniworth.example";
const dom = (html: string) => {
  const root = document.createElement("div");
  root.innerHTML = html;
  return root;
};
const schema = (head: string) => {
  const schemas = [...dom(head).querySelectorAll('script[type="application/ld+json"]')]
    .map((script) => JSON.parse(script.textContent!));
  return schemas.find((value) => value["@type"] !== "Organization") ?? schemas[0];
};
const { app } = await import("../server/index.js");
const address = await app.listen({ port: 0, host: "127.0.0.1" });
afterAll(async () => {
  await app.close();
});

describe("Anime Pulse editorial catalogue", () => {
  it("contains 29 unique, substantial articles with metadata, artwork and HTTPS sources", () => {
    expect(aniwaPosts).toHaveLength(29);
    expect(new Set(aniwaPosts.map((post) => post.slug)).size).toBe(29);
    expect(new Set(aniwaPosts.map((post) => post.title)).size).toBe(29);

    for (const post of aniwaPosts) {
      expect(aniwaPostBySlug(post.slug)).toBe(post);
      expect(post.slug).toMatch(/^[a-z0-9]+(?:-[a-z0-9]+)*$/);
      for (const field of [
        post.title,
        post.question,
        post.excerpt,
        post.imageAlt,
        post.takeaway,
        post.discussion,
        post.anime,
      ]) {
        expect(field.trim().length).toBeGreaterThan(5);
      }
      expect(post.published).toMatch(/^\d{4}-\d{2}-\d{2}$/);
      expect(Number.isNaN(Date.parse(post.published))).toBe(false);
      expect(post.tags.length).toBeGreaterThan(0);
      expect(post.sections.length).toBeGreaterThanOrEqual(3);
      expect(
        post.sections
          .flatMap((section) => section.paragraphs)
          .join(" ")
          .split(/\s+/).length,
      ).toBeGreaterThan(400);
      expect(post.sources.length).toBeGreaterThan(0);
      for (const source of post.sources) {
        expect(["http:", "https:"]).toContain(new URL(source.url).protocol);
        expect(source.label.trim()).not.toBe("");
      }
      expect(post.image).toMatch(
        /^\/(?:guides\/backgrounds|aniwa)\/[a-z0-9-]+\.svg$/,
      );
      expect(existsSync(resolve(`public${post.image}`)), post.image).toBe(true);
      expect(
        existsSync(resolve(`public${aniwaShareImage(post)}`)),
        aniwaShareImage(post),
      ).toBe(true);
    }
  });
});

describe("Anime Pulse server-rendered SEO", () => {
  it("makes all 29 articles discoverable in HTML and CollectionPage data", () => {
    const page = aniwaIndexSEO(`${origin}/`);
    const root = dom(page.html);
    expect(page.canonical).toBe(`${origin}/pulse`);
    expect(page.description).toBe(aniwaDescription);
    expect(page.indexable).toBe(true);
    expect(root.querySelector("h1")?.textContent).toBe("Anime Pulse");
    expect(root.querySelectorAll(".aniwa-card")).toHaveLength(29);
    aniwaPosts.forEach((post) => {
      const link = root.querySelector(`a[href="/pulse/${post.slug}"]`)!;
      expect(link.textContent).toContain(post.title);
      expect(link.textContent).toContain(post.excerpt);
      expect(link.querySelector("img")?.getAttribute("src")).toBe(post.image);
    });
    const data = schema(page.head);
    expect(data["@type"]).toBe("CollectionPage");
    expect(data.url).toBe(page.canonical);
    expect(data.description).toBe(aniwaDescription);
    expect(data.image).toBe(page.image);
    expect(data.mainEntity.numberOfItems).toBe(29);
    expect(
      data.mainEntity.itemListElement.map((item: { url: string }) => item.url),
    ).toEqual(aniwaPosts.map((post) => `${origin}/pulse/${post.slug}`));
  });

  it.each(aniwaPosts)(
    "renders all original content, dated context, citations and metadata for $slug",
    (post) => {
      const page = aniwaPageSEO(post.slug, `${origin}/`)!;
      const root = dom(page.html);
      expect(page.title).toContain(`${post.title} | Anime Pulse`);
      expect(page.description).toBe(post.excerpt);
      expect(page.canonical).toBe(`${origin}/pulse/${post.slug}`);
      expect(page.image).toBe(origin + aniwaShareImage(post));
      expect(root.querySelector("h1")?.textContent).toBe(post.title);
      expect(
        root.querySelector(".aniwa-article-header")?.textContent,
      ).toContain(post.question);
      expect(root.querySelector(".aniwa-meta")?.textContent).toContain(
        `${aniwaReadingMinutes(post)} min read`,
      );
      expect(root.querySelector("time")?.getAttribute("datetime")).toBe(
        post.published,
      );
      expect(
        root.querySelector(".aniwa-article-hero")?.getAttribute("alt"),
      ).toBe(post.imageAlt);
      const context = root.querySelector(".aniwa-context")!;
      expect(context.querySelector("h2")?.textContent).toBe("Why this topic");
      expect(context.querySelector("time")?.getAttribute("datetime")).toBe(
        post.published,
      );
      expect(context.textContent).toContain(
        `The source check · Sources checked ${post.published}`,
      );
      expect(context.textContent).toContain(
        "An editorial selection, not a measured trending rank.",
      );
      post.sections[0].paragraphs.forEach((paragraph) =>
        expect(context.textContent).toContain(paragraph),
      );
      expect(context.querySelectorAll("a")).toHaveLength(post.sources.length);
      const sections = [...root.querySelectorAll(".aniwa-section")];
      expect(sections).toHaveLength(post.sections.length);
      post.sections.forEach((section, index) => {
        expect(sections[index].querySelector("h2")?.textContent).toBe(
          section.heading,
        );
        expect(
          [...sections[index].querySelectorAll("p")].map((p) => p.textContent),
        ).toEqual(section.paragraphs);
        expect(
          [...sections[index].querySelectorAll("li")].map(
            (li) => li.textContent,
          ),
        ).toEqual(section.bullets ?? []);
      });
      expect(root.querySelectorAll(".aniwa-infographic")).toHaveLength(
        post.infographic ? 1 : 0,
      );
      if (post.infographic)
        expect(root.querySelector(".aniwa-infographic")?.textContent).toContain(
          post.infographic.title,
        );
      expect(root.querySelector(".aniwa-answer p")?.textContent).toBe(
        post.takeaway,
      );
      expect(root.querySelector(".aniwa-discussion p")?.textContent).toBe(
        post.discussion,
      );
      const sourceSection = root.querySelector(".aniwa-sources")!;
      expect(sourceSection.textContent).toContain(
        `Sources checked ${post.published}`,
      );
      expect(
        sourceSection.querySelector("time")?.getAttribute("datetime"),
      ).toBe(post.published);
      expect(
        sourceSection.querySelector('a[href="/contact"]')?.textContent,
      ).toBe("Send an editorial correction.");
      const sources = [...sourceSection.querySelectorAll("li a")];
      expect(sources).toHaveLength(post.sources.length);
      post.sources.forEach((source, index) => {
        expect(sources[index].getAttribute("href")).toBe(
          new URL(source.url.replace(/^http:/, "https:")).href,
        );
        expect(sources[index].textContent).toBe(source.label);
        expect(sources[index].getAttribute("rel")).toBe("noopener noreferrer");
        expect(sources[index].getAttribute("target")).toBe("_blank");
      });
      const related = [...root.querySelectorAll(".aniwa-related li a")];
      expect(related).toHaveLength(3);
      for (const link of related) {
        const slug = link.getAttribute("href")!.slice("/pulse/".length);
        expect(slug).not.toBe(post.slug);
        expect(aniwaPostBySlug(slug)?.title).toBe(link.textContent);
      }
      expect(
        root.querySelector('.aniwa-related a[href="/pulse"]'),
      ).not.toBeNull();
      expect(schema(page.head)).toMatchObject({
        "@type": "BlogPosting",
        headline: post.title,
        description: post.excerpt,
        image: origin + aniwaShareImage(post),
        datePublished: post.published,
        dateModified: post.published,
        author: { "@type": "Organization", name: "AniWorth editorial" },
        mainEntityOfPage: page.canonical,
        citation: post.sources.map(
          (source) => new URL(source.url.replace(/^http:/, "https:")).href,
        ),
      });
      expect(page.head).not.toMatch(/interactionStatistic|aggregateRating/);
    },
  );

  it.each(aniwaPosts)(
    "includes crawlable catalogue, exact guide and qualified streaming links for $slug",
    (post) => {
      const follow = dom(aniwaPageSEO(post.slug, origin)!.html).querySelector(
        ".aniwa-follow",
      )!;
      expect(follow.querySelector("h2")?.id).toBe(
        follow.getAttribute("aria-labelledby"),
      );
      const links = [...follow.querySelectorAll("a")];
      const matching = guides.filter(
        (guide) =>
          guideCardMeta(guide).name.toLowerCase() === post.anime.toLowerCase(),
      );
      expect(links.map((link) => link.getAttribute("href"))).toEqual([
        `/search?q=${encodeURIComponent(post.anime)}`,
        ...(matching.length
          ? matching.map((guide) => `/guides/${encodeURIComponent(guide.slug)}`)
          : ["/guides"]),
        crunchyrollSearchUrl(post.anime),
      ]);
      expect(links[0].textContent).toBe(`Find ${post.anime} in the catalogue`);
      expect(links.slice(1, -1).map((link) => link.textContent)).toEqual(
        matching.length
          ? matching.map(() => `More anime like ${post.anime}`)
          : ["Find your next watch in our guides"],
      );
      const streaming = links.at(-1)!;
      const url = new URL(streaming.getAttribute("href")!);
      expect(url.origin + url.pathname).toBe(
        "https://www.crunchyroll.com/search",
      );
      expect(url.searchParams.get("q")).toBe(post.anime);
      expect(streaming.getAttribute("target")).toBe("_blank");
      expect(streaming.getAttribute("rel")).toBe("noopener noreferrer");
      expect(follow.textContent).toContain(
        "Streaming availability varies by country and can change.",
      );
      expect(follow.textContent).toContain(
        "A search link is not a promise that a title is licensed in your region",
      );
    },
  );

  it("matches guide names case-insensitively but never by substring", () => {
    const post = aniwaPosts[0];
    const original = post.anime;
    try {
      post.anime = "FRIEREN";
      const exact = dom(aniwaPageSEO(post.slug, origin)!.html);
      expect(
        exact.querySelector(
          '.aniwa-follow a[href="/guides/anime-like-frieren"]',
        ),
      ).not.toBeNull();
      expect(exact.querySelector('.aniwa-follow a[href="/guides"]')).toBeNull();
      post.anime = "Frieren extra";
      const partial = dom(aniwaPageSEO(post.slug, origin)!.html);
      expect(
        partial.querySelector('.aniwa-follow a[href="/guides"]'),
      ).not.toBeNull();
      expect(
        partial.querySelector(
          '.aniwa-follow a[href="/guides/anime-like-frieren"]',
        ),
      ).toBeNull();
    } finally {
      post.anime = original;
    }
  });

  it("escapes editorial text and attributes, protects JSON-LD, and rejects unsafe source URLs", () => {
    const post = aniwaPosts[0];
    const original = { ...post };
    const guide = guides[0];
    const originalGuide = { ...guide };
    const payload = '<script>alert("x")</script> & original';
    try {
      Object.assign(guide, {
        title: `Anime like ${payload}: More to watch`,
        slug: payload,
      });
      Object.assign(post, {
        anime: payload,
        published: payload,
        title: payload,
        question: payload,
        excerpt: payload,
        imageAlt: payload,
        sections: [
          { heading: payload, paragraphs: [payload], bullets: [payload] },
        ],
        takeaway: payload,
        discussion: payload,
        sources: [
          { label: payload, url: 'https://example.org/?q="&x=1' },
          { label: "Unsafe", url: "javascript:alert(1)" },
        ],
      });
      for (const page of [
        aniwaIndexSEO(origin),
        aniwaPageSEO(post.slug, origin)!,
      ]) {
        expect(page.html).not.toContain("<script>");
        expect(page.html).toContain("&lt;script&gt;");
        expect(page.head).not.toContain(payload);
      }
      const page = aniwaPageSEO(post.slug, origin)!;
      expect(schema(page.head).headline).toBe(payload);
      const root = dom(page.html);
      expect(root.querySelector(".aniwa-section p")?.textContent).toBe(payload);
      expect(root.querySelector(".aniwa-section li")?.textContent).toBe(
        payload,
      );
      expect(
        root.querySelector(".aniwa-article-hero")?.getAttribute("alt"),
      ).toBe(payload);
      expect(root.querySelectorAll(".aniwa-sources li a")).toHaveLength(1);
      expect(root.querySelector(".aniwa-sources li a")?.textContent).toBe(
        payload,
      );
      const followLinks = [...root.querySelectorAll(".aniwa-follow a")];
      expect(followLinks.map((link) => link.getAttribute("href"))).toEqual([
        `/search?q=${encodeURIComponent(payload)}`,
        `/guides/${encodeURIComponent(payload)}`,
        crunchyrollSearchUrl(payload),
      ]);
      expect(followLinks[0].textContent).toBe(
        `Find ${payload} in the catalogue`,
      );
      expect(followLinks[1].textContent).toBe(`More anime like ${payload}`);
      for (const time of root.querySelectorAll("time")) {
        expect(time.getAttribute("datetime")).toBe(payload);
        expect(time.textContent).toBe(payload);
      }
      expect(root.querySelectorAll("script")).toHaveLength(0);
      expect(
        root.querySelector(".aniwa-context p:not([class])")?.textContent,
      ).toBe(payload);
    } finally {
      Object.assign(post, original);
      Object.assign(guide, originalGuide);
    }
  });

  it("returns null for unknown slugs", () => {
    expect(aniwaPageSEO("not-an-article", origin)).toBeNull();
    expect(aniwaPageSEO("%E0%A4%A", origin)).toBeNull();
  });
});

describe("Anime Pulse production routes", () => {
  it("serves index and every article as public HTML with canonical and social metadata", async () => {
    for (const path of [
      "/pulse",
      ...aniwaPosts.map((post) => `/pulse/${post.slug}`),
    ]) {
      const response = await app.inject(path);
      expect(response.statusCode, path).toBe(200);
      expect(response.headers["content-type"]).toContain("text/html");
      expect(response.headers["cache-control"]).toContain("s-maxage=300");
      expect(response.headers["content-language"]).toBe("en");
      const root = dom(response.body);
      const expected = new URL(path, env.PUBLIC_URL).href;
      expect(
        root.querySelector('link[rel="canonical"]')?.getAttribute("href"),
      ).toBe(expected);
      expect(
        root.querySelector('meta[property="og:url"]')?.getAttribute("content"),
      ).toBe(expected);
      const alternates = [...root.querySelectorAll('link[rel="alternate"]')];
      expect(
        alternates.map((link) => [
          link.getAttribute("hreflang"),
          link.getAttribute("href"),
        ]),
      ).toEqual([
        ["en", expected],
        ["x-default", expected],
      ]);
      expect(
        root.querySelector('meta[property="og:site_name"]')?.getAttribute("content"),
      ).toBe("AniWorth");
      expect(
        root.querySelector('meta[property="og:image:width"]')?.getAttribute("content"),
      ).toBe("1200");
      expect(
        root.querySelector('meta[property="og:image:height"]')?.getAttribute("content"),
      ).toBe("630");
      expect(
        root.querySelector('meta[property="og:image:alt"]')?.getAttribute("content"),
      ).toMatch(/\S/);
      expect(
        root.querySelector('meta[name="twitter:image:alt"]')?.getAttribute("content"),
      ).toMatch(/\S/);
      expect(
        root.querySelector('meta[property="og:type"]')?.getAttribute("content"),
      ).toBe(path === "/pulse" ? "website" : "article");
      expect(
        root
          .querySelector('meta[property="og:image"]')
          ?.getAttribute("content"),
      ).toMatch(/^https?:\/\//);
      expect(
        root
          .querySelector('meta[name="twitter:image"]')
          ?.getAttribute("content"),
      ).toBe(
        root
          .querySelector('meta[property="og:image"]')
          ?.getAttribute("content"),
      );
      expect(
        root
          .querySelector('meta[name="robots"]')
          ?.getAttribute("content"),
      ).toContain("index, follow");
      expect(response.headers["x-robots-tag"]).toContain("index, follow");
      expect(
        root
          .querySelector('meta[name="keywords"]')
          ?.getAttribute("content"),
      ).toMatch(/anime/i);
      expect(
        root
          .querySelector('meta[name="publisher"]')
          ?.getAttribute("content"),
      ).toBe("AniWorth");
      expect(root.querySelector(".aniwa-page")).not.toBeNull();
    }
  });

  it.each([
    "/pulse/not-an-article",
    "/pulse/%E0%A4%A",
    "/pulse/%",
    "/pulse/%FF",
    "/pulse/unknown%2Fslug",
    "/pulse/not-an-article.html",
    "/pulse/unknown/extra",
  ])("returns a noindex 404 without crashing for %s", async (path) => {
    // Real HTTP also exercises the pre-router malformed-URI normalization.
    const response = await fetch(address + path, {
      headers: { accept: "text/html" },
    });
    expect(response.status).toBe(404);
    expect(response.headers.get("x-robots-tag")).toBe("noindex");
    const body = await response.text();
    expect(body).not.toContain("URIError");
    expect(
      dom(body).querySelector('meta[name="robots"]')?.getAttribute("content"),
    ).toContain("noindex");
  });

  it("decodes valid slugs safely and strips non-language query strings from canonical URLs", async () => {
    const post = aniwaPosts[0];
    const encoded = `%${post.slug.charCodeAt(0).toString(16)}${post.slug.slice(1)}`;
    const response = await app.inject(
      `/pulse/${encoded}?lang=en&utm_source=test`,
    );
    expect(response.statusCode).toBe(200);
    expect(
      dom(response.body)
        .querySelector('link[rel="canonical"]')
        ?.getAttribute("href"),
    ).toBe(new URL(`/pulse/${post.slug}`, env.PUBLIC_URL).href);
  });

  it("keeps editorial canonicals query-free when a language query is present", async () => {
    for (const path of [
      "/guides/100-best-anime-of-all-time",
      "/pulse/naruto-x-ninku-crossover-explained",
    ]) {
      const response = await app.inject(`${path}?lang=fr&utm_source=test`);
      expect(response.statusCode, path).toBe(200);
      expect(response.headers["content-language"]).toBe("en");
      expect(response.body).toContain('<html lang="en" dir="ltr">');
      const root = dom(response.body);
      expect(
        root.querySelector('link[rel="canonical"]')?.getAttribute("href"),
      ).toBe(new URL(path, env.PUBLIC_URL).href);
      expect(
        root.querySelector('meta[property="og:url"]')?.getAttribute("content"),
      ).toBe(new URL(path, env.PUBLIC_URL).href);
      expect(
        [...root.querySelectorAll('link[rel="alternate"]')].map((link) =>
          link.getAttribute("hreflang"),
        ),
      ).toEqual(["en", "x-default"]);
    }
  });

  it("lists the hub and all articles once in the sitemap while preserving guides", async () => {
    const index = await app.inject("/sitemap.xml");
    expect(index.statusCode).toBe(200);
    expect(index.body).toContain("<sitemapindex");
    const response = await app.inject("/sitemap-pages.xml");
    expect(response.statusCode).toBe(200);
    const locations = [
      ...new DOMParser()
        .parseFromString(response.body, "application/xml")
        .querySelectorAll("loc"),
    ].map((loc) => loc.textContent);
    for (const path of [
      "/pulse",
      ...aniwaPosts.map((post) => `/pulse/${post.slug}`),
      "/guides",
      ...guides.map((guide) => `/guides/${guide.slug}`),
    ]) {
      const expected = new URL(path, env.PUBLIC_URL).href;
      expect(locations.filter((url) => url === expected)).toHaveLength(1);
      expect(
        locations.some((url) => url?.startsWith(`${expected}?`)),
      ).toBe(false);
    }
    expect(locations.some((url) => url?.includes("/aniwa"))).toBe(false);
  });

  it("preserves guide HTML and schema without purchase links", async () => {
    for (const path of ["/guides", "/guides/anime-like-frieren"]) {
      const response = await app.inject(path);
      expect(response.statusCode).toBe(200);
      expect(
        dom(response.body)
          .querySelector('link[rel="canonical"]')
          ?.getAttribute("href"),
      ).toBe(new URL(path, env.PUBLIC_URL).href);
      if (path !== "/guides") {
        expect(
          dom(response.body).querySelector(".guide-article"),
        ).not.toBeNull();
        expect(
          dom(response.body).querySelector("#aniworth-affiliate"),
        ).toBeNull();
        expect(response.body).not.toContain("amazon.");
        expect(schema(response.body)["@type"]).toBe("Article");
      }
    }
    const missing = await app.inject("/guides/not-a-guide");
    expect(missing.statusCode).toBe(404);
  });
});
