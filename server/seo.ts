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
import { watchPlatforms } from "../src/shared/watch-availability.js";
import type { Anime, Review } from "../src/shared/types.js";
import type {
  ContentLanguage,
  LocalizedContent,
} from "../src/shared/localization.js";
import { balancedReviews } from "../src/shared/review-filter.js";
import type { CommunityAnalysis, CommunityClaim } from "../src/shared/community-analysis.js";
import { readCachedCommunityAnalysis } from "./community-analysis-cache.js";
import { readCachedAnimeTheme } from "./anime-theme.js";
import { animeThemeCSSVariables, animeThemeResponseSchema, type AnimeThemeResponse } from "../src/shared/anime-theme.js";
import { verdictFor, type AnimeVerdict } from "./anime-verdict.js";
import {
  calculateTimeInvestment,
  formatLabel,
  formatMinutes,
} from "../src/shared/time-investment.js";

export const escapeHTML = (value: unknown) =>
  String(value ?? "").replace(
    /[<>&"']/g,
    (c) =>
      ({ "<": "&lt;", ">": "&gt;", "&": "&amp;", '"': "&quot;", "'": "&#39;" })[
        c
      ]!,
  );
const json = (value: unknown) => JSON.stringify(value).replace(/</g, "\\u003c");
/** Truncates on a word boundary so meta descriptions never end mid-word. */
const clip = (text: string, max: number) => {
  if (text.length <= max) return text;
  const cut = text.slice(0, max - 1);
  const boundary = cut.lastIndexOf(" ");
  return `${(boundary > max * 0.6 ? cut.slice(0, boundary) : cut).trimEnd()}…`;
};

/** Escape and render a validated report for readers without JavaScript. */
function renderCommunityAnalysis(report: CommunityAnalysis, origin: string) {
  const e = escapeHTML;
  const evidence = new Map(report.evidence.map((review) => [review.id, review]));
  const claim = (row: CommunityClaim) => `<p>${e(row.text)}</p><details><summary>Review evidence</summary><ul>${row.citations.map((citation) => {
    const review = evidence.get(citation.reviewId);
    return `<li><blockquote>${e(citation.quote)}</blockquote>${review?.url ? `<a href="${e(review.url)}" rel="noopener noreferrer" target="_blank">${e(review.author || review.provider)}: read the original</a>` : `<span>${e(review?.author || review?.provider || "Source review")}</span>`}</li>`;
  }).join("")}</ul></details>`;
  const list = (rows: CommunityClaim[], heading: string, empty: string) => `<section><h3>${heading}</h3>${rows.length ? `<ul>${rows.map((row) => `<li>${claim(row)}</li>`).join("")}</ul>` : `<p>${empty}</p>`}</section>`;
  const comparison = report.comparison;
  return `<section id="community-consensus" lang="en" dir="ltr" aria-labelledby="community-consensus-title"><h2 id="community-consensus-title">The community consensus</h2><p>AI assisted analysis of ${report.scope.analyzed} selected reviews. This sample does not represent the whole community or the total number of ratings.</p>${claim(report.consensus)}${list(report.loved, "What the community loved", "The available reviews do not support specific strengths.")}${list(report.shortcomings, "Where it falls short", "The available reviews do not support specific shortcomings.")}${report.forWhom ? `<section><h3>Who is this for?</h3>${claim(report.forWhom)}</section>` : ""}${report.skipIf ? `<section><h3>Skip this if…</h3>${claim(report.skipIf)}</section>` : ""}${comparison ? `<section><h3>If you liked <a href="${e(new URL(comparison.path, origin).href)}">${e(comparison.title)}</a></h3>${claim(comparison.argument)}<p>Shared catalogue genres: ${e(comparison.sharedGenres.join(", "))}.</p></section>` : ""}<p>Prepared <time datetime="${e(report.generatedAt)}">${e(report.generatedAt.slice(0, 10))}</time>.</p></section>`;
}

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
  _language: ContentLanguage,
) => {
  const url = new URL(path, origin);
  url.searchParams.delete("lang");
  return url.href;
};
const copy = {
  fr: {
    title: (title: string) =>
      `${title} : avis, notes et anime similaires | AniWorth`,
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
    verdict: "Verdict",
    worthScore: "Score Worth It",
    basedOn: (count: number) =>
      `Fondé sur ${count} avis exploitables. C’est une estimation ancrée dans les avis, pas un verdict universel.`,
    worthQ: (title: string) => `Faut-il regarder ${title} ?`,
    endingQ: (title: string) => `${title} a-t-il une fin satisfaisante ?`,
    hookQ: (title: string) => `Quand ${title} devient-il bon ?`,
    timeQ: (title: string) => `Combien de temps faut-il pour regarder ${title} ?`,
    notVerified: "Non vérifié par un nombre suffisant d’avis sourcés.",
    faq: "Questions fréquentes",
    criteriaHeading: "Critères évalués",
  },
  en: {
    title: (title: string) =>
      `${title}: reviews, ratings and similar anime | AniWorth`,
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
    verdict: "Verdict",
    worthScore: "Worth It score",
    basedOn: (count: number) =>
      `Based on ${count} usable reviews. This is a review-grounded estimate, not a universal verdict.`,
    worthQ: (title: string) => `Is ${title} worth watching?`,
    endingQ: (title: string) => `Does ${title} have a satisfying ending?`,
    hookQ: (title: string) => `When does ${title} get good?`,
    timeQ: (title: string) => `How long does it take to watch ${title}?`,
    notVerified: "Not verified by enough sourced reviews.",
    faq: "Questions people ask",
    criteriaHeading: "Criteria assessed",
  },
  ar: {
    title: (title: string) =>
      `${title}: آراء وتقييمات وأنميات مشابهة | AniWorth`,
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
    verdict: "الحكم",
    worthScore: "درجة Worth It",
    basedOn: (count: number) =>
      `بناءً على ${count} مراجعة قابلة للاستخدام. هذا تقدير مبني على المراجعات وليس حكمًا نهائيًا.`,
    worthQ: (title: string) => `هل يستحق ${title} المشاهدة؟`,
    endingQ: (title: string) => `هل لدى ${title} نهاية مُرضية؟`,
    hookQ: (title: string) => `متى يصبح ${title} جيدًا؟`,
    timeQ: (title: string) => `كم من الوقت يستغرق مشاهدة ${title}؟`,
    notVerified: "غير مُوثّق بعدد كافٍ من المراجعات المصدرية.",
    faq: "أسئلة يطرحها الناس",
    criteriaHeading: "المعايير المُقيَّمة",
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
  const verdict = await verdictFor(key, snapshot.anime, snapshot.reviews.items, {
    sourceFailed: snapshot.reviews.warnings.length > 0,
    allowAI: true,
  });
  const page = renderAnimeSEO(
    snapshot,
    content,
    origin,
    await canonicalPathFor(snapshot.anime),
    await readCachedCommunityAnalysis(snapshot.anime),
    await readCachedAnimeTheme(snapshot.anime),
    verdict,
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
  communityAnalysis: CommunityAnalysis | null = null,
  theme: AnimeThemeResponse | null = null,
  verdict: AnimeVerdict | null = null,
) {
  const { anime, reviews, stats } = snapshot;
  const language = content.language,
    c = copy[language],
    e = escapeHTML;
  const themeResult = animeThemeResponseSchema.safeParse(theme);
  const publicTheme = themeResult.success && themeResult.data.poster === anime.poster
    ? themeResult.data
    : null;
  const themeStyle = publicTheme
    ? ` style="${e(Object.entries(animeThemeCSSVariables(publicTheme.palette))
      .map(([key, value]) => `${key}:${value}`).join(";") + ";background-color:var(--anime-background);color:var(--anime-text)")}"`
    : "";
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
  const publicReport = communityAnalysis?.animeId === anime.id ? communityAnalysis : null;
  const englishReport = language === "en" ? publicReport : null;
  const worthScore = verdict?.worth.score ?? null;
  const verdictLabel = verdict?.worth.verdict.label ?? null;
  const worthExplanation = verdict?.worth.verdict.explanation ?? null;
  const seoTitle =
    englishReport?.seo.title ||
    (verdict
      ? {
          en:
            worthScore !== null
              ? `Is ${content.title} worth watching? ${verdictLabel} (${Math.round(worthScore)}/100) | AniWorth`
              : `Is ${content.title} worth watching? Honest verdict and reviews | AniWorth`,
          fr:
            worthScore !== null
              ? `Faut-il regarder ${content.title} ? ${verdictLabel} (${Math.round(worthScore)}/100) | AniWorth`
              : `Faut-il regarder ${content.title} ? Avis et verdict honnête | AniWorth`,
          ar:
            worthScore !== null
              ? `هل يستحق ${content.title} المشاهدة؟ ${verdictLabel} (${Math.round(worthScore)}/100) | AniWorth`
              : `هل يستحق ${content.title} المشاهدة؟ مراجعات وحكم صادق | AniWorth`,
        }[language]
      : {
          en: `${content.title}: ${genrePhrase} ${formatPhrase} review | AniWorth`,
          fr: `${content.title} : avis, notes et ${localFormat} | AniWorth`,
          ar: `${content.title}: مراجعة وتقييمات ${localFormat} | AniWorth`,
        }[language]);
  const seoDescription =
    englishReport?.seo.description ||
    (language === "en" && verdict && worthExplanation
      ? clip(`${verdictLabel}. ${worthExplanation}`, 160)
      : {
          en: `Should you watch ${content.title}? Explore its ${genrePhrase.toLowerCase()} story, audience ratings, sourced anime reviews and similar titles before you decide.`,
          fr: `Faut-il regarder ${content.title} ? Consultez son histoire, les notes du public, des avis sourcés et des anime similaires avant de choisir.`,
          ar: `هل يستحق ${content.title} المشاهدة؟ اكتشف القصة وتقييمات الجمهور وآراء موثقة واقتراحات أنمي مشابهة قبل الاختيار.`,
        }[language]);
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
  const investment = verdict ? calculateTimeInvestment(anime) : null;
  const films =
    investment && investment.featureFilms !== null
      ? ` (${investment.featureFilms} two-hour films)`
      : "";
  const timeAnswer = investment
    ? investment.totalMinutes !== null
      ? `About ${formatMinutes(investment.totalMinutes)}${films}.${
          investment.checkpointMinutes !== null
            ? ` A trial of three episodes is ${formatMinutes(investment.checkpointMinutes)}.`
            : ""
        }${investment.minutesEstimate ? ` Estimated from a typical ${formatLabel(investment.format)} length.` : ""}`
      : investment.episodes
        ? `${investment.episodes} episodes; the per-episode runtime is not supplied by the source.`
        : "Runtime is not supplied by the source."
    : "";
  const endingAnswer =
    verdict && verdict.decision.ending.kind !== "UNVERIFIED"
      ? `${verdict.decision.ending.label}. ${verdict.decision.ending.evidenceCount} usable, spoiler-safe reviews support this.`
      : anime.status === "FINISHED"
        ? "The catalogue lists the run as complete, but a satisfying ending is not yet verified by enough usable reviews."
        : c.notVerified;
  const hookAnswer =
    verdict && verdict.decision.hook.kind !== "UNVERIFIED"
      ? `${verdict.decision.hook.label}. ${verdict.decision.hook.evidenceCount} usable reviews support this.`
      : c.notVerified;
  const worthAnswer = verdict
    ? worthScore !== null
      ? `${verdictLabel} (${Math.round(worthScore)}/100). ${worthExplanation}`
      : `${verdictLabel}. ${worthExplanation}`
    : "";
  const faq =
    verdict === null
      ? []
      : [
          { question: c.worthQ(content.title), answer: worthAnswer },
          { question: c.endingQ(content.title), answer: endingAnswer },
          { question: c.hookQ(content.title), answer: hookAnswer },
          { question: c.timeQ(content.title), answer: timeAnswer },
        ];
  const criteriaRows = verdict
    ? verdict.evaluation.criteria.map(
        (criterion) =>
          `<li><strong>${e(criterion.shortLabel)}</strong>: ${
            criterion.score === null
              ? e(c.notVerified)
              : `${criterion.score.toFixed(0)}/10`
          }</li>`,
      )
    : [];
  const verdictSection =
    verdict === null
      ? ""
      : `<section class="seo-verdict" aria-labelledby="seo-verdict-title"><h2 id="seo-verdict-title">${c.verdict}: ${e(
          verdictLabel || "",
        )}</h2>${
          worthScore !== null
            ? `<p class="seo-worth-score"><strong>${c.worthScore}: ${Math.round(
                worthScore,
              )}/100</strong></p>`
            : `<p class="seo-worth-score"><strong>${e(c.notVerified)}</strong></p>`
        }<p>${e(worthExplanation || "")}</p><p>${e(
          c.basedOn(verdict.evaluation.usableReviews),
        )}</p><p>Signal coverage: ${Math.round(
          verdict.worth.coverage,
        )}%.</p><h3>${c.criteriaHeading}</h3><ul>${criteriaRows.join(
          "",
        )}</ul></section>`;
  const faqSection =
    faq.length === 0
      ? ""
      : `<section class="seo-faq" aria-labelledby="seo-faq-title"><h2 id="seo-faq-title">${c.faq}</h2>${faq
          .map(
            (entry) =>
              `<h3>${e(entry.question)}</h3><p>${e(entry.answer)}</p>`,
          )
          .join("")}</section>`;
  const currentSlug = path.replace(/^\/anime\//, "");
  const similarSection = `<section><h2>${c.similar}</h2><ul>${snapshot.recommendations.items
    .map((row) => {
      const relatedSlug = publicAnimePath(row.anime).replace(/^\/anime\//, "");
      return `<li><a href="${e(
        languageURL(origin, publicAnimePath(row.anime), language),
      )}">${e(row.anime.title)}</a> · <a href="${e(
        new URL(
          `/compare/${encodeURIComponent(currentSlug)}-vs-${encodeURIComponent(
            relatedSlug,
          )}`,
          origin,
        ).href,
      )}">compare</a></li>`;
    })
    .join("")}</ul></section>`;
  const watch = `<section><h2>Where to watch</h2><ul>${watchPlatforms
    .map(
      (platform) =>
        `<li><a href="${e(platform.searchUrl(content.title))}" target="_blank" rel="noopener noreferrer">${e(platform.name)}</a> - search the official catalogue. Availability varies by country.</li>`,
    )
    .join("")}</ul></section>`;
  const html = `<main class="container page seo-anime"${themeStyle} lang="${language}" dir="${language === "ar" ? "rtl" : "ltr"}"><a href="${e(languageURL(origin, "/", language))}">AniWorth</a>${
    verdict
      ? `<h1>${e(c.worthQ(content.title))}</h1><p class="seo-anime-title">${e(
          content.title,
        )}</p>`
      : `<h1>${e(content.title)}</h1>`
  }${anime.poster ? `<img src="${e(anime.poster)}" alt="${e(anime.title)}" width="200" height="300"/>` : ""}${verdictSection}${faqSection}<section><h2>${c.intro}</h2><p>${e(content.synopsis)}</p></section>${watch}${publicReport ? renderCommunityAnalysis(publicReport, origin) : ""}<section><h2>${c.ratings}</h2>${anime.scores.map((score) => `<p>MyAnimeList${score.provider === "tenrai" ? " / Tenrai" : ""} : ${score.value}/${score.scale}${score.votes !== null ? ` · ${e(score.votes)}` : ""}</p>`).join("")}<table><tbody>${stats.distribution.map((row) => `<tr><th>${row.score}/10</th><td>${row.count}</td></tr>`).join("")}</tbody></table></section><section><h2>${c.reviews}</h2><p>${reviews.items.length} · ${c.sample}</p>${content.status === "translated" ? `<p>${c.translated}</p>` : ""}${reviews.items.map((review: Review) => `<article><h3>${e(review.author || "MyAnimeList")}</h3><p>${e(translations.get(review.id) || review.text)}</p>${review.url ? `<a href="${e(review.url)}" rel="noreferrer">${c.original}</a>` : ""}</article>`).join("")}</section>${similarSection}</main>`;
  const payload = { ...anime, publicPath: path };
  const publicKey = path.replace(/^\/anime\//, "");
  const bootstrap = {
    [`/anime/${publicKey}`]: payload,
    ...(verdict ? {
      [`/anime/${encodeURIComponent(publicKey)}/evaluation`]: {
        ...verdict.evaluation,
        worth: verdict.worth,
        decision: verdict.decision,
      },
    } : {}),
    [`/anime/${publicKey}/reviews?page=1&sentiment=all&sort=recent`]: reviews,
    [`/anime/${publicKey}/statistics`]: stats,
    [`/anime/${publicKey}/recommendations`]: snapshot.recommendations,
    [`/anime/${publicKey}/community-analysis`]: {
      status: publicReport ? "ready" : "not_prepared",
      report: publicReport,
    },
    ...(publicTheme ? { [`/anime/${publicKey}/theme`]: publicTheme } : {}),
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
      ...(faq.length
        ? [
            {
              "@type": "FAQPage",
              "@id": `${canonical}#faq`,
              mainEntity: faq.map((entry) => ({
                "@type": "Question",
                name: entry.question,
                acceptedAnswer: { "@type": "Answer", text: entry.answer },
              })),
            },
          ]
        : []),
      ...(englishReport ? [{
        "@type": "Article",
        "@id": `${canonical}#community-consensus`,
        headline: englishReport.seo.title,
        description: englishReport.seo.description,
        inLanguage: "en",
        datePublished: englishReport.generatedAt,
        author: { "@type": "Organization", name: "AniWorth" },
        publisher: { "@id": `${siteRoot}#organization` },
        mainEntityOfPage: { "@id": canonical },
        image: anime.poster || undefined,
        articleBody: [englishReport.consensus, ...englishReport.loved,
          ...englishReport.shortcomings, englishReport.forWhom,
          englishReport.skipIf, englishReport.comparison?.argument]
          .filter((row): row is CommunityClaim => !!row)
          .map((row) => row.text).join("\n\n"),
      }] : []),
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
