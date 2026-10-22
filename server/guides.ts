import {
  guideBySlug,
  guideCardBackground,
  guideCardMeta,
  guides,
  type Guide,
} from "../src/shared/guides.js";
import {
  amazonSearchUrl,
  crunchyrollSearchUrl,
  type AffiliateConfig,
} from "../src/shared/affiliate.js";
import { affiliateConfig } from "./affiliate.js";
import { escapeHTML, languageURL } from "./seo.js";
import type { ContentLanguage } from "../src/shared/localization.js";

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

function guideIndexEntry(guide: Guide, index: number) {
  const meta = guideCardMeta(guide);
  const picks = guide.sections.flatMap((section) => section.picks ?? []).length;
  return `<li class="guides-poster-item" style="--i:${index % 6}"><a class="guides-poster" href="/guides/${e(guide.slug)}" aria-label="${e(guide.title)}"><img class="guides-poster-art" src="${e(guideCardBackground(guide))}" alt="" width="1200" height="630" loading="lazy" decoding="async"/><span class="guides-poster-shade" aria-hidden="true"></span><span class="guides-poster-watermark" aria-hidden="true">${e(meta.name)}</span><span class="guides-poster-content"><span class="guides-poster-kicker"><span>IF YOU LOVED</span><span>${String(index + 1).padStart(2, "0")} / FIELD NOTES</span></span><span class="guides-poster-heading"><span class="guides-poster-title">${e(meta.name)}</span><span class="guides-poster-subtitle">${e(meta.subtitle)}</span></span><span class="guides-poster-footer"><span class="guides-poster-tags">${e(meta.genres.join(" / "))}</span><span class="guides-poster-count">${picks} picks <span aria-hidden="true">&#8599;</span></span></span></span></a></li>`;
}

export function guideIndexSEO(origin: string, language: ContentLanguage = "en") {
  const title = "Anime guides — AniWorth";
  const description =
    `Find your next anime with ${guides.length} spoiler-aware guides. Explore curated recommendations by show, genre and mood.`;
  const featured = guideBySlug("anime-like-frieren") ?? guides[0];
  const featuredPicks = featured.sections.flatMap((section) => section.picks ?? []).length;
  const entries = guides.map(guideIndexEntry).join("");
  return {
    title,
    description,
    canonical: languageURL(origin, "/guides", language),
    indexable: true,
    head: `<script type="application/ld+json">${JSON.stringify({
      "@context": "https://schema.org",
      "@type": "CollectionPage",
      name: title,
      description,
      url: absolute(origin, "/guides"),
      inLanguage: "en",
    }).replace(/</g, "\\u003c")}</script>`,
    html: `<main class="guides-page"><section class="guides-world" aria-labelledby="guides-title"><div class="container guides-hero"><div class="guides-hero-copy"><div class="eyebrow"><span class="guides-status-dot"></span> THE ANIWORTH FIELD GUIDE</div><h1 id="guides-title">Great anime.<br/>Your next <span class="guides-title-accent">obsession.</span></h1><p class="lead">The credits rolled. The feeling stayed. Find what comes next with handpicked routes from the worlds you love.</p><div class="guides-hero-actions"><a class="guides-enter" href="#guide-archive">Find your next watch <span aria-hidden="true">&darr;</span></a><span class="guides-hero-note">${guides.length} guides. Zero spoilers.</span></div></div><a class="guides-feature" href="/guides/${e(featured.slug)}" aria-label="Featured guide: ${e(featured.title)}"><img class="guides-feature-fallback" src="${e(guideCardBackground(featured))}" alt="" width="1200" height="630" fetchpriority="high"/><span class="guides-feature-shade" aria-hidden="true"></span><span class="guides-feature-top"><span>EDITOR’S PICK</span><span aria-hidden="true">&#8599;</span></span><span class="guides-feature-copy"><small>BEYOND THE JOURNEY</small><strong>Still thinking<br/>about Frieren?</strong><span>${featuredPicks} quiet fantasy journeys to try next <span aria-hidden="true">&#8599;</span></span></span></a></div><div class="container guides-hero-bottom"><span>GOOD STORIES DON’T END. THEY LEAD SOMEWHERE.</span><span>SCROLL TO DISCOVER <span aria-hidden="true">&darr;</span></span></div></section><section class="container guides-archive" id="guide-archive" aria-labelledby="guides-archive-title"><header class="guides-library-head"><div><div class="eyebrow">A NEW WORLD IS ONE CLICK AWAY</div><h2 id="guides-archive-title">The watchlist starts here<span>.</span></h2></div><span class="guides-library-meta">${guides.length} CURATED GUIDES</span></header><div class="guides-results-meta"><span role="status">${guides.length} guides / All worlds</span><span>SPOILER-AWARE. ALWAYS.</span></div><ol class="guides-poster-list">${entries}</ol><aside class="guides-archive-cta"><div><div class="eyebrow">A SCENE YOU CAN’T FORGET?</div><h2>Some stories stay with you.</h2><p>Remember the moment, but not the name? Describe it. We’ll help you find your way back.</p></div><a class="guides-enter" href="/">Find a forgotten anime <span aria-hidden="true">&#8599;</span></a></aside></section></main>`,
  };
}

export function guidePageSEO(
  slug: string,
  origin: string,
  affiliate: AffiliateConfig = affiliateConfig(),
  language: ContentLanguage = "en",
) {
  const guide = guideBySlug(slug);
  if (!guide) return null;
  const canonical = languageURL(origin, `/guides/${guide.slug}`, language);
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
