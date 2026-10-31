import {
  requestLanguage,
  serverMessage,
  type Language,
} from "./localization.js";
import { resolve } from "node:path";
import { existsSync, readFileSync } from "node:fs";
import fastifyStatic from "@fastify/static";
import type { RouteHandlerMethod } from "fastify";
import { buildApp } from "./app.js";
import { env } from "./config.js";
import { db } from "./db.js";
import { detail } from "./catalog.js";
import { animeSEO, escapeHTML, languageURL } from "./seo.js";
import {
  sitemapAnimeXml,
  sitemapCompareXml,
  sitemapIndexXml,
  sitemapPagesXml,
} from "./sitemap.js";
import { compareSEO } from "./compare-seo.js";
import {
  comparePath,
  rivalPairs,
  universeEntries,
  warmUniverse,
} from "./anime-universe.js";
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
const publicBase = env.PUBLIC_URL.replace(/\/+$/, "");
const INDEX_ROBOTS =
  "index, follow, max-image-preview:large, max-snippet:-1, max-video-preview:-1";
const NOINDEX_ROBOTS = "noindex, follow";
const SEO_KEYWORDS: Record<Language, string> = {
  fr: "avis anime, notes anime, recommandations anime, anime similaires, guides anime",
  en: "anime reviews, anime ratings, anime recommendations, similar anime, anime guides",
  ar: "مراجعات أنمي, تقييمات الأنمي, توصيات أنمي, أنمي مشابه, أدلة الأنمي",
};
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
const replaceNamedMeta = (html: string, name: string, content: string) => {
  const pattern = new RegExp(
    `<meta\\s+name="${name}"\\s+content="[^"]*"\\s*\\/?>`,
    "i",
  );
  const tag = `<meta name="${name}" content="${xml(content)}"/>`;
  return pattern.test(html)
    ? html.replace(pattern, tag)
    : html.replace("</head>", `${tag}</head>`);
};
const withCrawlMetadata = (
  html: string,
  indexable: boolean,
  keywords: string,
) =>
  replaceNamedMeta(
    replaceNamedMeta(html, "robots", indexable ? INDEX_ROBOTS : NOINDEX_ROBOTS),
    "keywords",
    keywords,
  );
