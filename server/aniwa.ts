import {
  aniwaDescription,
  aniwaPostBySlug,
  aniwaPosts,
  aniwaReadingMinutes,
  aniwaShareImage,
} from "../src/shared/aniwa.js";
import type { AniwaPost } from "../src/shared/aniwa-types.js";
import { crunchyrollSearchUrl } from "../src/shared/affiliate.js";
import { guideCardMeta, guides } from "../src/shared/guides.js";
import { escapeHTML as e } from "./seo.js";
import type { ContentLanguage } from "../src/shared/localization.js";

const absolute = (origin: string, path: string) => new URL(path, origin).href;
const structuredData = (data: object) =>
  `<script type="application/ld+json" id="aniworth-pulse-schema">${JSON.stringify({ "@context": "https://schema.org", ...data }).replace(/</g, "\\u003c")}</script>`;
const postPath = (post: AniwaPost) => `/pulse/${encodeURIComponent(post.slug)}`;
function sourceURL(value: string) {
  try {
    const url = new URL(value);
    if (url.protocol === "http:") url.protocol = "https:";
    return url.protocol === "https:" ? url.href : null;
  } catch {
    return null;
  }
}

function card(post: AniwaPost) {
  return `<article class="aniwa-card"><a href="${e(postPath(post))}"><img class="aniwa-card-art" src="${e(post.image)}" alt="${e(post.imageAlt)}" width="1200" height="630" loading="lazy" decoding="async"/><div class="aniwa-card-copy"><span class="aniwa-label">${e(post.category)}</span><h2>${e(post.title)}</h2><p>${e(post.excerpt)}</p><p><time datetime="${e(post.published)}">${e(post.published)}</time> · ${aniwaReadingMinutes(post)} min read</p></div></a></article>`;
}

export function aniwaIndexSEO(origin: string, language: ContentLanguage = "fr") {
  void language;
  const title = "Anime Pulse | Curated anime conversations | AniWorth";
  const canonical = absolute(origin, "/pulse");
  const image = absolute(origin, "/social/aniworth-pulse.jpg");
  const imageAlt =
    "AniWorth Anime Pulse wordmark on a dark plum editorial background";
  return {
    title,
    description: aniwaDescription,
    canonical,
    image,
    imageAlt,
    keywords:
      "anime articles, anime release dates, upcoming anime 2027, winter 2027 anime, anime analysis, anime news context, anime recommendations",
    indexable: true,
    head: structuredData({
      "@type": "CollectionPage",
      name: title,
      description: aniwaDescription,
      url: canonical,
      image,
      inLanguage: "en",
      author: { "@type": "Organization", name: "AniWorth editorial" },
      mainEntity: {
        "@type": "ItemList",
        numberOfItems: aniwaPosts.length,
        itemListOrder: "https://schema.org/ItemListUnordered",
        itemListElement: aniwaPosts.map((post, index) => ({
          "@type": "ListItem",
          position: index + 1,
          name: post.title,
          url: absolute(origin, postPath(post)),
        })),
      },
    }),
    html: `<main class="aniwa-page" lang="en"><div class="container aniwa-index"><header class="aniwa-hero"><p class="aniwa-label">AniWorth editorial</p><h1>Anime Pulse</h1><p>${e(aniwaDescription)}</p></header><section class="aniwa-grid" aria-label="All Anime Pulse articles">${aniwaPosts.map(card).join("")}</section></div></main>`,
  };
}

