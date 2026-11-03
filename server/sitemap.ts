import { env } from "./config.js";
import { seoEntries } from "./seo-index.js";
import { publicAnimePath } from "../src/shared/slug.js";
import { guides } from "../src/shared/guides.js";
import { aniwaPosts } from "../src/shared/aniwa.js";
import {
  rivalPairs,
  universeEntries,
  type UniverseEntry,
} from "./anime-universe.js";

/**
 * Crawler surfaces. Three focused sitemaps are exposed through a sitemap index
 * so Search Console reports coverage per page family instead of one opaque
 * file, and so each family can grow independently.
 */

const BASE = env.PUBLIC_URL.replace(/\/+$/, "");
const MAX_URLS = 20000;

const xml = (value: string) =>
  value.replace(
    /[<>&"']/g,
    (character) =>
      ({
        "<": "&lt;",
        ">": "&gt;",
        "&": "&amp;",
        '"': "&quot;",
        "'": "&apos;",
      })[character]!,
  );

type SitemapURL = {
  loc: string;
  lastmod?: string;
  changefreq?: string;
  priority?: string;
  alternates?: Array<{ language: string; href: string }>;
};

function urlset(urls: SitemapURL[]) {
  const body = urls
    .slice(0, MAX_URLS)
    .map(
      (url) =>
        `<url><loc>${xml(url.loc)}</loc>${
          url.lastmod ? `<lastmod>${xml(url.lastmod)}</lastmod>` : ""
        }${url.changefreq ? `<changefreq>${url.changefreq}</changefreq>` : ""}${
          url.priority ? `<priority>${url.priority}</priority>` : ""
        }${(url.alternates || [])
          .map(
            (alternate) =>
              `<xhtml:link rel="alternate" hreflang="${xml(
                alternate.language,
              )}" href="${xml(alternate.href)}"/>`,
          )
          .join("")}</url>`,
    )
    .join("");
  return `<?xml version="1.0" encoding="UTF-8"?><urlset xmlns="http://www.sitemaps.org/schemas/sitemap/0.9" xmlns:xhtml="http://www.w3.org/1999/xhtml">${body}</urlset>`;
}

function englishOnly(loc: string): SitemapURL {
  return {
    loc,
    alternates: [
      { language: "en", href: loc },
      { language: "x-default", href: loc },
    ],
  };
}

function animePath(entry: {
  id: string;
  title: string;
  slug?: string;
  malId?: number;
}) {
  return entry.slug
    ? `/anime/${entry.slug}`
    : publicAnimePath({
        id: entry.id,
        title: entry.title,
        malId: entry.malId,
      });
}

/** The stable provider/mal identity carried by an anime URL suffix. */
function identityOf(path: string) {
  const match = /-([ak]?[1-9]\d{0,8})$/.exec(path);
  return match ? match[1]! : path;
}

async function animeURLs(): Promise<SitemapURL[]> {
  const [universe, remembered] = await Promise.all([
    universeEntries(),
    seoEntries(),
  ]);
  const urls = new Map<string, SitemapURL>();
  for (const entry of universe) {
    urls.set(identityOf(entry.path), englishOnly(`${BASE}${entry.path}`));
  }
  // A resolved catalogue title takes precedence over the discovery title.
  // Different titles for the same provider identity must not create duplicates.
  for (const entry of remembered) {
    const path = animePath(entry);
    urls.set(identityOf(path), {
      ...englishOnly(`${BASE}${path}`),
      lastmod: entry.updatedAt,
    });
  }
  return [...urls.values()];
}

/**
 * Comparison pages are generated from the same catalogue index: two popular
 * titles that share at least two genres. This keeps the sitemap honest (every
 * URL resolves to a real page) and scales with the catalogue instead of needing
 * hand-written matchups.
 */
async function compareURLs(): Promise<SitemapURL[]> {
  const universe: UniverseEntry[] = await universeEntries();
  if (universe.length < 2) return [];
  const pairs = rivalPairs(universe, { titles: 80, rivalsPerTitle: 2 });
  // A comparison URL is built from the canonical slug of each anime. When the
  // SEO index already recorded one, use it: the page itself would otherwise
  // 301 the sitemap URL to that canonical slug.
  const canonical = new Map<string, string>();
  for (const row of await seoEntries())
    if (row.slug) canonical.set(identityOf(`/anime/${row.slug}`), row.slug);
  const slugOf = (entry: UniverseEntry) =>
    canonical.get(identityOf(entry.path)) ||
    entry.path.slice("/anime/".length);
  return pairs.map((pair) =>
    englishOnly(
      `${BASE}/compare/${slugOf(pair.a)}-vs-${slugOf(pair.b)}`,
    ),
  );
}

export async function sitemapPagesXml() {
  const latestGuide = guides.reduce(
    (latest, guide) => (guide.updated > latest ? guide.updated : latest),
    "",
  );
  const latestPost = aniwaPosts.reduce(
    (latest, post) => (post.published > latest ? post.published : latest),
    "",
  );
  const pages: SitemapURL[] = [
    { path: "/", priority: "1.0" },
    { path: "/discover", priority: "0.9" },
    { path: "/compare", priority: "0.8" },
    { path: "/methodology", priority: "0.7" },
    { path: "/guides", lastmod: latestGuide, priority: "0.7" },
    { path: "/pulse", lastmod: latestPost, priority: "0.6" },
    { path: "/about", priority: "0.4" },
    { path: "/sources", priority: "0.4" },
    { path: "/contact", priority: "0.3" },
  ].map(({ path, lastmod, priority }) => ({
    ...englishOnly(`${BASE}${path}`),
    lastmod,
    priority,
  }));
  const editorial: SitemapURL[] = [
    ...guides.map((guide) => ({
      ...englishOnly(`${BASE}/guides/${guide.slug}`),
      lastmod: guide.updated,
      priority: "0.6",
    })),
    ...aniwaPosts.map((post) => ({
      ...englishOnly(`${BASE}/pulse/${post.slug}`),
      lastmod: post.published,
      priority: "0.5",
    })),
  ];
  return urlset([...pages, ...editorial]);
}

export async function sitemapAnimeXml() {
  return urlset(await animeURLs());
}

export async function sitemapCompareXml() {
  return urlset(await compareURLs());
}

export async function sitemapIndexXml() {
  const files = [
    `${BASE}/sitemap-pages.xml`,
    `${BASE}/sitemap-anime.xml`,
    `${BASE}/sitemap-compare.xml`,
  ];
  return `<?xml version="1.0" encoding="UTF-8"?><sitemapindex xmlns="http://www.sitemaps.org/schemas/sitemap/0.9">${files
    .map((loc) => `<sitemap><loc>${xml(loc)}</loc></sitemap>`)
    .join("")}</sitemapindex>`;
}

/** Counts for the public methodology page and for operational logs. */
export async function sitemapCounts() {
  const [anime, compare] = await Promise.all([animeURLs(), compareURLs()]);
  return { anime: anime.length, compare: compare.length };
}