type SeoDocument = {
  title: string;
  description: string;
  canonical: string;
  html: string;
  head: string;
  bootstrap?: string;
  image?: string;
  imageAlt?: string;
  keywords: string;
  indexable: boolean;
};
/** Applies a server-rendered page to the SPA shell with complete social metadata. */
const renderSEODocument = (
  shell: string,
  page: SeoDocument,
  language: Language,
  ogType = "article",
) => {
  const alternates = page.indexable
    ? `<link rel="alternate" hreflang="en" href="${xml(page.canonical)}"/><link rel="alternate" hreflang="x-default" href="${xml(page.canonical)}"/>`
    : "";
  return shell
    .replace(
      '<html lang="en">',
      `<html lang="${language}" dir="${language === "ar" ? "rtl" : "ltr"}">`,
    )
    .replace(/<title>.*?<\/title>/, `<title>${escapeHTML(page.title)}</title>`)
    .replace(
      /<meta\s+name="description"\s+content="[^"]*"\s*\/?\s*>/,
      `<meta name="description" content="${escapeHTML(page.description)}"/>`,
    )
    .replace(
      '<div id="root"></div>',
      `<div id="root">${page.html}</div>${page.bootstrap || ""}`,
    )
    .replace(
      "</head>",
      `${page.head}${alternates}<link rel="canonical" href="${xml(
        page.canonical,
      )}"/><meta property="og:type" content="${ogType}"/><meta property="og:site_name" content="AniWorth"/><meta property="og:locale" content="${
        language === "fr" ? "fr_FR" : language === "ar" ? "ar_AR" : "en_US"
      }"/><meta property="og:title" content="${escapeHTML(
        page.title,
      )}"/><meta property="og:description" content="${escapeHTML(
        page.description,
      )}"/><meta property="og:url" content="${xml(
        page.canonical,
      )}"/>${
        page.image
          ? `<meta property="og:image" content="${xml(
              page.image,
            )}"/><meta property="og:image:alt" content="${escapeHTML(
              page.imageAlt || page.title,
            )}"/>`
          : ""
      }<meta name="twitter:card" content="summary_large_image"/><meta name="twitter:title" content="${escapeHTML(
        page.title,
      )}"/><meta name="twitter:description" content="${escapeHTML(
        page.description,
      )}"/>${
        page.image
          ? `<meta name="twitter:image" content="${xml(
              page.image,
            )}"/><meta name="twitter:image:alt" content="${escapeHTML(
              page.imageAlt || page.title,
            )}"/>`
          : ""
      }</head>`,
    );
};
app.get("/robots.txt", async (_req, reply) =>
  reply
    .type("text/plain; charset=utf-8")
    .header("Cache-Control", "public, max-age=86400")
    .send(
      [
        "# AniWorth public crawling policy",
        "User-agent: *",
        "Allow: /",
        "Disallow: /api/",
        "Disallow: /health",
        "",
        `Sitemap: ${publicBase}/sitemap.xml`,
        "",
      ].join("\n"),
    ),
);
app.get("/sitemap.xml", async (_req, reply) =>
  reply
    .type("application/xml; charset=utf-8")
    .header("Cache-Control", "public, max-age=3600")
    .send(await sitemapIndexXml()),
);
app.get("/sitemap-pages.xml", async (_req, reply) =>
  reply
    .type("application/xml; charset=utf-8")
    .header("Cache-Control", "public, max-age=3600")
    .send(await sitemapPagesXml()),
);
app.get("/sitemap-anime.xml", async (_req, reply) =>
  reply
    .type("application/xml; charset=utf-8")
    .header("Cache-Control", "public, max-age=3600")
    .send(await sitemapAnimeXml()),
);
app.get("/sitemap-compare.xml", async (_req, reply) =>
  reply
    .type("application/xml; charset=utf-8")
    .header("Cache-Control", "public, max-age=3600")
    .send(await sitemapCompareXml()),
);
app.get("/llms.txt", async (_req, reply) => {
  const base = publicBase;
  const markdownText = (value: string) =>
    value
      .replace(/\[/g, "\\[")
      .replace(/]/g, "\\]")
      .replace(/\s+/g, " ")
      .trim();
  const guideLinks = guides
    .slice(0, 12)
    .map(
      (guide) =>
        `- [${markdownText(guide.title)}](${base}/guides/${guide.slug})`,
    )
    .join("\n");
  const pulseLinks = aniwaPosts
    .slice(0, 12)
    .map(
      (post) => `- [${markdownText(post.title)}](${base}/pulse/${post.slug})`,
    )
    .join("\n");
  const body = `# AniWorth

> AniWorth is an independent anime review and recommendation site. It brings together sourced audience ratings, real reviews and similar-anime suggestions so people can decide whether an anime is worth their time. AniWorth does not sell products and does not operate a physical store.

## Main pages
- [Home](${base}/): anime search, sourced ratings and recommendations
- [Discover](${base}/discover): browse anime by genre, story, year and rating
- [Anime vs Anime](${base}/compare): side-by-side anime duels on the same evidence
- [Methodology](${base}/methodology): how the Worth It score is calculated
- [Guides](${base}/guides): practical anime recommendations and comparisons
- [Anime Pulse](${base}/pulse): spoiler-aware anime essays and discussions
- [About](${base}/about): editorial approach and limitations
- [Sources](${base}/sources): data providers and service status
- [Contact](${base}/contact): contact AniWorth

## Languages
AniWorth is available in English.