export function aniwaPageSEO(
  slug: string,
  origin: string,
  language: ContentLanguage = "fr",
) {
  const post = aniwaPostBySlug(slug);
  if (!post) return null;
  void language;
  const canonical = absolute(origin, postPath(post));
  const image = absolute(origin, aniwaShareImage(post));
  const sections = post.sections
    .map(
      (section) =>
        `<section class="aniwa-section"><h2>${e(section.heading)}</h2>${section.paragraphs.map((paragraph) => `<p>${e(paragraph)}</p>`).join("")}${section.bullets?.length ? `<ul>${section.bullets.map((bullet) => `<li>${e(bullet)}</li>`).join("")}</ul>` : ""}</section>`,
    )
    .join("");
  const infographic = post.infographic
    ? `<figure class="aniwa-infographic"><figcaption><span class="aniwa-label">${e(post.infographic.eyebrow)}</span><strong>${e(post.infographic.title)}</strong></figcaption><dl>${post.infographic.items.map((item) => `<div><dt>${e(item.label)}</dt><dd>${e(item.value)}</dd><span>${e(item.note)}</span></div>`).join("")}</dl><p>${e(post.infographic.note)}</p></figure>`
    : "";
  const sources = post.sources
    .map((source) => {
      const url = sourceURL(source.url);
      return url
        ? `<li><a href="${e(url)}" target="_blank" rel="noopener noreferrer">${e(source.label)}</a></li>`
        : `<li>${e(source.label)}</li>`;
    })
    .join("");
  const context = `<aside class="aniwa-context"><h2>Why this topic</h2><p class="aniwa-label">The source check · Sources checked <time datetime="${e(post.published)}">${e(post.published)}</time></p>${post.sections[0]?.paragraphs.map((paragraph) => `<p>${e(paragraph)}</p>`).join("") ?? ""}<ul>${sources}</ul><p class="aniwa-context-note">An editorial selection, not a measured trending rank. Sources describe the status when checked; announcements and scores may change.</p></aside>`;
  const relatedGuides = guides.filter(
    (guide) =>
      guideCardMeta(guide).name.toLowerCase() === post.anime.toLowerCase(),
  );
  const follow = `<aside class="aniwa-follow" aria-labelledby="pulse-follow-title"><span class="aniwa-label">TAKE IT FROM HERE</span><h2 id="pulse-follow-title">From the conversation to your watchlist.</h2><div class="aniwa-follow-links"><a href="${e(`/search?q=${encodeURIComponent(post.anime)}`)}">Find ${e(post.anime)} in the catalogue</a>${relatedGuides.length ? relatedGuides.map((guide) => `<a href="${e(`/guides/${encodeURIComponent(guide.slug)}`)}">More anime like ${e(post.anime)}</a>`).join("") : '<a href="/guides">Find your next watch in our guides</a>'}<a href="${e(crunchyrollSearchUrl(post.anime))}" target="_blank" rel="noopener noreferrer">Search Crunchyroll</a></div><p>Streaming availability varies by country and can change. A search link is not a promise that a title is licensed in your region; check the anime’s catalogue page for sourced watch links.</p></aside>`;
  const related = aniwaPosts
    .filter((candidate) => candidate.slug !== post.slug)
    .sort(
      (a, b) =>
        Number(b.anime === post.anime) - Number(a.anime === post.anime) ||
        Number(b.category === post.category) -
          Number(a.category === post.category),
    )
    .slice(0, 3);
  return {
    title: `${post.title} | Anime Pulse | AniWorth`,
    description: post.excerpt,
    canonical,
    image,
    imageAlt: post.imageAlt,
    keywords: [
      post.title,
      post.anime,
      post.category,
      ...post.tags,
      "anime analysis",
    ].join(", "),
    indexable: true,
    head: structuredData({
      "@type": "BlogPosting",
      headline: post.title,
      description: post.excerpt,
      url: canonical,
      mainEntityOfPage: canonical,
      isPartOf: {
        "@type": "CollectionPage",
        name: "Anime Pulse",
        url: absolute(origin, "/pulse"),
      },
      image,
      datePublished: post.published,
      dateModified: post.published,
      author: { "@type": "Organization", name: "AniWorth editorial" },
      publisher: { "@type": "Organization", name: "AniWorth" },
      inLanguage: "en",
      articleSection: post.category,
      keywords: post.tags,
      citation: post.sources.flatMap((source) => sourceURL(source.url) ?? []),
    }),
    html: `<main class="aniwa-page" lang="en"><article class="container aniwa-article"><a class="aniwa-back" href="/pulse">All Anime Pulse articles</a><header class="aniwa-article-header"><p class="aniwa-label">${e(post.category)} · ${e(post.anime)}</p><h1>${e(post.title)}</h1><p>${e(post.question)}</p><p>${e(post.excerpt)}</p><p class="aniwa-meta">AniWorth editorial · <time datetime="${e(post.published)}">${e(post.published)}</time> · ${aniwaReadingMinutes(post)} min read</p><img class="aniwa-article-hero" src="${e(post.image)}" alt="${e(post.imageAlt)}" width="1200" height="630" fetchpriority="high"/></header><div class="aniwa-prose">${context}${sections}${infographic}<aside class="aniwa-answer"><h2>The takeaway</h2><p>${e(post.takeaway)}</p></aside><section class="aniwa-discussion"><h2>Keep the conversation going</h2><p>${e(post.discussion)}</p></section><section class="aniwa-sources"><h2>Sources and further reading</h2><p>Sources checked <time datetime="${e(post.published)}">${e(post.published)}</time>. External pages may contain story spoilers.</p><ul>${sources}</ul><p>Spotted an outdated fact? <a href="/contact">Send an editorial correction.</a></p></section></div>${follow}<nav class="aniwa-related" aria-label="Related Anime Pulse articles"><h2>Read next</h2><ul>${related.map((candidate) => `<li><a href="${e(postPath(candidate))}">${e(candidate.title)}</a></li>`).join("")}</ul><a href="/pulse">Browse all ${aniwaPosts.length} articles</a></nav></article></main>`,
  };
}
