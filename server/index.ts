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
  CONTACT_EMAIL,
  CONTACT_PHONE_DISPLAY,
} from "../src/shared/contact.js";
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
const publicBase = env.PUBLIC_URL.replace(/\/+$/, "");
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
    .header("Cache-Control", "public, max-age=86400")
    .send("User-agent: *\nAllow: /\n\nSitemap: https://aniworth.com/sitemap.xml\n"),
);
app.get("/sitemap.xml", async (_req, reply) => {
  const entries = await seoEntries();
  const editorialPaths = [
    "/guides",
    ...guides.map((guide) => `/guides/${guide.slug}`),
    "/pulse",
    ...aniwaPosts.map((post) => `/pulse/${post.slug}`),
  ];
  const urls = [
    "/",
    "/discover",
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
    ...editorialPaths.map((path) => new URL(path, env.PUBLIC_URL).href),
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
    .header("Cache-Control", "public, max-age=3600")
    .send(
      `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${[...new Set(urls)].map((url) => `<url><loc>${xml(url)}</loc></url>`).join("")}</urlset>`,
    );
});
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
- [Guides](${base}/guides): practical anime recommendations and comparisons
- [Anime Pulse](${base}/pulse): spoiler-aware anime essays and discussions
- [About](${base}/about): editorial approach and limitations
- [Sources](${base}/sources): data providers and service status
- [Contact](${base}/contact): contact AniWorth

## Languages
AniWorth is available in French (default, no language query), English (\`?lang=en\`) and Arabic (\`?lang=ar\`). The explicit \`?lang=fr\` form also resolves to French.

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
- Email: ${CONTACT_EMAIL}
- Phone: ${CONTACT_PHONE_DISPLAY}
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
      const guideImageAlt =
        "imageAlt" in guide && typeof guide.imageAlt === "string"
          ? guide.imageAlt
          : "AniWorth editorial illustration";
      const editorialAlternates = `<link rel="alternate" hreflang="en" href="${xml(guide.canonical)}"/><link rel="alternate" hreflang="x-default" href="${xml(guide.canonical)}"/>`;
      const affiliateBootstrap =
        "affiliate" in guide
          ? `<script type="application/json" id="aniworth-affiliate">${JSON.stringify(guide.affiliate).replace(/</g, "\\u003c")}</script>`
          : "";
      html = html
        .replace(
          '<html lang="fr">',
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
          `<div id="root">${guide.html}</div>${affiliateBootstrap}`,
        )
        .replace(
          "</head>",
          `${guide.head}${editorialAlternates}<link rel="canonical" href="${xml(guide.canonical)}"/><meta property="og:type" content="${ogType}"/><meta property="og:site_name" content="AniWorth"/><meta property="og:locale" content="en_US"/><meta property="og:title" content="${escapeHTML(guide.title)}"/><meta property="og:description" content="${escapeHTML(guide.description)}"/><meta property="og:url" content="${xml(guide.canonical)}"/>${guideImage ? `<meta property="og:image" content="${xml(guideImage)}"/><meta property="og:image:width" content="1200"/><meta property="og:image:height" content="630"/><meta property="og:image:alt" content="${escapeHTML(guideImageAlt)}"/>` : ""}<meta name="twitter:card" content="summary_large_image"/><meta name="twitter:title" content="${escapeHTML(guide.title)}"/><meta name="twitter:description" content="${escapeHTML(guide.description)}"/>${guideImage ? `<meta name="twitter:image" content="${xml(guideImage)}"/><meta name="twitter:image:alt" content="${escapeHTML(guideImageAlt)}"/>` : ""}</head>`,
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
    const homeTitle = local(
      "AniWorth — Avis, notes et recommandations d'anime sourcées",
    );
    const homeDescription = local(
      "AniWorth compare les notes du public, les avis sourcés et les anime similaires pour vous aider à choisir votre prochain anime en toute confiance.",
    );
    const title = path === "/" ? homeTitle : titles[path] || "AniWorth";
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
      path === "/"
        ? homeDescription
        : descriptions[path] ||
          "Explore anime recommendations, sourced ratings and audience reviews on AniWorth.";
    const noScript = local(
      "AniWorth présente des notes identifiées par source, des avis accessibles et des analyses limitées à leur échantillon. Aucun avis ni score n’est inventé. Activez JavaScript pour rechercher et explorer les anime.",
    );
    const recentGuides = [...guides]
      .sort((a, b) => b.updated.localeCompare(a.updated))
      .slice(0, 8);
    const recentPulse = aniwaPosts.slice(0, 8);
    const editorialHref = (path: string) =>
      xml(new URL(path, env.PUBLIC_URL).href);
    const homeContent =
      path === "/"
        ? `<main class="container page seo-home"><header><p class="eyebrow">ANIWORTH / EDITORIAL</p><h1>${escapeHTML(local("Avis, notes et recommandations d'anime"))}</h1><p class="lead">${escapeHTML(local("AniWorth rassemble des notes du public, des avis sourcés et des anime similaires. Chaque score est relié à sa source et chaque échantillon garde ses limites."))}</p><p>${escapeHTML(local("AniWorth est un guide éditorial indépendant pour choisir des anime, pas un classement automatique."))}</p></header><section aria-labelledby="home-method"><h2 id="home-method">${escapeHTML(local("Comment AniWorth fait une recommandation"))}</h2><ol><li><strong>${escapeHTML(local("Les faits du catalogue d'abord."))}</strong> ${escapeHTML(local("Nous partons des faits du catalogue : titre, format, épisodes, genres et disponibilité. Les données incertaines sont signalées, pas inventées."))}</li><li><strong>${escapeHTML(local("Le contexte du public, pas un score unique."))}</strong> ${escapeHTML(local("Les notes du public restent séparées par source. Aucun score combiné ne masque les échelles, les populations ou les méthodes différentes."))}</li><li><strong>${escapeHTML(local("Un jugement éditorial assumé."))}</strong> ${escapeHTML(local("Nos classements et verdicts sont des jugements éditoriaux. Ils sont datés, expliqués et reliés à des sources lorsque des faits sont en jeu."))}</li><li><strong>${escapeHTML(local("Des dates et des corrections."))}</strong> ${escapeHTML(local("Chaque guide indique sa date de mise à jour et sa méthode. Une erreur factuelle peut être signalée via la page contact ; les corrections sont intégrées dans le fichier source."))}</li></ol><p><a href="${xml(languageURL(env.PUBLIC_URL, "/about", language))}">${escapeHTML(local("Lire la méthodologie complète"))}</a> · <a href="${xml(languageURL(env.PUBLIC_URL, "/sources", language))}">${escapeHTML(local("Sources et état du service"))}</a> · <a href="${xml(languageURL(env.PUBLIC_URL, "/contact", language))}">${escapeHTML(local("Contact"))}</a></p></section><section aria-labelledby="home-start"><h2 id="home-start">${escapeHTML(local("Commencer par une question"))}</h2><p>${escapeHTML(local("Les guides et Anime Pulse sont publiés en anglais. Chaque page indique ses sources, sa date de vérification et les limites de son échantillon."))}</p><ul><li><a href="${editorialHref("/guides/100-best-anime-of-all-time")}">The 100 Best Anime of All Time, Ranked</a> — ${escapeHTML(local("100 séries classées, avec des critères transparents, le contexte des genres et des épisodes, et une note de public pour chaque entrée."))}</li><li><a href="${editorialHref("/guides/is-naruto-worth-watching")}">Is Naruto Worth Watching in 2026?</a> — ${escapeHTML(local("Un verdict sans spoiler sur le rythme, les épisodes filler et le meilleur point d'entrée en 2026."))}</li><li><a href="${editorialHref("/guides/the-boxer-anime-worth-watching")}">The Boxer Anime: Is It Worth Watching?</a> — ${escapeHTML(local("Ce que le webtoon réussit, ce que l'adaptation doit préserver, et pourquoi aucune date de sortie n'est confirmée."))}</li><li><a href="${editorialHref("/pulse/naruto-x-ninku-crossover-explained")}">Naruto x Ninku: what the crossover is — and isn't</a> — ${escapeHTML(local("Les faits confirmés à NYCC 2026, la réunion du studio et les détails qui manquent encore."))}</li><li><a href="${editorialHref("/pulse/dr-stone-terraforming-what-comes-next")}">Dr. Stone Terraforming: what comes after the finale</a> — ${escapeHTML(local("Ce que la suite du volume 27 peut raconter, et ce que l'annonce ne dit pas encore."))}</li><li><a href="${editorialHref("/pulse/the-boxer-anime-adaptation-what-to-expect")}">The Boxer anime: what the adaptation has to get right</a> — ${escapeHTML(local("Pourquoi l'intériorité et le silence du webtoon sont difficiles à adapter."))}</li><li><a href="${editorialHref("/pulse/are-overpowered-anime-protagonists-boring")}">Are overpowered anime protagonists getting boring?</a> — ${escapeHTML(local("Le problème n'est pas la puissance, mais la question que l'histoire cesse de poser."))}</li></ul></section><section aria-labelledby="home-guides"><h2 id="home-guides">${escapeHTML(local("Guides récemment mis à jour"))}</h2><ul>${recentGuides.map((guide) => `<li><a href="${editorialHref(`/guides/${guide.slug}`)}">${escapeHTML(guide.title)}</a> — <time datetime="${escapeHTML(guide.updated)}">${escapeHTML(guide.updated)}</time></li>`).join("")}</ul><p><a href="/guides">${escapeHTML(local("Tous les guides"))}</a></p></section><section aria-labelledby="home-pulse"><h2 id="home-pulse">${escapeHTML(local("Derniers articles Anime Pulse"))}</h2><ul>${recentPulse.map((post) => `<li><a href="${editorialHref(`/pulse/${post.slug}`)}">${escapeHTML(post.title)}</a> — <time datetime="${escapeHTML(post.published)}">${escapeHTML(post.published)}</time></li>`).join("")}</ul><p><a href="/pulse">${escapeHTML(local("Tous les articles Anime Pulse"))}</a></p></section><section aria-labelledby="home-trust"><h2 id="home-trust">${escapeHTML(local("Ce que nous ne faisons pas"))}</h2><p>${escapeHTML(local("Nous n'inventons ni avis, ni auteurs, ni dates de sortie. Nous ne présentons pas un score unique comme une vérité. Les liens affiliés sont signalés et ne changent pas nos recommandations."))}</p></section><section aria-labelledby="home-corrections"><h2 id="home-corrections">${escapeHTML(local("Une erreur à signaler ?"))}</h2><p>${escapeHTML(local("Écrivez-nous à"))} <a href="mailto:${escapeHTML(CONTACT_EMAIL)}">${escapeHTML(CONTACT_EMAIL)}</a>. ${escapeHTML(local("Les corrections factuelles sont examinées et intégrées dans la source éditoriale."))}</p></section><section aria-labelledby="home-sources"><h2 id="home-sources">${escapeHTML(local("Sources et transparence"))}</h2><p>${escapeHTML(local("Sources de données : MyAnimeList via Tenrai, AniList, Kitsu et Jikan. Les notes et les avis restent attribués à leur source ; les classements et verdicts AniWorth sont éditoriaux."))}</p></section></main>`
        : "";
    const noScriptTitle = homeContent
      ? `<p><strong>${escapeHTML(title)}</strong></p>`
      : `<h1>${escapeHTML(title)}</h1>`;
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
        '<html lang="fr">',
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
        `${structuredData}${alternates}<link rel="canonical" href="${xml(pageUrl)}"/><meta property="og:site_name" content="AniWorth"/><meta property="og:locale" content="${language === "fr" ? "fr_FR" : language === "ar" ? "ar_AR" : "en_US"}"/><meta property="og:title" content="${xml(title)}"/><meta property="og:type" content="website"/><meta property="og:description" content="${xml(description)}"/><meta property="og:url" content="${xml(pageUrl)}"/><meta property="og:image" content="${xml(socialImage)}"/><meta property="og:image:width" content="1200"/><meta property="og:image:height" content="630"/><meta property="og:image:alt" content="${xml(socialImageAlt)}"/><meta name="twitter:card" content="summary_large_image"/><meta name="twitter:title" content="${xml(title)}"/><meta name="twitter:description" content="${xml(description)}"/><meta name="twitter:image" content="${xml(socialImage)}"/><meta name="twitter:image:alt" content="${xml(socialImageAlt)}"/>${!indexable ? '<meta name="robots" content="noindex,follow"/>' : ""}</head>`,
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
