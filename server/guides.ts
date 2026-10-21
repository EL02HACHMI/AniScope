import { guideBySlug, guides, type Guide } from "../src/shared/guides.js";
import { escapeHTML } from "./seo.js";

const e = escapeHTML;
const absolute = (origin: string, path: string) =>
  origin.replace(/\/$/, "") + path;

function picksHTML(guide: Guide) {
  return guide.sections
    .map((section) => {
      const body = section.body.map((paragraph) => `<p>${e(paragraph)}</p>`).join("");
      const picks = section.picks
        ? `<ol class="guide-picks">${section.picks
            .map(
              (pick) =>
                `<li class="guide-pick"><h3><a href="${e(pick.href)}">${e(pick.title)}</a></h3><p>${e(pick.reason)}</p></li>`,
            )
            .join("")}</ol>`
        : "";
      return `<section class="guide-section"><h2>${e(section.heading)}</h2>${body}${picks}</section>`;
    })
    .join("");
}

function relatedHTML(guide: Guide) {
  return `<nav class="guide-related" aria-label="Related guides and catalogues">${guide.related
    .map(
      (link) => `<a href="${e(link.href)}">${e(link.label)}</a>`,
    )
    .join("")}</nav>`;
}

export function guideIndexSEO(origin: string) {
  const title = "Anime guides — AniWorth";
  const description =
    "Practical anime guides: find shows like the ones you loved, compare tones and decide what to watch next.";
  const cards = guides
    .map(
      (guide) =>
        `<article class="guide-card"><h2><a href="/guides/${e(guide.slug)}">${e(guide.title)}</a></h2><p>${e(guide.description)}</p></article>`,
    )
    .join("");
  return {
    title,
    description,
    canonical: absolute(origin, "/guides"),
    indexable: true,
    head: `<script type="application/ld+json">${JSON.stringify({
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: title,
      description,
      url: absolute(origin, "/guides"),
      inLanguage: "en",
    }).replace(/</g, "\\u003c")}</script>`,
    html: `<main class="container page guides-page"><header class="guides-hero"><div class="eyebrow">ANIWORTH / GUIDES</div><h1>Find the next show without guessing</h1><p class="lead">Short, opinionated guides built around what you actually liked: tone, pacing, setting and the kind of story you want next.</p></header><section class="guides-grid" aria-label="Anime guides">${cards}</section></main>`,
  };
}

export function guidePageSEO(slug: string, origin: string) {
  const guide = guideBySlug(slug);
  if (!guide) return null;
  const canonical = absolute(origin, `/guides/${guide.slug}`);
  const head = `<script type="application/ld+json">${JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Article",
    headline: guide.title,
    description: guide.description,
    datePublished: guide.updated,
    dateModified: guide.updated,
    author: { "@type": "Organization", name: "AniWorth" },
    publisher: { "@type": "Organization", name: "AniWorth" },
    mainEntityOfPage: canonical,
    inLanguage: "en",
  }).replace(/</g, "\\u003c")}</script>`;
  return {
    title: `${guide.title} — AniWorth`,
    description: guide.description,
    canonical,
    indexable: true,
    head,
    html: `<main class="container page guide-article"><a class="guide-back" href="/guides">All guides</a><header class="guide-header"><div class="eyebrow">ANIWORTH / GUIDE</div><h1>${e(guide.title)}</h1><p class="lead">${e(guide.intro)}</p><p class="guide-meta">Updated ${e(guide.updated)}</p></header>${picksHTML(guide)}<aside class="guide-callout"><p>Open any anime page to see its sourced verdict, audience context and legal watch or purchase links.</p><a class="button secondary" href="/discover">Explore the catalogue</a></aside>${relatedHTML(guide)}</main>`,
  };
}
