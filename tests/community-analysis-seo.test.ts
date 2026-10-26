import { expect, it } from "vitest";
import { renderAnimeSEO } from "../server/seo";
import { communityAnalysisSchema } from "../src/shared/community-analysis";
import { statistics } from "../src/shared/analytics";
import { anime, review } from "./fixtures";

function report() {
  const quote = "patient pacing keeps the action readable.";
  const claim = {text: "TEST FIXTURE: patient pacing keeps the action readable.", citations: [{reviewId: review.id, quote}]};
  return communityAnalysisSchema.parse({
    schemaVersion: 1, animeId: anime.id, contextHash: "a".repeat(64), inputHash: "b".repeat(64),
    language: "en", generatedAt: "2026-10-26T12:00:00.000Z", expiresAt: Date.now() + 86400000,
    model: "TEST FIXTURE", score: {value: 85, scale: 100, votes: null, provider: "anilist"},
    scope: {received: 8, analyzed: 6, excludedSpoilers: 2, sources: ["anilist"], counts: {positive: 4, mixed: 1, negative: 1, unclassified: 0}},
    evidence: [{id: review.id, author: "TEST FIXTURE <Author>", provider: "anilist", url: review.url,
      text: "TEST FIXTURE: patient pacing keeps the action readable. <script>alert(1)</script>"}],
    consensus: {...claim, text: "TEST FIXTURE ".repeat(79) + "<script>alert(1)</script>"},
    loved: [claim], shortcomings: [claim], forWhom: claim, skipIf: claim,
    comparison: {animeId: "anilist:2", title: "TEST FIXTURE <Similar>", path: "/anime/test-fixture-2", sharedGenres: ["Sci-Fi"], argument: claim},
    seo: {title: "Cowboy Bebop: Patient pacing and atmosphere", description: "Rated 85/100. Patient pacing divides these selected reviews. Read the community analysis.", urlSlug: "cowboy-bebop-1", hook: claim, summary: claim},
  });
}

function snapshot() {
  return {
    anime: {...anime, poster: "https://example.invalid/poster.jpg", warnings: []},
    reviews: {items: [review], hasNextPage: false, page: 1, warnings: [], coverage: "TEST FIXTURE"},
    stats: {...statistics([review]), distribution: anime.distribution, distributionSource: "anilist", warnings: []},
    recommendations: {items: [], warnings: []},
  };
}

function content(language: "en" | "fr" = "en") {
  return {language, status: "original" as const, title: anime.title, synopsis: "TEST FIXTURE synopsis ".repeat(10), reviews: []};
}

it("serves the prepared analysis in HTML with identical bootstrap data and stable canonical URL", () => {
  const analysis = report();
  const page = renderAnimeSEO(snapshot(), content(), "https://aniworth.example.invalid", "/anime/cowboy-bebop-1", analysis);
  expect(page.title).toBe(analysis.seo.title);
  expect(page.description).toBe(analysis.seo.description);
  expect(page.title.length).toBeLessThanOrEqual(60);
  expect(page.description.length).toBeLessThanOrEqual(155);
  expect(page.description).toContain("85/100");
  expect(page.canonical).toBe("https://aniworth.example.invalid/anime/cowboy-bebop-1");
  expect(page.html).toContain('id="community-consensus"');
  expect(page.html).toContain("6 selected reviews");
  expect(page.html).toContain("does not represent the whole community");
  for (const heading of ["The community consensus", "What the community loved", "Where it falls short", "Who is this for?", "Skip this if…"])
    expect(page.html).toContain(heading);
  expect(page.html).toContain("https://aniworth.example.invalid/anime/test-fixture-2");
  expect(page.html).toContain("TEST FIXTURE &lt;Similar&gt;");
  expect(page.html).toContain("&lt;script&gt;alert(1)&lt;/script&gt;");
  expect(page.html).not.toContain("<script>alert(1)</script>");
  expect(page.html).toContain(review.url!);
  const serialized = page.bootstrap.replace(/^.*?>/, "").replace(/<\/script>$/, "");
  const data = JSON.parse(serialized);
  expect(data["/anime/cowboy-bebop-1/community-analysis"]).toEqual({status: "ready", report: analysis});
  const structured = JSON.parse(page.head.replace(/^.*?>/, "").replace(/<\/script>$/, ""));
  const article = structured["@graph"].find((entry: {"@type": string}) => entry["@type"] === "Article");
  expect(article.author).toEqual({"@type": "Organization", name: "AniWorth"});
  expect(article.articleBody).toContain(analysis.consensus.text);
});

it("bootstraps the honest empty state without an Article or fabricated analysis", () => {
  const page = renderAnimeSEO(snapshot(), content(), "https://aniworth.example.invalid", "/anime/cowboy-bebop-1");
  expect(page.html).not.toContain('id="community-consensus"');
  expect(page.head).not.toContain('"@type":"Article"');
  expect(page.bootstrap).toContain('"/anime/cowboy-bebop-1/community-analysis"');
  expect(page.bootstrap).toContain('"status":"not_prepared","report":null');
});

it("keeps localized metadata while showing the English analysis with its own language", () => {
  const analysis = report();
  const page = renderAnimeSEO(snapshot(), content("fr"), "https://aniworth.example.invalid", "/anime/cowboy-bebop-1", analysis);
  expect(page.title).not.toBe(analysis.seo.title);
  expect(page.html).toContain('id="community-consensus" lang="en" dir="ltr"');
});

it("never attaches another anime's prepared analysis", () => {
  const page = renderAnimeSEO(snapshot(), content(), "https://aniworth.example.invalid", "/anime/cowboy-bebop-1", {...report(), animeId: "anilist:2"});
  expect(page.html).not.toContain('id="community-consensus"');
  expect(page.bootstrap).toContain('"status":"not_prepared","report":null');
});
