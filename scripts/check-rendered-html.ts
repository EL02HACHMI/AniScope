import { strict as assert } from "node:assert";
Object.assign(process.env, {
  NODE_ENV: "test",
  AUTH_ENABLED: "false",
  CATALOG_ONLY: "true",
  DATABASE_URL: "",
  PUBLIC_URL: "https://aniworth.example.invalid",
  CORS_ORIGIN: "https://aniworth.example.invalid",
  AI_PROVIDER: "disabled",
  TRANSLATION_ENABLED: "false",
  ANILIST_ENABLED: "false",
  MAL_ENABLED: "false",
  JIKAN_ENABLED: "false",
  KITSU_ENABLED: "false",
});
// All provider methods are fixtures; any accidental HTTP request is a test failure.
globalThis.fetch = async () => {
  throw new Error("Unexpected network request in offline HTML check");
};
const { providers } = await import("../server/catalog.js");
const { AppError } = await import("../server/lib.js");
const provider = providers.find((row) => row.name === "tenrai")!;
const anime = {
  id: "tenrai:99999991",
  malId: 99999991,
  title: "TEST FIXTURE — server HTML",
  titles: ["TEST FIXTURE — server HTML"],
  poster: "https://example.invalid/poster.jpg",
  banner: null,
  synopsis:
    "TEST FIXTURE — This server-rendered synopsis must be readable before JavaScript. ".repeat(
      4,
    ),
  genres: ["Action"],
  year: 2026,
  format: "TV",
  status: "FINISHED",
  scores: [
    {
      provider: "tenrai" as const,
      value: 8,
      scale: 10,
      votes: 70,
      url: "https://myanimelist.net/anime/99999991",
    },
  ],
  popularity: 1,
  url: "https://myanimelist.net/anime/99999991",
  updatedAt: new Date().toISOString(),
  distribution: [],
};
provider.detail = async (id) => {
  if (id !== 99999991) throw new AppError(404, "TEST FIXTURE not found");
  return anime;
};
provider.reviews = async () => ({
  items: [
    {
      id: "tenrai:99999992",
      externalId: "99999992",
      provider: "tenrai",
      animeId: anime.id,
      author: "TEST FIXTURE AUTHOR",
      rating: 8,
      scale: 10,
      publishedAt: "2026-10-16T00:00:00Z",
      collectedAt: new Date().toISOString(),
      url: "https://myanimelist.net/reviews.php?id=99999992",
      text: "TEST FIXTURE — This real-shaped review is visible in server HTML without JavaScript.",
      sentiment: "positive",
      sentimentOrigin: "source",
      sourceLabel: "Recommended",
    },
  ],
  hasNextPage: false,
});
provider.distribution = async () => [{ score: 8, count: 70 }];
provider.recommendations = async () =>
  Array.from({ length: 6 }, (_, i) => ({
    ...anime,
    id: `tenrai:${99999980 + i}`,
  }));
