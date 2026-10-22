import { requestLanguage, serverMessage } from "./localization.js";
import { resolve } from "node:path";
import { existsSync, readFileSync } from "node:fs";
import fastifyStatic from "@fastify/static";
import type { RouteHandlerMethod } from "fastify";
import { buildApp } from "./app.js";
import { env } from "./config.js";
import { db } from "./db.js";
import { detail } from "./catalog.js";
import { publicAnimePath } from "../src/shared/slug.js";
import {
  animeSEO,
  escapeHTML,
  languageURL,
  seoEntries,
} from "./seo.js";
import { canonicalPathFor, resolveAnimeKey } from "./anime-url.js";
import { guideIndexSEO, guidePageSEO } from "./guides.js";
import { guides } from "../src/shared/guides.js";
import { aniwaIndexSEO, aniwaPageSEO } from "./aniwa.js";
import { aniwaPosts } from "../src/shared/aniwa.js";
const ANIME_PAGE = /^\/anime\/([^/]+)$/;
const GUIDE_PAGE = /^\/guides\/([^/]+)$/;
const PULSE_PAGE = /^\/pulse\/([^/]+)$/;
const decodeSlug = (slug: string) => {
  try { return decodeURIComponent(slug); } catch { return null; }
};
export const app = await buildApp();
const root = resolve("dist/client");
const xml = (x: string) =>
  x.replace(
    /[<>&"']/g,
    (c) =>
      ({
        "<": "&lt;",
        ">": "&gt;",
        "&": "&amp;",
        '"': "&quot;",
        "'": "&apos;",
      })[c]!,
  );
app.get("/robots.txt", async (_req, reply) =>
  reply
    .type("text/plain")
    .send("User-agent: *\nAllow: /\n\nSitemap: https://aniworth.com/sitemap.xml\n"),
);
app.get("/sitemap.xml", async (_req, reply) => {
  const entries = await seoEntries();
  const urls = [
    "/",
    "/discover",
    "/guides",
    ...guides.map((guide) => `/guides/${guide.slug}`),
    "/pulse",
    ...aniwaPosts.map((post) => `/pulse/${post.slug}`),
    "/about",
    "/sources",
    "/contact",
    "/affiliate-disclosure",
  ].flatMap(
    (path) =>
      (["en", "fr", "ar"] as const).map((language) =>
        languageURL(env.PUBLIC_URL, path, language),
      ),
  );
  urls.push(
    ...entries.flatMap((entry) =>
      entry.languages.map((language) =>
        languageURL(
          env.PUBLIC_URL,
          publicAnimePath(entry),
          language,
        ),
      ),
    ),
  );
  return reply
    .type("application/xml")
    .send(
      `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${[...new Set(urls)].map((url) => `<url><loc>${xml(url)}</loc></url>`).join("")}</urlset>`,
    );
});
if (existsSync(root)) {
  await app.register(fastifyStatic, {
    root, wildcard: false, index: false,
    setHeaders(reply, filePath) {
      const fingerprinted = /-[A-Za-z0-9_-]{12}\.(?:css|webp|woff2)$/.test(filePath) ||
        /-[A-Za-z0-9_-]{8}\.js$/.test(filePath);
      reply.header("Cache-Control", fingerprinted
        ? "public, max-age=31536000, immutable"
        : filePath.endsWith(".html") ? "no-cache" : "public, max-age=3600");
    },
  });
  const renderPage: RouteHandlerMethod = async (req, reply) => {
    if (req.url.startsWith("/api/"))
      return reply
        .code(404)
        .send({ error: { code: "NOT_FOUND", message: "Route introuvable." } });
    const requestPath = req.url.split("?")[0];
    const pulsePage = requestPath === "/pulse" || requestPath.startsWith("/pulse/");
    const publicPage =
      pulsePage ||
      requestPath === "/" ||
      [
        "/discover",
        "/guides",
        "/pulse",
        "/about",
        "/sources",
        "/privacy",
        "/terms",
        "/support",
        "/premium",
        "/privacy",
        "/legal",
        "/terms",
        "/contact",
        "/affiliate-disclosure",
      ].includes(requestPath) ||
      ANIME_PAGE.test(requestPath) ||
      GUIDE_PAGE.test(requestPath) ||
      PULSE_PAGE.test(requestPath);
    if (
      (requestPath.includes(".") && !pulsePage) ||
      (!req.headers.accept?.includes("text/html") && !publicPage)
    )
      return reply.code(404).send("Not found");
    let html = readFileSync(resolve(root, "index.html"), "utf8");
    const path = requestPath;
    reply.header("Cache-Control", "no-cache");
    const language = requestLanguage(req.url);
    const local = (message: string) => serverMessage(message, language);
    const pageUrl = languageURL(env.PUBLIC_URL, path, language);
    reply.header("Content-Language", language);
    const animeMatch = ANIME_PAGE.exec(path);
    const isAniwa = pulsePage;
    if (isAniwa || path === "/guides" || GUIDE_PAGE.test(path)) {
      const base = isAniwa ? "/pulse" : "/guides";
      const rawSlug = (isAniwa ? PULSE_PAGE : GUIDE_PAGE).exec(path)?.[1];
      const slug = rawSlug ? decodeSlug(rawSlug) : null;
      const guide = path === base
        ? (isAniwa ? aniwaIndexSEO : guideIndexSEO)(env.PUBLIC_URL, language)
        : slug
          ? isAniwa
            ? aniwaPageSEO(slug, env.PUBLIC_URL, language)
            : guidePageSEO(slug, env.PUBLIC_URL, undefined, language)
          : null;
      if (!guide)
        return reply
          .code(404)
          .header("X-Robots-Tag", "noindex")
          .type("text/html")
          .send(
            html.replace("</head>", '<meta name="robots" content="noindex,follow"/></head>').replace(
              '<div id="root"></div>',
              `<div id="root"><main class="${isAniwa ? "aniwa-page" : "container page"}"><h1>${isAniwa ? "Article" : "Guide"} not found</h1><p><a href="${base}">Browse all ${isAniwa ? "Anime Pulse articles" : "guides"}</a></p></main></div>`,
            ),
          );
      const ogType = path === base ? "website" : "article";
      const guideImage =
        "image" in guide && typeof guide.image === "string"
          ? guide.image
          : undefined;
      const affiliateBootstrap =
        "affiliate" in guide
          ? `<script type="application/json" id="aniworth-affiliate">${JSON.stringify(guide.affiliate).replace(/</g, "\\u003c")}</script>`
          : "";
      html = html
        .replace(
          '<html lang="fr">',
          `<html lang="${language}" dir="${language === "ar" ? "rtl" : "ltr"}">`,
        )
        .replace(
          /<title>.*?<\/title>/,
          `<title>${escapeHTML(guide.title)}</title>`,
        )
        .replace(
          /<meta\s+name="description"\s+content="[^"]*"\s*\/?\s*>/,
          `<meta name="description" content="${escapeHTML(guide.description)}"/>`,
        )
        .replace(
          '<div id="root"></div>',
          `<div id="root">${guide.html}</div>${affiliateBootstrap}`,
        )
        .replace(
          "</head>",
          `${guide.head}${(["en", "fr", "ar"] as const).map((code) => `<link rel="alternate" hreflang="${code}" href="${xml(languageURL(env.PUBLIC_URL, path, code))}"/>`).join("")}<link rel="canonical" href="${xml(guide.canonical)}"/><meta property="og:type" content="${ogType}"/><meta property="og:title" content="${escapeHTML(guide.title)}"/><meta property="og:description" content="${escapeHTML(guide.description)}"/><meta property="og:url" content="${xml(guide.canonical)}"/>${guideImage ? `<meta property="og:image" content="${xml(guideImage)}"/>` : ""}<meta name="twitter:card" content="summary_large_image"/><meta name="twitter:title" content="${escapeHTML(guide.title)}"/><meta name="twitter:description" content="${escapeHTML(guide.description)}"/>${guideImage ? `<meta name="twitter:image" content="${xml(guideImage)}"/>` : ""}</head>`,
        );
      return reply
        .header("Cache-Control", "public, max-age=60, s-maxage=300")
        .type("text/html")
        .send(html);
    }
    if (animeMatch) {
      try {
        const key = await resolveAnimeKey(decodeURIComponent(animeMatch[1]!));
        // Resolve the title before redirecting. Reviews and recommendations are
        // needed only for the destination, never for the redirect response.
        const anime = await detail(key);
        const canonicalPath = await canonicalPathFor(anime);
        if (canonicalPath !== path) {
          const target = new URL(canonicalPath, env.PUBLIC_URL);
          const currentQuery = req.url.split("?")[1];
          if (currentQuery) target.search = currentQuery;
          return reply
            .code(301)
            .header("Location", target.pathname + target.search)
            .header("Cache-Control", "public, max-age=3600")
            .send();
        }
        const page = await animeSEO(key, language, env.PUBLIC_URL);
        const entry = (await seoEntries()).find(
          (entry) =>
            "/anime/" + (entry.slug || entry.id) === path || entry.id === key,
        );
        const languages = entry?.languages || [];
        const alternates = languages
          .map(
            (code) =>
              `<link rel="alternate" hreflang="${code}" href="${xml(languageURL(env.PUBLIC_URL, path, code))}"/>`,
          )
          .join("");
        html = html
          .replace(
            '<html lang="fr">',
            `<html lang="${language}" dir="${language === "ar" ? "rtl" : "ltr"}">`,
          )
          .replace(
            /<title>.*?<\/title>/,
            `<title>${escapeHTML(page.title)}</title>`,
          )
          .replace(
            /<meta\s+name="description"\s+content="[^"]*"\s*\/?\s*>/,
            `<meta name="description" content="${escapeHTML(page.description)}"/>`,
          )
          .replace(
            '<div id="root"></div>',
            `<div id="root">${page.html}</div>${page.bootstrap}`,
          )
          .replace(
            "</head>",
            `${page.head}${alternates}<link rel="canonical" href="${xml(page.canonical)}"/><meta property="og:type" content="article"/><meta property="og:title" content="${escapeHTML(page.title)}"/><meta property="og:description" content="${escapeHTML(page.description)}"/><meta property="og:url" content="${xml(page.canonical)}"/>${page.image ? `<meta property="og:image" content="${xml(page.image)}"/>` : ""}<meta name="twitter:card" content="summary_large_image"/><meta name="twitter:title" content="${escapeHTML(page.title)}"/><meta name="twitter:description" content="${escapeHTML(page.description)}"/>${page.image ? `<meta name="twitter:image" content="${xml(page.image)}"/>` : ""}${!page.indexable ? '<meta name="robots" content="noindex,follow"/>' : ""}</head>`,
          );
        return reply
          .header("Cache-Control", "public, max-age=60, s-maxage=300")
          .type("text/html")
          .send(html);
      } catch (error) {
        const code =
          error &&
          typeof error === "object" &&
          "statusCode" in error &&
          typeof error.statusCode === "number"
            ? error.statusCode
            : 503;
        const status = code === 404 || code === 400 ? 404 : 503;
        const message =
          status === 404
            ? local("Cette page n’existe pas")
            : local(
                "Données temporairement indisponibles. Réessayez dans un instant.",
              );
        const response = reply
          .code(status)
          .header("X-Robots-Tag", "noindex")
          .type("text/html");
        if (status === 503) response.header("Retry-After", "60");
        return response.send(
          html.replace(
            '<div id="root"></div>',
            `<div id="root"><main><h1>AniWorth</h1><p>${message}</p></main></div>`,
          ),
        );
      }
    }
    const titles: Record<string, string> = {
      "/": "Anime recommendations and honest reviews — AniWorth",
      "/discover": "Discover anime by genre, story and rating — AniWorth",
      "/guides": "Anime guides — AniWorth",
      "/about": "About AniWorth — Anime recommendations with context",
      "/sources": "Anime data sources and service status — AniWorth",
      "/privacy": "Privacy policy — AniWorth",
      "/legal": "Legal notices — AniWorth",
      "/contact": "Contact AniWorth",
      "/affiliate-disclosure": "Affiliate disclosure — AniWorth",
      "/terms": "Terms of use — AniWorth",
    };
    const title = titles[path] || "AniWorth";
    const indexable = [
      "/",
      "/discover",
      "/guides",
      "/about",
      "/sources",
      "/contact",
      "/affiliate-disclosure",
    ].includes(path);
    const descriptions: Record<string, string> = {
      "/":
        "Find your next anime with sourced ratings, real audience reviews and clear context before you decide what to watch.",
      "/discover":
        "Search anime by title, genre, story and rating, then compare sourced audience perspectives on AniWorth.",
      "/guides":
        "Practical anime guides: find shows like the ones you loved, compare tones and decide what to watch next.",
      "/about":
        "AniWorth helps you decide whether an anime is worth your time using transparent sources and audience context.",
      "/sources":
        "See where AniWorth anime ratings, reviews and catalogue information come from, including current data limits.",
      "/privacy": "Read the AniWorth privacy policy.",
      "/legal": "Read the AniWorth legal notices.",
      "/contact": "Contact AniWorth with a question, suggestion or issue.",
      "/affiliate-disclosure":
        "How AniWorth uses affiliate links, including Amazon Associates, and what that means for you.",
      "/terms": "Read the AniWorth terms of use.",
    };
    const description =
      descriptions[path] ||
      "Explore anime recommendations, sourced ratings and audience reviews on AniWorth.";
    const noScript = local(
      "AniWorth présente des notes identifiées par source, des avis accessibles et des analyses limitées à leur échantillon. Aucun avis ni score n’est inventé. Activez JavaScript pour rechercher et explorer les anime.",
    );
    const alternates = (["en", "fr", "ar"] as const)
      .map(
        (code) =>
          `<link rel="alternate" hreflang="${code}" href="${xml(languageURL(env.PUBLIC_URL, path, code))}"/>`,
      )
      .join("");
    const known =
      path in titles ||
      ["/search", "/account", "/privacy", "/legal", "/terms", "/contact", "/affiliate-disclosure", "/support", "/premium", "/guides"].includes(path) ||
      ANIME_PAGE.test(path) ||
      GUIDE_PAGE.test(path);
    if (!known) reply.code(404);
    const structuredData =
      path === "/"
        ? `<script type="application/ld+json">${JSON.stringify({ "@context": "https://schema.org", "@type": "WebSite", name: "AniWorth", url: pageUrl, inLanguage: language, potentialAction: { "@type": "SearchAction", target: `${env.PUBLIC_URL}/discover?q={search_term_string}`, "query-input": "required name=search_term_string" } }).replace(/</g, "\\u003c")}</script>`
        : "";
    html = html
      .replace(
        '<html lang="fr">',
        `<html lang="${language}" dir="${language === "ar" ? "rtl" : "ltr"}">`,
      )
      .replace(
        /<meta\s+name="description"\s+content="[^"]*"\s*\/?\s*>/,
        `<meta name="description" content="${xml(description)}"/>`,
      )
      .replace(
        '<div id="root"></div>',
        `<div id="root"></div><noscript><main><h1>${xml(title)}</h1><p>${xml(noScript)}</p><a href="/sources">${local("Sources")}</a> · <a href="/about">${local("À propos")}</a></main></noscript>`,
      )
      .replace(/<title>.*?<\/title>/, `<title>${xml(title)}</title>`)
      .replace(
        "</head>",
        `${structuredData}${alternates}<link rel="canonical" href="${xml(pageUrl)}"/><meta property="og:title" content="${xml(title)}"/><meta property="og:type" content="website"/><meta property="og:description" content="${xml(description)}"/>${!indexable ? '<meta name="robots" content="noindex,follow"/>' : ""}</head>`,
      );
    return reply.type("text/html").send(html);
  };
  // Bad percent escapes bypass Fastify's hooks and error handler. Normalize
  // only malformed Pulse requests before routing so they receive our HTML 404.
  app.server.prependListener("request", (req) => {
    const path = req.url?.split("?")[0];
    if (path?.startsWith("/pulse/") && decodeSlug(path) === null)
      req.url = "/pulse/__invalid-uri__";
  });
  // Explicit page routes receive the same compression hooks as APIs/assets.
  // A Fastify not-found handler alone does not receive onRoute compression.
  for (const path of ["/", "/search", "/discover", "/guides", "/guides/:slug", "/pulse", "/pulse/:slug", "/anime/:id", "/about", "/sources", "/privacy", "/legal", "/terms", "/contact", "/affiliate-disclosure", "/support", "/premium", "/account"])
    app.get(path, renderPage);
  app.setNotFoundHandler(renderPage);
}
if (env.NODE_ENV !== "test")
  await app.listen({ port: env.PORT, host: env.HOST });
for (const signal of env.NODE_ENV === "test" ? [] : ["SIGINT", "SIGTERM"])
  process.on(signal, async () => {
    await app.close();
    await db.$disconnect();
    process.exit(0);
  });
