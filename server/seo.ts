import { rememberAnime } from "./seo-index.js";
export { rememberAnime, seoEntries } from "./seo-index.js";
import { detail, parseId } from "./catalog.js";
import { canonicalPathFor } from "./anime-url.js";
import { publicAnimePath } from "../src/shared/slug.js";
import { reviewPage } from "./app.js";
import { recommendations } from "./recommendations.js";
import { statistics } from "../src/shared/analytics.js";
import { Cache } from "./lib.js";
import { localizedContent } from "./translation.js";
import { affiliateConfig } from "./affiliate.js";
import {
  amazonSearchUrl,
  crunchyrollSearchUrl,
} from "../src/shared/affiliate.js";
import type { Anime, Review } from "../src/shared/types.js";
import type {
  ContentLanguage,
  LocalizedContent,
} from "../src/shared/localization.js";
import { balancedReviews } from "../src/shared/review-filter.js";

export const escapeHTML = (value: unknown) =>
  String(value ?? "").replace(
    /[<>&"']/g,
    (c) =>
      ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
const json = (value: unknown) => JSON.stringify(value).replace(/</g, "\\u003c");
const cache = new Cache<Snapshot>(20 * 60000, 200);
const flights = new Map<string, Promise<Snapshot>>();
type Snapshot = {
  anime: Anime & { warnings: string[] };
  reviews: Awaited<ReturnType<typeof reviewPage>>;
  stats: ReturnType<typeof statistics> & {
    distribution: { score: number; count: number }[];
    distributionSource: string;
    warnings: string[];
  };
  recommendations: Awaited<ReturnType<typeof recommendations>>;
};
export async function animeSnapshot(key: string): Promise<Snapshot> {
  const hit = cache.get(key);
  if (hit) return hit;
  const pending = flights.get(key);
  if (pending) return pending;
  const promise = (async () => {
    const parsed = parseId(key);
    const [anime, reviews, recs] = await Promise.all([
      detail(key),
      reviewPage(key, 1),
      recommendations(key),
    ]);
    let distribution = anime.distribution;
    const warnings: string[] = [];
    try {
      if (parsed.provider.distribution)
        distribution = await parsed.provider.distribution(parsed.id);
    } catch {
      warnings.push("Distribution temporairement indisponible.");
    }
    const result = {
      anime,
      reviews,
      recommendations: recs,
      stats: {
        ...statistics(reviews.items),
        distribution,
        distributionSource: parsed.provider.name,
        warnings,
      },
    };
    cache.set(key, result);
    return result;
  })().finally(() => flights.delete(key));
  flights.set(key, promise);
  return promise;
}
export const languageURL = (
  origin: string,
  path: string,
  language: ContentLanguage,
) => {
  const url = new URL(path, origin);
  if (language === "fr") url.searchParams.delete("lang");
  else url.searchParams.set("lang", language);
  return url.href;
};
const copy = {
  fr: {
    title: (title: string) =>
      `${title} : avis, notes et anime similaires — AniWorth`,
    description: (title: string) =>
      `Faut-il regarder ${title} ? Découvrez son histoire, les notes du public, des avis sourcés et des anime similaires sur AniWorth.`,
    intro: "Introduction",
    ratings: "Notes du public",
    reviews: "Avis du public",
    similar: "Anime similaires",
    original: "Lire à la source",
    translated:
      "Traduction automatique de vrais avis. Consulter les originaux à la source.",
    sample:
      "Sample from the first available page, separate from the total number of ratings.",
    home: "Accueil",
  },
  en: {
    title: (title: string) =>
      `${title}: reviews, ratings and similar anime — AniWorth`,
    description: (title: string) =>
      `Is ${title} worth watching? Explore its story, sourced audience ratings, real reviews and similar anime on AniWorth.`,
    intro: "Introduction",
    ratings: "Audience ratings",
    reviews: "Audience reviews",
    similar: "Similar anime",
    original: "Read at the source",
    translated:
      "Machine translation of real reviews. Read the originals at their source.",
    sample:
      "Sample from the first available page, separate from the total number of ratings.",
    home: "Home",
  },
  ar: {
    title: (title: string) =>
      `${title}: آراء وتقييمات وأنميات مشابهة — AniWorth`,
    description: (title: string) =>
      `هل يستحق ${title} المشاهدة؟ اكتشف القصة وتقييمات الجمهور والآراء الموثقة وأنميات مشابهة على AniWorth.`,
    intro: "مقدمة",
    ratings: "تقييمات الجمهور",
    reviews: "آراء الجمهور",
    similar: "أنميات مشابهة",
    original: "اقرأ في المصدر",
    translated:
      "ترجمة آلية لآراء حقيقية. يمكنك قراءة النصوص الأصلية في المصدر.",
    sample: "عينة من أول صفحة متاحة، منفصلة عن إجمالي عدد التقييمات.",
    home: "الرئيسية",
  },
};
export async function animeSEO(
  key: string,
  language: ContentLanguage,
  origin: string,
) {
  const snapshot = await animeSnapshot(key);
  const content = await localizedContent(
    snapshot.anime,
    snapshot.reviews.items,
    language,
    true,
  );
  const page = renderAnimeSEO(
    snapshot,
    content,
    origin,
    await canonicalPathFor(snapshot.anime),
  );
  if (page.indexable)
    await rememberAnime(snapshot.anime, [language], content.translatedAt);
  return page;
}
export function renderAnimeSEO(
  snapshot: Snapshot,
  content: LocalizedContent,
  origin: string,
  publicPath = publicAnimePath(snapshot.anime),
) {
  const { anime, reviews, stats } = snapshot;
  const language = content.language,
    c = copy[language],
    e = escapeHTML;
  const genres = anime.genres.filter(Boolean).slice(0, 2);
  const genrePhrase =
    genres.length === 2
      ? `${genres[0]} and ${genres[1]}`
      : (genres[0] || "story-driven");
  const formatPhrase =
    anime.format === "MOVIE"
      ? "anime movie"
      : anime.format === "TV" || anime.format === "TV_SHORT"
        ? "anime series"
        : "anime";
  const localFormat = {
    fr: anime.format === "MOVIE" ? "film anime" : "anime",
    en: formatPhrase,
    ar: anime.format === "MOVIE" ? "فيلم أنمي" : "أنمي",
  }[language];
  const seoTitle = {
    en: `${content.title}: ${genrePhrase} ${formatPhrase} review — AniWorth`,
    fr: `${content.title} : avis, notes et ${localFormat} — AniWorth`,
    ar: `${content.title}: مراجعة وتقييمات ${localFormat} — AniWorth`,
  }[language];
  const seoDescription = {
    en: `Should you watch ${content.title}? Explore its ${genrePhrase.toLowerCase()} story, audience ratings, sourced anime reviews and similar titles before you decide.`,
    fr: `Faut-il regarder ${content.title} ? Consultez son histoire, les notes du public, des avis sourcés et des anime similaires avant de choisir.`,
    ar: `هل يستحق ${content.title} المشاهدة؟ اكتشف القصة وتقييمات الجمهور وآراء موثقة واقتراحات أنمي مشابهة قبل الاختيار.`,
  }[language];
  const path = publicPath,
    canonical = languageURL(origin, path, language);
  const indexable =
    content.status !== "unavailable" &&
    content.synopsis.trim().length >= 100 &&
    !!anime.poster;
  const translations = new Map(
    content.reviews.map((row) => [row.id, row.text]),
  );
  const rating = anime.scores.find(
    (score) => score.votes !== null && score.votes > 0,
  );
  const reviewStructuredData = balancedReviews(reviews.items)
    .slice(0, 10)
    .map((review) => ({
      "@type": "Review",
      author: { "@type": "Person", name: review.author || "Anonymous" },
      reviewBody: translations.get(review.id) || review.text || undefined,
      datePublished: review.publishedAt || undefined,
      url: review.url || undefined,
      reviewRating:
        review.rating !== null
          ? {
              "@type": "Rating",
              ratingValue: review.rating,
              bestRating: review.scale,
              worstRating: 1,
            }
          : undefined,
    }));
  const affiliate = affiliateConfig();
  const amazonLabel = affiliate.amazonTag
    ? 'Amazon <span class="affiliate-badge">Affiliate</span>'
    : "Amazon";
  const watch = `<section><h2>Where to watch &amp; buy</h2><ul><li><a href="${e(crunchyrollSearchUrl(content.title))}" target="_blank" rel="noopener noreferrer">Crunchyroll</a> - search the official catalogue. Availability varies by country.</li><li><a href="${e(amazonSearchUrl(content.title, affiliate))}" target="_blank" rel="${affiliate.amazonTag ? "sponsored nofollow noopener noreferrer" : "noopener noreferrer"}">${amazonLabel}</a> - Blu-rays, manga and merchandise.</li></ul>${affiliate.amazonTag ? "<p>As an Amazon Associate, AniWorth earns from qualifying purchases.</p>" : ""}</section>`;
  const html = `<main class="container page seo-anime" lang="${language}" dir="${language === "ar" ? "rtl" : "ltr"}"><a href="${e(languageURL(origin, "/", language))}">AniWorth</a><h1>${e(content.title)}</h1>${anime.poster ? `<img src="${e(anime.poster)}" alt="${e(anime.title)}" width="200" height="300"/>` : ""}<section><h2>${c.intro}</h2><p>${e(content.synopsis)}</p></section>${watch}<section><h2>${c.ratings}</h2>${anime.scores.map((score) => `<p>MyAnimeList${score.provider === "tenrai" ? " / Tenrai" : ""} : ${score.value}/${score.scale}${score.votes !== null ? ` · ${e(score.votes)}` : ""}</p>`).join("")}<table><tbody>${stats.distribution.map((row) => `<tr><th>${row.score}/10</th><td>${row.count}</td></tr>`).join("")}</tbody></table></section><section><h2>${c.reviews}</h2><p>${reviews.items.length} · ${c.sample}</p>${content.status === "translated" ? `<p>${c.translated}</p>` : ""}${reviews.items.map((review: Review) => `<article><h3>${e(review.author || "MyAnimeList")}</h3><p>${e(translations.get(review.id) || review.text)}</p>${review.url ? `<a href="${e(review.url)}" rel="noreferrer">${c.original}</a>` : ""}</article>`).join("")}</section><section><h2>${c.similar}</h2><ul>${snapshot.recommendations.items.map((row) => `<li><a href="${e(languageURL(origin, publicAnimePath(row.anime), language))}">${e(row.anime.title)}</a></li>`).join("")}</ul></section></main>`;
  const payload = { ...anime, publicPath: path };
  const publicKey = path.replace(/^\/anime\//, "");
  const bootstrap = {
    [`/anime/${publicKey}`]: payload,
    [`/anime/${publicKey}/reviews?page=1&sentiment=all&sort=recent`]: reviews,
    [`/anime/${publicKey}/statistics`]: stats,
    [`/anime/${publicKey}/recommendations`]: snapshot.recommendations,
    [`/anime/${publicKey}/localization?lang=${language}&page=1`]: content,
  };
  const keywords = {
    en: [
      `${content.title} review`,
      `should I watch ${content.title}`,
      `${genrePhrase} anime`,
      "anime recommendations",
      "anime audience ratings",
    ],
    fr: [
      `${content.title} avis`,
      `faut-il regarder ${content.title}`,
      `anime ${genrePhrase}`,
      "avis anime",
      "recommandation anime",
    ],
    ar: [
      `مراجعة ${content.title}`,
      `هل يستحق ${content.title} المشاهدة`,
      `أنمي ${localFormat}`,
      "تقييمات الأنمي",
      "أنميات مشابهة",
    ],
  }[language];
  const siteRoot = new URL("/", origin).href;
  const structured = {
    "@context": "https://schema.org",
    "@graph": [
      {
        "@type": "WebPage",
        "@id": canonical,
        url: canonical,
        name: seoTitle,
        description: seoDescription,
        inLanguage: language,
        keywords,
        isPartOf: { "@id": `${siteRoot}#website` },
        publisher: { "@id": `${siteRoot}#organization` },
        mainEntity: {
          "@type":
            anime.format === "MOVIE"
              ? "Movie"
              : ["TV", "TV_SHORT"].includes(anime.format)
                ? "TVSeries"
                : "CreativeWork",
          name: anime.title,
          alternateName: anime.titles,
          image: anime.poster || undefined,
          description: content.synopsis,
          sameAs: anime.url,
          genre: anime.genres,
          datePublished: anime.year ? `${anime.year}-01-01` : undefined,
          ...(rating
            ? {
                aggregateRating: {
                  "@type": "AggregateRating",
                  ratingValue: rating.value,
                  bestRating: rating.scale,
                  worstRating: 1,
                  ratingCount: rating.votes,
                },
              }
            : {}),
          ...(reviewStructuredData.length
            ? { review: reviewStructuredData }
            : {}),
        },
      },
      {
        "@type": "BreadcrumbList",
        itemListElement: [
          {
            "@type": "ListItem",
            position: 1,
            name: c.home,
            item: languageURL(origin, "/", language),
          },
          {
            "@type": "ListItem",
            position: 2,
            name: anime.title,
            item: canonical,
          },
        ],
      },
    ],
  };
  // No AggregateRating/Review rich-result claims for republished third-party ratings.
  return {
    title: seoTitle,
    description: seoDescription,
    canonical,
    indexable,
    html,
    head: `<script type="application/ld+json">${json(structured)}</script>`,
    bootstrap: `<script type="application/json" id="aniworth-data">${json(bootstrap)}</script>`,
    image: anime.poster,
    imageAlt: `${anime.title} anime poster`,
    keywords: keywords.join(", "),
  };
}