const { app } = await import("../server/index.js");
try {
  const redirect = await app.inject({
    url: "/anime/tenrai:99999991",
    headers: { accept: "text/html" },
  });
  assert.equal(redirect.statusCode, 301);
  assert.equal(redirect.headers.location, "/anime/test-fixture-server-html-99999991");
  const wrongSlug = await app.inject({ url: "/anime/wrong-name-99999991", headers: { accept: "text/html" } });
  assert.equal(wrongSlug.statusCode, 301);
  assert.equal(wrongSlug.headers.location, redirect.headers.location);
  const page = await app.inject({ url: redirect.headers.location!, headers: { accept: "text/html" } });
  assert.equal(page.statusCode, 200);
  assert.equal(page.headers["content-language"], "en");
  assert(page.body.includes(anime.synopsis));
  assert(page.body.includes("This real-shaped review is visible"));
  assert(page.body.includes('id="aniworth-data"'));
  assert(page.body.includes('"@type":"TVSeries"'));
  assert(
    page.body.includes(
      'rel="canonical" href="https://aniworth.example.invalid/anime/test-fixture-server-html-99999991"',
    ),
  );
  assert(!page.body.includes('name="robots" content="noindex'));
  assert(!page.body.includes("AI_API_KEY"));
  const englishPage = await app.inject({
    url: `${redirect.headers.location}?lang=en`,
    headers: { accept: "text/html" },
  });
  assert.equal(englishPage.statusCode, 200);
  assert.equal(englishPage.headers["content-language"], "en");
  assert(englishPage.body.includes('<html lang="en" dir="ltr">'));
  assert(
    englishPage.body.includes(
      'rel="canonical" href="https://aniworth.example.invalid/anime/test-fixture-server-html-99999991"',
    ),
  );

  console.log(
    "PASS server-rendered anime, source review, canonical, English document language, JSON-LD and client bootstrap",
  );
  const legacyArabicPage = await app.inject({
    url: `${redirect.headers.location}?lang=ar`,
    headers: { accept: "text/html" },
  });
  assert.equal(legacyArabicPage.statusCode, 200);
  assert.equal(legacyArabicPage.headers["content-language"], "en");
  assert(legacyArabicPage.body.includes('<html lang="en" dir="ltr">'));
  assert(!legacyArabicPage.body.includes('dir="rtl"'));
  console.log("PASS legacy Arabic anime URLs render English without RTL");
  const absent = await app.inject({
    url: "/anime/tenrai:99999993?lang=en",
    headers: { accept: "text/html" },
  });
  assert.equal(absent.statusCode, 404);
  assert.equal(absent.headers["x-robots-tag"], "noindex");
  console.log("PASS missing anime is a true HTTP 404");
  for (const path of [
    "/api/v1/watchlist",
    "/api/v1/discover/community",
  ])
    assert.equal((await app.inject(path)).statusCode, 410);
  console.log(
    "PASS favourites/community remain retired; Premium accounts are separately configured",
  );
  assert.equal((await app.inject("/api/v1/auth/me")).statusCode, 503);
  for (const path of [
    "/premium",
    "/support",
    "/account",
    "/affiliate-disclosure",
  ]) {
    const response = await app.inject({
      url: path,
      headers: { accept: "text/html" },
    });
    assert.equal(response.statusCode, 301, path);
    assert.equal(response.headers.location, "/", path);
  }
  for (const path of [
    "/",
    "/discover",
    "/guides",
    "/guides/anime-like-frieren",
    "/guides/100-best-anime-of-all-time",
    "/guides/is-naruto-worth-watching",
    "/guides/the-boxer-anime-worth-watching",
    "/pulse",
    "/pulse/naruto-x-ninku-crossover-explained",
    "/pulse/dr-stone-terraforming-what-comes-next",
    "/pulse/the-boxer-anime-adaptation-what-to-expect",
    "/pulse/are-overpowered-anime-protagonists-boring",
    "/contact",
    "/api/docs/json",
    "/sitemap.xml",
    "/robots.txt",
    "/health/ready",
  ]) {
    const response = await app.inject({
      url: path,
      headers: { accept: "text/html" },
    });
    assert.equal(response.statusCode, 200, path);
  }
  const editorialPaths = [
    "/guides",
    "/guides/100-best-anime-of-all-time",
    "/guides/is-naruto-worth-watching",
    "/guides/the-boxer-anime-worth-watching",
    "/pulse",
    "/pulse/naruto-x-ninku-crossover-explained",
    "/pulse/dr-stone-terraforming-what-comes-next",
    "/pulse/the-boxer-anime-adaptation-what-to-expect",
    "/pulse/are-overpowered-anime-protagonists-boring",
  ];
  for (const path of editorialPaths) {
    const response = await app.inject({
      url: path,
      headers: { accept: "text/html" },
    });
    assert.equal(response.statusCode, 200, path);
    assert.equal(response.headers["content-language"], "en", path);
    assert(
      response.body.includes('<html lang="en" dir="ltr">'),
      `${path} should declare English document language`,
    );
    const expected = `https://aniworth.example.invalid${path}`;
    assert(
      response.body.includes(
        `<link rel="canonical" href="${expected}"/>`,
      ),
      `${path} canonical`,
    );
    assert(
      response.body.includes(
        `<link rel="alternate" hreflang="en" href="${expected}"/>`,
      ),
      `${path} hreflang en`,
    );
    assert(
      response.body.includes(
        `<link rel="alternate" hreflang="x-default" href="${expected}"/>`,
      ),
      `${path} hreflang x-default`,
    );
    assert(
      !response.body.includes('hreflang="fr"'),
      `${path} should not advertise a French editorial variant`,
    );
  }
  const guideIndex = await app.inject({
    url: "/guides",
    headers: { accept: "text/html" },
  });
  assert.match(guideIndex.body, /class="guides-world"/);
  assert.match(guideIndex.body, /class="guides-poster-list"/);
  assert.match(
    guideIndex.body,
    /href="\/guides\/anime-like-attack-on-titan"/,
  );
  assert.match(guideIndex.body, /class="guides-poster-art"/);
  assert.match(
    guideIndex.body,
    /\/guides\/backgrounds\/anime-like-attack-on-titan\.svg/,
  );
  const guide = await app.inject({
    url: "/guides/anime-like-frieren",
    headers: { accept: "text/html" },
  });
  assert.match(guide.body, /class="guide-hero"/);
  assert.match(guide.body, /\/guides\/anime-like-frieren\.svg/);
  const hundredGuide = await app.inject({
    url: "/guides/100-best-anime-of-all-time",
    headers: { accept: "text/html" },
  });
  assert.match(hundredGuide.body, /class="guide-toc"/);
  assert.match(hundredGuide.body, /class="guide-jumps"/);
  assert.match(hundredGuide.body, /class="guide-sources"/);
  assert.equal(
    (hundredGuide.body.match(/class="guide-pick(?: |")/g) ?? []).length,
    100,
  );
  assert.equal(
    (hundredGuide.body.match(/class="guide-pick-rank"/g) ?? []).length,
    100,
  );
  const boxerGuide = await app.inject({
    url: "/guides/the-boxer-anime-worth-watching",
    headers: { accept: "text/html" },
  });
  assert(
    boxerGuide.body.includes("There is no Boxer anime to watch yet."),
    "The Boxer guide must state that no anime has been released",
  );
  const pulseIndex = await app.inject({
    url: "/pulse",
    headers: { accept: "text/html" },
  });
  assert.equal(
    (pulseIndex.body.match(/class="aniwa-card"/g) ?? []).length,
    24,
  );
  assert(pulseIndex.body.includes("/social/aniworth-pulse.jpg"));
  assert(pulseIndex.body.includes("Naruto x Ninku"));
  const pulseArticle = await app.inject({
    url: "/pulse/naruto-x-ninku-crossover-explained",
    headers: { accept: "text/html" },
  });
  assert.match(pulseArticle.body, /class="aniwa-context"/);
  assert.match(pulseArticle.body, /class="aniwa-section"/);
  const home = await app.inject({
    url: "/",
    headers: { accept: "text/html" },
  });
  assert.match(home.body, /class="search-screen"/);
  assert.match(home.body, /id="home-fallback-search"/);
  assert(!home.body.includes('id="home-method"'));
  assert(!home.body.includes('id="home-start"'));
  assert(!home.body.includes('id="home-guides"'));
  assert(!home.body.includes('id="home-pulse"'));
  assert(
    home.body.includes(
      'rel="canonical" href="https://aniworth.example.invalid/"',
    ),
  );
  assert(home.body.includes('"@type":"WebSite"'));
  const sitemap = await app.inject("/sitemap.xml");
  for (const path of ["/guides/anime-like-frieren", "/contact"])
    assert.match(sitemap.body, new RegExp(path.replace(/\//g, "\\/")));
  const locations = [...sitemap.body.matchAll(/<loc>([^<]+)<\/loc>/g)].map(
    (match) => match[1],
  );
  for (const path of editorialPaths) {
    const expected = `https://aniworth.example.invalid${path}`;
    assert.equal(
      locations.filter((location) => location === expected).length,
      1,
      `${path} should appear once in the sitemap`,
    );
    assert(
      !locations.some((location) => location.startsWith(`${expected}?`)),
      `${path} should not have a language-query sitemap variant`,
    );
  }
  console.log(
    "PASS built frontend routes, guide artwork, sitemap, robots and readiness without sockets",
  );
} finally {
  await app.close();
  const { db } = await import("../server/db.js");
  await db.$disconnect();
}