## Data and editorial policy
- Ratings and reviews are attributed to their original sources. AniWorth does not invent reviews or scores.
- Data providers include MyAnimeList via Tenrai, AniList, Kitsu and Jikan when available.
- AI-generated analysis is labelled and should be checked against the original sources.
- AniWorth is an online-only editorial service. No products are sold and no local business or physical store is associated with the site.

## Recent guides
${guideLinks}

## Latest Anime Pulse
${pulseLinks}

## Contact
- Contact page: ${base}/contact

## Sitemap
${base}/sitemap.xml
`;
  return reply
    .type("text/plain; charset=utf-8")
    .header("Cache-Control", "public, max-age=3600")
    .send(body);
});
if (existsSync(root)) {
  await app.register(fastifyStatic, {
    root, wildcard: false, index: false,
    setHeaders(reply, filePath) {
      const fingerprinted = /-[A-Za-z0-9_-]{12}\.(?:css|webp|woff2)$/.test(filePath) ||
        /-[A-Za-z0-9_-]{8}\.js$/.test(filePath);
      reply.header("Cache-Control", fingerprinted
        ? "public, max-age=31536000, immutable"
        : filePath.endsWith(".html") ? "no-cache" : "public, max-age=86400");
    },
  });
  const renderPage: RouteHandlerMethod = async (req, reply) => {
    if (req.url.startsWith("/api/"))
      return reply
        .code(404)
        .send({ error: { code: "NOT_FOUND", message: "Route introuvable." } });
    const requestPath = req.url.split("?")[0];
    if (requestPath === "/anime")
      return reply
        .code(301)
        .header("Location", "/discover")
        .header("Cache-Control", "public, max-age=3600")
        .send();
    if (
      ["/support", "/premium", "/account", "/affiliate-disclosure"].includes(
        requestPath,
      )
    )
      return reply
        .code(301)
        .header("Location", "/")
        .header("Cache-Control", "public, max-age=3600")
        .send();
    const pulsePage = requestPath === "/pulse" || requestPath.startsWith("/pulse/");
    const COMPARE_PAGE = /^\/compare(?:\/([^/]+))?$/;
    const compareMatch = COMPARE_PAGE.exec(requestPath);
    const publicPage =
      pulsePage ||
      requestPath === "/" ||
      [
        "/discover",
        "/guides",
        "/passport",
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
        "/methodology",
      ].includes(requestPath) ||
      ANIME_PAGE.test(requestPath) ||
      GUIDE_PAGE.test(requestPath) ||
      PULSE_PAGE.test(requestPath) ||
      !!compareMatch;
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
    const socialImage = new URL(
      "/social/aniworth-default.jpg",
      env.PUBLIC_URL,
    ).href;
    const socialImageAlt =
      "AniWorth wordmark on a dark editorial background";
    const editorialPage =
      path === "/guides" || GUIDE_PAGE.test(path) || pulsePage;
    reply.header("Content-Language", editorialPage ? "en" : language);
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
            : guidePageSEO(slug, env.PUBLIC_URL, language)
          : null;
      if (!guide) {
        const notFoundHTML = withCrawlMetadata(
          html.replace(
            '<div id="root"></div>',
            `<div id="root"><main class="${isAniwa ? "aniwa-page" : "container page"}"><h1>${isAniwa ? "Article" : "Guide"} not found</h1><p><a href="${base}">Browse all ${isAniwa ? "Anime Pulse articles" : "guides"}</a></p></main></div>`,
          ),
          false,
          SEO_KEYWORDS.en,
        );
        return reply
          .code(404)
          .header("X-Robots-Tag", "noindex")
          .type("text/html")
          .send(notFoundHTML);
      }
      const ogType = path === base ? "website" : "article";
      const guideImage =
        "image" in guide && typeof guide.image === "string"
          ? guide.image
          : undefined;
      const guideImageAlt =
        "imageAlt" in guide && typeof guide.imageAlt === "string"
          ? guide.imageAlt
          : "AniWorth editorial illustration";
      const editorialAlternates = `<link rel="alternate" hreflang="en" href="${xml(guide.canonical)}"/><link rel="alternate" hreflang="x-default" href="${xml(guide.canonical)}"/>`;
      html = html
        .replace(
          '<html lang="en">',
          '<html lang="en" dir="ltr">',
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
          `<div id="root">${guide.html}</div>`,
        )
        .replace(
          "</head>",
          `${guide.head}${editorialAlternates}<link rel="canonical" href="${xml(guide.canonical)}"/><meta property="og:type" content="${ogType}"/><meta property="og:site_name" content="AniWorth"/><meta property="og:locale" content="en_US"/><meta property="og:title" content="${escapeHTML(guide.title)}"/><meta property="og:description" content="${escapeHTML(guide.description)}"/><meta property="og:url" content="${xml(guide.canonical)}"/>${guideImage ? `<meta property="og:image" content="${xml(guideImage)}"/><meta property="og:image:width" content="1200"/><meta property="og:image:height" content="630"/><meta property="og:image:alt" content="${escapeHTML(guideImageAlt)}"/>` : ""}<meta name="twitter:card" content="summary_large_image"/><meta name="twitter:title" content="${escapeHTML(guide.title)}"/><meta name="twitter:description" content="${escapeHTML(guide.description)}"/>${guideImage ? `<meta name="twitter:image" content="${xml(guideImage)}"/><meta name="twitter:image:alt" content="${escapeHTML(guideImageAlt)}"/>` : ""}</head>`,
        );
      html = withCrawlMetadata(
        html,
        true,
        "keywords" in guide && typeof guide.keywords === "string"
          ? guide.keywords
          : SEO_KEYWORDS.en,
      );
      return reply
        .header("Cache-Control", "public, max-age=60, s-maxage=300")
        .header("X-Robots-Tag", INDEX_ROBOTS)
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
        const page = await animeSEO(key, "en", env.PUBLIC_URL);
        const alternates = page.indexable
          ? `<link rel="alternate" hreflang="en" href="${xml(languageURL(env.PUBLIC_URL, path, "en"))}"/><link rel="alternate" hreflang="x-default" href="${xml(languageURL(env.PUBLIC_URL, path, "en"))}"/>`
          : "";
        html = html
          .replace(
            '<html lang="en">',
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
            `${page.head}${alternates}<link rel="canonical" href="${xml(page.canonical)}"/><meta property="og:type" content="article"/><meta property="og:site_name" content="AniWorth"/><meta property="og:locale" content="${language === "fr" ? "fr_FR" : language === "ar" ? "ar_AR" : "en_US"}"/><meta property="og:title" content="${escapeHTML(page.title)}"/><meta property="og:description" content="${escapeHTML(page.description)}"/><meta property="og:url" content="${xml(page.canonical)}"/>${page.image ? `<meta property="og:image" content="${xml(page.image)}"/><meta property="og:image:alt" content="${escapeHTML(page.imageAlt)}"/>` : ""}<meta name="twitter:card" content="summary_large_image"/><meta name="twitter:title" content="${escapeHTML(page.title)}"/><meta name="twitter:description" content="${escapeHTML(page.description)}"/>${page.image ? `<meta name="twitter:image" content="${xml(page.image)}"/><meta name="twitter:image:alt" content="${escapeHTML(page.imageAlt)}"/>` : ""}</head>`,
          );
        html = withCrawlMetadata(html, page.indexable, page.keywords);
        return reply
          .header("Cache-Control", "public, max-age=60, s-maxage=300")
          .header(
            "X-Robots-Tag",
            page.indexable ? INDEX_ROBOTS : NOINDEX_ROBOTS,
          )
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
          withCrawlMetadata(html.replace(
            '<div id="root"></div>',
            `<div id="root"><main><h1>AniWorth</h1><p>${message}</p></main></div>`,
          ), false, SEO_KEYWORDS[language]),
        );
      }
    }
    if (compareMatch) {
      const matchup = compareMatch[1] ? decodeSlug(compareMatch[1]) : null;
      const fail = (status: number, message: string) => {
        const response = reply
          .code(status)
          .header("X-Robots-Tag", "noindex")
          .type("text/html");
        if (status === 503) response.header("Retry-After", "60");
        return response.send(
          withCrawlMetadata(
            html.replace(
              '<div id="root"></div>',
              `<div id="root"><main><h1>AniWorth</h1><p>${message}</p></main></div>`,
            ),
            false,
            SEO_KEYWORDS[language],
          ),
        );
      };
      if (compareMatch[1] && matchup === null)
        return fail(404, local("Cette page n’existe pas"));
      if (!matchup) {
        const universe = await universeEntries();
        const pairs = rivalPairs(universe, { titles: 40, rivalsPerTitle: 2 });
        const links = pairs
          .map(
            (pair) =>
              `<li><a href="${xml(
                comparePath(pair.a, pair.b),
              )}">${escapeHTML(pair.a.title)} vs ${escapeHTML(
                pair.b.title,
              )}</a></li>`,
          )
          .join("");
        const title = "Anime vs Anime: compare two titles honestly | AniWorth";
        const description =
          "Pick two anime and compare their sourced score, review criteria, pacing and time commitment. Every round is decided by real evidence, not by marketing.";
        const page: SeoDocument = {
          title,
          description,
          canonical: new URL("/compare", env.PUBLIC_URL).href,
          html: `<main class="container page seo-compare-index"><h1>Anime vs Anime</h1><p>Two titles enter. Every criterion and signal becomes a spell, and the better sourced value wins the round.</p>${
            links
              ? `<section><h2>Popular comparisons</h2><ul>${links}</ul></section>`
              : `<p>Search for two anime to start the comparison. The catalogue index is being prepared from the live providers.</p>`
          }<p><a href="${xml(
            new URL("/methodology", env.PUBLIC_URL).href,
          )}">How AniWorth decides</a></p></main>`,
          head: `<script type="application/ld+json">${JSON.stringify({
            "@context": "https://schema.org",
            "@type": "CollectionPage",
            name: title,
            description,
            url: new URL("/compare", env.PUBLIC_URL).href,
            isPartOf: {
              "@id": new URL("/#website", env.PUBLIC_URL).href,
            },
          }).replace(/</g, "\\u003c")}</script>`,
          keywords:
            "anime vs anime, anime comparison, which anime is better, anime battle",
          indexable: true,
        };
        const document = renderSEODocument(
          html,
          page,
          language,
          "website",
        );
        return reply
          .header("Cache-Control", "public, max-age=60, s-maxage=300")
          .header("X-Robots-Tag", INDEX_ROBOTS)
          .type("text/html")
          .send(withCrawlMetadata(document, true, page.keywords));
      }
      const separator = matchup.indexOf("-vs-");
      if (separator <= 0 || separator + 4 >= matchup.length)
        return fail(404, local("Cette page n’existe pas"));
      try {
        const page = await compareSEO(
          matchup.slice(0, separator),
          matchup.slice(separator + 4),
          env.PUBLIC_URL,
        );
        if (page.redirect)
          return reply
            .code(301)
            .header("Location", page.redirect)
            .header("Cache-Control", "public, max-age=3600")
            .send();
        const document = renderSEODocument(html, page, language);
        return reply
          .header("Cache-Control", "public, max-age=60, s-maxage=300")
          .header(
            "X-Robots-Tag",
            page.indexable ? INDEX_ROBOTS : NOINDEX_ROBOTS,
          )
          .type("text/html")
          .send(withCrawlMetadata(document, page.indexable, page.keywords));
      } catch (error) {
        const code =
          error &&
          typeof error === "object" &&
          "statusCode" in error &&
          typeof error.statusCode === "number"
            ? error.statusCode
            : 503;
        return code === 404 || code === 400
          ? fail(404, local("Cette page n’existe pas"))
          : fail(
              503,
              local(
                "Données temporairement indisponibles. Réessayez dans un instant.",
              ),
            );
      }
    }
    const titles: Record<string, string> = {
      "/": "Anime recommendations and honest reviews | AniWorth",
      "/discover": "Discover anime by genre, story and rating | AniWorth",
      "/guides": "Anime guides | AniWorth",
      "/passport": "Your anime passport | AniWorth",
      "/methodology": "How AniWorth scores anime: methodology and limits",
      "/about": "About AniWorth: Anime recommendations with context",
      "/sources": "Anime data sources and service status | AniWorth",
      "/privacy": "Privacy policy | AniWorth",
      "/legal": "Legal notices | AniWorth",
      "/contact": "Contact AniWorth",
      "/affiliate-disclosure": "Affiliate disclosure | AniWorth",
      "/terms": "Terms of use | AniWorth",
    };
    const homeTitle = local(
      "AniWorth | Avis, notes et recommandations d'anime sourcées",
    );
    const homeDescription = local(
      "AniWorth compare les notes du public, les avis sourcés et les anime similaires pour vous aider à choisir votre prochain anime en toute confiance.",
    );
    const title = path === "/" ? homeTitle : titles[path] || "AniWorth";
    const indexable = [
      "/",
      "/discover",
      "/guides",
      "/methodology",
      "/about",
      "/sources",
      "/contact",
      "/affiliate-disclosure",
    ].includes(path);
    const descriptions: Record<string, string> = {
      "/discover":
        "Search anime by title, genre, story and rating, then compare sourced audience perspectives on AniWorth.",
      "/guides":
        "Practical anime guides: find shows like the ones you loved, compare tones and decide what to watch next.",
      "/methodology":
        "The exact AniWorth scoring method: weights, thresholds, evidence minimums, Bayesian smoothing and every known limitation, published for audit.",
      "/passport":
        "A private journal of the anime you view, save and rate on AniWorth, stored only in your browser.",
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
      path === "/"
        ? homeDescription
        : descriptions[path] ||
          "Explore anime recommendations, sourced ratings and audience reviews on AniWorth.";
    const noScript = local(
      "AniWorth présente des notes identifiées par source, des avis accessibles et des analyses limitées à leur échantillon. Aucun avis ni score n’est inventé. Activez JavaScript pour rechercher et explorer les anime.",
    );
    const homeContent =
      path === "/"
        ? `<main class="home-server"><section class="search-screen" aria-label="${xml(local("Rechercher un anime"))}"><img class="search-backdrop" src="/assets/anime-search-bg.jpg" alt="" width="1672" height="941" fetchpriority="high" decoding="async"/><div class="search-shade" aria-hidden="true"></div><div class="search-stage"><h1 class="sr-only">${escapeHTML(local("Avis, notes et recommandations d'anime"))}</h1><div class="searchbox searchbox-large"><form role="search" action="/search" method="get"><label class="sr-only" for="home-fallback-search">${escapeHTML(local("Rechercher un anime"))}</label><input id="home-fallback-search" name="q" type="search" placeholder="${xml(local("Écrivez le nom d’un anime…"))}" autocomplete="off"/><button type="submit" aria-label="${xml(local("Rechercher"))}"><svg viewBox="0 0 24 24" width="18" height="18" aria-hidden="true" fill="none" stroke="currentColor" stroke-width="2"><circle cx="11" cy="11" r="7"/><path d="m20 20-3.5-3.5"/></svg></button></form></div></div></section></main>`
        : "";
    const noScriptTitle = homeContent
      ? `<p><strong>${escapeHTML(title)}</strong></p>`
      : `<h1>${escapeHTML(title)}</h1>`;
    const alternates =
      `<link rel="alternate" hreflang="en" href="${xml(languageURL(env.PUBLIC_URL, path, "en"))}"/>` +
      `<link rel="alternate" hreflang="x-default" href="${xml(languageURL(env.PUBLIC_URL, path, "en"))}"/>`;
    const known =
      path in titles ||
      ["/search", "/passport", "/account", "/privacy", "/legal", "/terms", "/contact", "/affiliate-disclosure", "/support", "/premium", "/guides"].includes(path) ||
      ANIME_PAGE.test(path) ||
      GUIDE_PAGE.test(path);
    if (!known) reply.code(404);
    const structuredData =
      path === "/"
        ? `<script type="application/ld+json">${JSON.stringify({
            "@context": "https://schema.org",
            "@type": "WebSite",
            "@id": `${publicBase}/#website`,
            name: "AniWorth",
            url: pageUrl,
            description: homeDescription,
            inLanguage: language,
            publisher: { "@id": `${publicBase}/#organization` },
            potentialAction: {
              "@type": "SearchAction",
              target: `${publicBase}/discover?q={search_term_string}`,
              "query-input": "required name=search_term_string",
            },
          }).replace(/</g, "\\u003c")}</script>`
        : "";
    html = html
      .replace(
        '<html lang="en">',
        `<html lang="${language}" dir="${language === "ar" ? "rtl" : "ltr"}">`,
      )
      .replace(
        /<meta\s+name="description"\s+content="[^"]*"\s*\/?\s*>/,
        `<meta name="description" content="${xml(description)}"/>`,
      )
      .replace(
        '<div id="root"></div>',
        `<div id="root">${homeContent}</div><noscript><main>${noScriptTitle}<p>${xml(noScript)}</p><a href="/sources">${local("Sources")}</a> · <a href="/about">${local("À propos")}</a></main></noscript>`,
      )
      .replace(/<title>.*?<\/title>/, `<title>${xml(title)}</title>`)
      .replace(
        "</head>",
        `${structuredData}${alternates}<link rel="canonical" href="${xml(pageUrl)}"/><meta property="og:site_name" content="AniWorth"/><meta property="og:locale" content="${language === "fr" ? "fr_FR" : language === "ar" ? "ar_AR" : "en_US"}"/><meta property="og:title" content="${xml(title)}"/><meta property="og:type" content="website"/><meta property="og:description" content="${xml(description)}"/><meta property="og:url" content="${xml(pageUrl)}"/><meta property="og:image" content="${xml(socialImage)}"/><meta property="og:image:width" content="1200"/><meta property="og:image:height" content="630"/><meta property="og:image:alt" content="${xml(socialImageAlt)}"/><meta name="twitter:card" content="summary_large_image"/><meta name="twitter:title" content="${xml(title)}"/><meta name="twitter:description" content="${xml(description)}"/><meta name="twitter:image" content="${xml(socialImage)}"/><meta name="twitter:image:alt" content="${xml(socialImageAlt)}"/></head>`,
      );
    html = withCrawlMetadata(html, indexable, SEO_KEYWORDS[language]);
    return reply
      .header("X-Robots-Tag", indexable ? INDEX_ROBOTS : NOINDEX_ROBOTS)
      .type("text/html")
      .send(html);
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
  for (const path of ["/", "/search", "/discover", "/guides", "/guides/:slug", "/pulse", "/pulse/:slug", "/anime/:id", "/methodology", "/compare", "/compare/:matchup", "/passport", "/about", "/sources", "/privacy", "/legal", "/terms", "/contact", "/affiliate-disclosure", "/support", "/premium", "/account"])
    app.get(path, renderPage);
  app.setNotFoundHandler(renderPage);
}
if (env.NODE_ENV !== "test")
  await app.listen({ port: env.PORT, host: env.HOST });
// Warm the crawl index in the background: the sitemap never waits on provider
// latency, and the first crawler already receives the full catalogue.
if (env.NODE_ENV !== "test") void warmUniverse();
for (const signal of env.NODE_ENV === "test" ? [] : ["SIGINT", "SIGTERM"])
  process.on(signal, async () => {
    await app.close();
    await db.$disconnect();
    process.exit(0);
  });
