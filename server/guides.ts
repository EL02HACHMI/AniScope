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

function guideIndexEntry(guide: Guide, index: number) {
  const meta = guideCardMeta(guide);
  return `<li class="guides-poster-item" style="--i:${index}"><a class="guides-poster" href="/guides/${e(guide.slug)}" aria-label="${e(guide.title)}"><img class="guides-poster-art" src="${e(guideCardBackground(guide))}" alt="" width="1200" height="630" loading="lazy" decoding="async"/><span class="guides-poster-shade" aria-hidden="true"></span><span class="guides-poster-glow" aria-hidden="true"></span><span class="guides-poster-content"><span class="guides-poster-heading"><span class="guides-poster-kicker"><span>Anime like</span><span>Updated ${e(guide.updated.slice(0, 4))}</span></span><span class="guides-poster-title">${e(meta.name)}</span><span class="guides-poster-subtitle">${e(meta.subtitle)}</span></span><span class="guides-poster-tags">${e(meta.genres.join(" · "))}</span></span><span class="guides-poster-arrow" aria-hidden="true"></span></a></li>`;
}

export function guideIndexSEO(origin: string) {
  const title = "Anime guides — AniWorth";
  const description =
    "Practical anime guides: find shows like the ones you loved, compare tones and decide what to watch next.";
  const petals = Array.from(
    { length: 18 },
    (_, index) => `<span class="guides-petal" style="--i:${index}"></span>`,
  ).join("");
  const entries = guides.map(guideIndexEntry).join("");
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
    html: `<main class="guides-page"><section class="guides-world"><div class="guides-world-art" aria-hidden="true"></div><div class="guides-aurora" aria-hidden="true"></div><div class="guides-stars" aria-hidden="true"></div><div class="guides-petals" aria-hidden="true">${petals}</div><div class="container guides-hero"><div class="guides-hero-copy"><div class="eyebrow">ANIWORTH / THE NIGHT GARDEN</div><h1>Find the next show <span class="guides-title-accent">without guessing</span></h1><p class="lead">Short, opinionated guides built around what you actually liked: tone, pacing, setting and the kind of story you want next.</p><div class="guides-hero-actions"><a class="guides-enter" href="#guide-archive">Enter the archive<span aria-hidden="true">&darr;</span></a><span class="guides-hero-note">${guides.length} curated routes &middot; spoiler-aware</span></div></div><div class="guides-sigil" aria-hidden="true"><span class="guides-sigil-ring"></span><span class="guides-sigil-ring guides-sigil-ring-inner"></span><span class="guides-sigil-moon"></span><span class="guides-sigil-flower guides-sigil-flower-a"></span><span class="guides-sigil-flower guides-sigil-flower-b"></span><span class="guides-sigil-flower guides-sigil-flower-c"></span><span class="guides-sigil-core"><strong>${guides.length}</strong><small>routes</small></span></div></div></section><section class="container guides-archive" id="guide-archive" aria-labelledby="guides-archive-title"><header class="guides-library-head"><div><div class="eyebrow">THE ARCHIVE</div><h2 id="guides-archive-title">Guides</h2></div><div class="guides-library-meta"><span>${guides.length} routes</span><span>Updated October 2026</span></div></header><p class="guides-library-intro">Start with the show you already love. Each card opens a spoiler-aware route to what to watch next.</p><ol class="guides-poster-list">${entries}</ol><aside class="guides-archive-cta"><div><div class="eyebrow">NOT SURE YET?</div><h2>Start with a memory, not a title.</h2><p>Describe a scene you remember and let the catalogue narrow the field.</p></div><a class="guides-enter" href="/memory-search">Open memory search<span aria-hidden="true">&#8599;</span></a></aside></section></main>`,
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
