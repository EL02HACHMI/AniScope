import {
  guideBySlug,
  guideCardBackground,
  guideCardKicker,
  guideCardMeta,
  guideSectionID,
  guides,
  type Guide,
} from "../src/shared/guides.js";
import {
  amazonSearchUrl,
  crunchyrollSearchUrl,
  type AffiliateConfig,
} from "../src/shared/affiliate.js";
import { affiliateConfig } from "./affiliate.js";
import { escapeHTML } from "./seo.js";
import type { ContentLanguage } from "../src/shared/localization.js";

const e = escapeHTML;
const absolute = (origin: string, path: string) =>
  origin.replace(/\/$/, "") + path;

function safeSourceURL(value: string) {
  try {
    const url = new URL(value);
    if (url.protocol === "http:") url.protocol = "https:";
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

function tocHTML(guide: Guide) {
  if (guide.sections.length < 2) return "";
  return `<nav class="guide-toc" aria-label="On this page"><span class="guide-toc-label">On this page</span><ol>${guide.sections
    .map(
      (section, index) =>
        `<li><a href="#${guideSectionID(index)}">${e(section.heading)}</a></li>`,
    )
    .join("")}</ol></nav>`;
}

function jumpsHTML(guide: Guide) {
  if (!guide.jumpLinks?.length) return "";
  return `<nav class="guide-jumps" aria-label="Browse related genres">${guide.jumpLinks
    .map((link) => `<a href="${e(link.href)}">${e(link.label)}</a>`)
    .join("")}</nav>`;
}

function sourcesHTML(guide: Guide) {
  const sources = (guide.sources ?? [])
    .map((source) => {
      const url = safeSourceURL(source.url);
      return url
        ? `<li><a href="${e(url)}" target="_blank" rel="noopener noreferrer">${e(source.label)}<span aria-hidden="true">&#8599;</span></a></li>`
        : "";
    })
    .filter(Boolean);
  if (!sources.length) return "";
  return `<section class="guide-sources" aria-labelledby="guide-sources-title"><h2 id="guide-sources-title">Sources and further reading</h2><ul>${sources.join("")}</ul><p>These links support factual details and catalogue information. Rankings, verdicts and recommendations are AniWorth editorial judgment.</p></section>`;
}

function picksHTML(guide: Guide, affiliate: AffiliateConfig) {
  const amazonAffiliate = Boolean(affiliate.amazonTag);
  const disclosure = amazonAffiliate
    ? `<p class="guide-disclosure">As an Amazon Associate, AniWorth earns from qualifying purchases.</p>`
    : "";
  return guide.sections
    .map((section, index) => {
      const body = section.body.map((paragraph) => `<p>${e(paragraph)}</p>`).join("");
      const bullets = section.bullets?.length
        ? `<ul class="guide-bullets">${section.bullets.map((bullet) => `<li>${e(bullet)}</li>`).join("")}</ul>`
        : "";
      const picks = section.picks
        ? `<ol class="guide-picks">${section.picks
            .map((pick) => {
              const amazon = amazonSearchUrl(pick.title, affiliate);
              const crunchyroll = crunchyrollSearchUrl(pick.title);
              const rank = pick.rank
                ? `<span class="guide-pick-rank" aria-label="Rank ${pick.rank}">#${String(pick.rank).padStart(2, "0")}</span>`
                : "";
              const meta = pick.meta
                ? `<p class="guide-pick-meta">${e(pick.meta)}</p>`
                : "";
              const audience = pick.audience
                ? `<p class="guide-pick-audience">${e(pick.audience)}</p>`
                : "";
              return `<li class="guide-pick${pick.rank ? " guide-pick-ranked" : ""}">${rank}<div class="guide-pick-copy"><h3><a href="${e(pick.href)}">${e(pick.title)}</a></h3>${meta}<p>${e(pick.reason)}</p>${audience}</div><div class="guide-pick-actions"><a class="guide-pick-action guide-pick-buy" href="${e(amazon)}" target="_blank" rel="${amazonAffiliate ? "sponsored nofollow noopener noreferrer" : "noopener noreferrer"}">${amazonAffiliate ? "Buy on Amazon" : "Search on Amazon"}${amazonAffiliate ? '<span class="affiliate-badge">Affiliate</span>' : ""}<span aria-hidden="true">&#8599;</span></a><a class="guide-pick-action" href="${e(crunchyroll)}" target="_blank" rel="noopener noreferrer">Search Crunchyroll<span aria-hidden="true">&#8599;</span></a></div></li>`;
            })
            .join("")}</ol>${disclosure}`
        : "";
      return `<section class="guide-section" id="${guideSectionID(index)}"><h2>${e(section.heading)}</h2>${body}${bullets}${picks}</section>`;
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

function guideIndexEntry(guide: Guide, index: number) {
  const meta = guideCardMeta(guide);
  const picks = guide.sections.flatMap((section) => section.picks ?? []).length;
  return `<li class="guides-poster-item" style="--i:${index % 6}"><a class="guides-poster" href="/guides/${e(guide.slug)}" aria-label="${e(guide.title)}"><img class="guides-poster-art" src="${e(guideCardBackground(guide))}" alt="" width="1200" height="630" loading="lazy" decoding="async"/><span class="guides-poster-shade" aria-hidden="true"></span><span class="guides-poster-watermark" aria-hidden="true">${e(meta.name)}</span><span class="guides-poster-content"><span class="guides-poster-kicker"><span>${e(guideCardKicker(guide))}</span><span>${String(index + 1).padStart(2, "0")} / FIELD NOTES</span></span><span class="guides-poster-heading"><span class="guides-poster-title">${e(meta.name)}</span><span class="guides-poster-subtitle">${e(meta.subtitle)}</span></span><span class="guides-poster-footer"><span class="guides-poster-tags">${e(meta.genres.join(" / "))}</span><span class="guides-poster-count">${picks ? `${picks} picks` : "Read guide"} <span aria-hidden="true">&#8599;</span></span></span></span></a></li>`;
}

export function guideIndexSEO(origin: string, language: ContentLanguage = "fr") {
  void language;
  const title = "Anime guides — AniWorth";
  const description =
    `Find your next anime with ${guides.length} spoiler-aware guides. Explore curated recommendations by show, genre and mood.`;
  const image = absolute(origin, "/social/aniworth-guides.jpg");
  const imageAlt =
    "AniWorth Guides wordmark on a dark green editorial background";
  const featured = guideBySlug("anime-like-frieren") ?? guides[0];
  const featuredPicks = featured.sections.flatMap((section) => section.picks ?? []).length;
  const entries = guides.map(guideIndexEntry).join("");
  return {
    title,
    description,
    canonical: absolute(origin, "/guides"),
    indexable: true,
    image,
    imageAlt,
    keywords:
      "anime guides, anime recommendations, similar anime, what anime to watch next",
    head: `<script type="application/ld+json">${JSON.stringify({
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: title,
      description,
      url: absolute(origin, "/guides"),
      image,
      inLanguage: "en",
      mainEntity: {
        "@type": "ItemList",
        numberOfItems: guides.length,
      },
    }).replace(/</g, "\\u003c")}</script>`,
    html: `<main class="guides-page"><section class="guides-world" aria-labelledby="guides-title"><div class="container guides-hero"><div class="guides-hero-copy"><div class="eyebrow"><span class="guides-status-dot"></span> THE ANIWORTH FIELD GUIDE</div><h1 id="guides-title">Great anime.<br/>Your next <span class="guides-title-accent">obsession.</span></h1><p class="lead">The credits rolled. The feeling stayed. Find what comes next with handpicked routes from the worlds you love.</p><div class="guides-hero-actions"><a class="guides-enter" href="#guide-archive">Find your next watch <span aria-hidden="true">&darr;</span></a><span class="guides-hero-note">${guides.length} guides. Zero spoilers.</span></div></div><a class="guides-feature" href="/guides/${e(featured.slug)}" aria-label="Featured guide: ${e(featured.title)}"><img class="guides-feature-fallback" src="${e(guideCardBackground(featured))}" alt="" width="1200" height="630" fetchpriority="high"/><span class="guides-feature-shade" aria-hidden="true"></span><span class="guides-feature-top"><span>EDITOR’S PICK</span><span aria-hidden="true">&#8599;</span></span><span class="guides-feature-copy"><small>BEYOND THE JOURNEY</small><strong>Still thinking<br/>about Frieren?</strong><span>${featuredPicks} quiet fantasy journeys to try next <span aria-hidden="true">&#8599;</span></span></span></a></div><div class="container guides-hero-bottom"><span>GOOD STORIES DON’T END. THEY LEAD SOMEWHERE.</span><span>SCROLL TO DISCOVER <span aria-hidden="true">&darr;</span></span></div></section><section class="container guides-archive" id="guide-archive" aria-labelledby="guides-archive-title"><header class="guides-library-head"><div><div class="eyebrow">A NEW WORLD IS ONE CLICK AWAY</div><h2 id="guides-archive-title">The watchlist starts here<span>.</span></h2></div><span class="guides-library-meta">${guides.length} CURATED GUIDES</span></header><div class="guides-results-meta"><span role="status">${guides.length} guides / All worlds</span><span>SPOILER-AWARE. ALWAYS.</span></div><ol class="guides-poster-list">${entries}</ol><aside class="guides-archive-cta"><div><div class="eyebrow">A SCENE YOU CAN’T FORGET?</div><h2>Some stories stay with you.</h2><p>Remember the moment, but not the name? Describe it. We’ll help you find your way back.</p></div><a class="guides-enter" href="/">Find a forgotten anime <span aria-hidden="true">&#8599;</span></a></aside></section></main>`,
  };
}

export function guidePageSEO(
  slug: string,
  origin: string,
  affiliate: AffiliateConfig = affiliateConfig(),
  language: ContentLanguage = "fr",
) {
  const guide = guideBySlug(slug);
  if (!guide) return null;
  void language;
  const canonical = absolute(origin, `/guides/${guide.slug}`);
  const image = absolute(origin, guide.image);
  const citation = (guide.sources ?? [])
    .map((source) => safeSourceURL(source.url))
    .filter((url): url is string => Boolean(url));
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
    articleSection: "Guides",
    keywords: guide.genres?.join(", "),
    citation,
    inLanguage: "en",
  }).replace(/</g, "\\u003c")}</script>`;
  return {
    title: `${guide.title} — AniWorth`,
    description: guide.description,
    canonical,
    indexable: true,
    head,
    image,
    imageAlt: guide.imageAlt,
    keywords: [
      guide.title,
      ...(guide.genres ?? []),
      "anime recommendations",
      "similar anime",
    ].join(", "),
    affiliate,
    html: `<main class="container page guide-article" lang="en"><a class="guide-back" href="/guides">All guides</a><header class="guide-header"><div class="eyebrow">ANIWORTH / GUIDE</div><h1>${e(guide.title)}</h1><p class="lead">${e(guide.intro)}</p><p class="guide-meta">Updated ${e(guide.updated)}</p><img class="guide-hero" src="${e(guide.image)}" alt="${e(guide.imageAlt)}" width="1200" height="630" loading="eager" fetchpriority="high"/></header>${tocHTML(guide)}${jumpsHTML(guide)}${picksHTML(guide, affiliate)}${sourcesHTML(guide)}<aside class="guide-callout"><p>Open any anime page to see its sourced verdict, audience context and legal watch or purchase links.</p><a class="button secondary" href="/discover">Explore the catalogue</a></aside>${relatedHTML(guide)}</main>`,
  };
}
