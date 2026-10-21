import { guideBySlug, guides, type Guide } from "../src/shared/guides.js";
import {
  amazonSearchUrl,
  crunchyrollSearchUrl,
  type AffiliateConfig,
} from "../src/shared/affiliate.js";
import { affiliateConfig } from "./affiliate.js";
import { escapeHTML } from "./seo.js";

const e = escapeHTML;
const absolute = (origin: string, path: string) =>
  origin.replace(/\/$/, "") + path;

function picksHTML(guide: Guide, affiliate: AffiliateConfig) {
  const amazonAffiliate = Boolean(affiliate.amazonTag);
  const disclosure = amazonAffiliate
    ? `<p class="guide-disclosure">As an Amazon Associate, AniWorth earns from qualifying purchases.</p>`
    : "";
  return guide.sections
    .map((section) => {
      const body = section.body.map((paragraph) => `<p>${e(paragraph)}</p>`).join("");
      const picks = section.picks
        ? `<ol class="guide-picks">${section.picks
            .map((pick) => {
              const amazon = amazonSearchUrl(pick.title, affiliate);
              const crunchyroll = crunchyrollSearchUrl(pick.title);
              return `<li class="guide-pick"><h3><a href="${e(pick.href)}">${e(pick.title)}</a></h3><p>${e(pick.reason)}</p><div class="guide-pick-actions"><a class="guide-pick-action guide-pick-buy" href="${e(amazon)}" target="_blank" rel="${amazonAffiliate ? "sponsored nofollow noopener noreferrer" : "noopener noreferrer"}">${amazonAffiliate ? "Buy on Amazon" : "Search on Amazon"}${amazonAffiliate ? '<span class="affiliate-badge">Affiliate</span>' : ""}<span aria-hidden="true">&#8599;</span></a><a class="guide-pick-action" href="${e(crunchyroll)}" target="_blank" rel="noopener noreferrer">Search Crunchyroll<span aria-hidden="true">&#8599;</span></a></div></li>`;
            })
            .join("")}</ol>${disclosure}`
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
        `<article class="guide-card"><img class="guide-card-image" src="${e(guide.image)}" alt="${e(guide.imageAlt)}" width="1200" height="630" loading="lazy"/><h2><a href="/guides/${e(guide.slug)}">${e(guide.title)}</a></h2><p>${e(guide.description)}</p></article>`,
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

export function guidePageSEO(
  slug: string,
  origin: string,
  affiliate: AffiliateConfig = affiliateConfig(),
) {
  const guide = guideBySlug(slug);
  if (!guide) return null;
  const canonical = absolute(origin, `/guides/${guide.slug}`);
  const image = absolute(origin, guide.image);
  const head = `<script type="application/ld+json">${JSON.stringify({
    "@context": "https://schema.org",
    "@type": "Article",
    headline: guide.title,
    description: guide.description,
    image,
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
    image,
    affiliate,
    html: `<main class="container page guide-article"><a class="guide-back" href="/guides">All guides</a><header class="guide-header"><div class="eyebrow">ANIWORTH / GUIDE</div><h1>${e(guide.title)}</h1><p class="lead">${e(guide.intro)}</p><p class="guide-meta">Updated ${e(guide.updated)}</p><img class="guide-hero" src="${e(guide.image)}" alt="${e(guide.imageAlt)}" width="1200" height="630" loading="eager"/></header>${picksHTML(guide, affiliate)}<aside class="guide-callout"><p>Open any anime page to see its sourced verdict, audience context and legal watch or purchase links.</p><a class="button secondary" href="/discover">Explore the catalogue</a></aside>${relatedHTML(guide)}</main>`,
  };
}
