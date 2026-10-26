import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import { buildApp } from "../server/app";
import { providers } from "../server/catalog";
import * as analysisCache from "../server/community-analysis-cache";
import * as ai from "../server/ai";
import { anime } from "./fixtures";
import { communityAnalysisSchema } from "../src/shared/community-analysis";

const app = await buildApp();
beforeAll(() => app.ready());
afterAll(() => app.close());
afterEach(() => vi.restoreAllMocks());

it("returns a cache miss without generating an analysis or fetching reviews", async () => {
  const item = {...anime, id: "anilist:99701"};
  vi.spyOn(providers[0], "detail").mockResolvedValue(item);
  const reviews = vi.spyOn(providers[0], "reviews");
  const generate = vi.spyOn(ai, "requestAI");
  const read = vi.spyOn(analysisCache, "readCachedCommunityAnalysis").mockResolvedValue(null);
  const response = await app.inject("/api/v1/anime/anilist:99701/community-analysis");
  expect(response.statusCode).toBe(200);
  expect(response.json()).toEqual({status: "not_prepared", report: null});
  expect(read).toHaveBeenCalledWith(expect.objectContaining(item));
  expect(reviews).not.toHaveBeenCalled();
  expect(generate).not.toHaveBeenCalled();
});

it("offers no public POST endpoint that can trigger paid generation", async () => {
  const generate = vi.spyOn(ai, "requestAI");
  const response = await app.inject({method: "POST", url: "/api/v1/anime/anilist:99702/community-analysis", payload: {}, headers: {origin: "http://localhost:5173"}});
  expect(response.statusCode).toBe(404);
  expect(generate).not.toHaveBeenCalled();
});

it("serves prepared data repeatedly with AI disabled and no generation call", async () => {
  const item = {...anime, id: "anilist:99703"};
  vi.spyOn(providers[0], "detail").mockResolvedValue(item);
  const generate = vi.spyOn(ai, "requestAI");
  const quote = "TEST FIXTURE quote: careful pacing rewards patient viewers.";
  const claim = {text: quote, citations: [{reviewId: "fixture-review", quote}]};
  const report = communityAnalysisSchema.parse({
    schemaVersion: 1, animeId: item.id, contextHash: "a".repeat(64), inputHash: "b".repeat(64), language: "en",
    generatedAt: "2026-10-26T12:00:00.000Z", expiresAt: Date.now() + 86400000, model: "TEST FIXTURE", score: null,
    scope: {received: 5, analyzed: 5, excludedSpoilers: 0, sources: ["anilist"], counts: {positive: 5, mixed: 0, negative: 0, unclassified: 0}},
    evidence: [{id: "fixture-review", author: "TEST FIXTURE", provider: "anilist", url: null, text: quote}],
    consensus: {...claim, text: "TEST FIXTURE ".repeat(80).trim()}, loved: [claim], shortcomings: [], forWhom: claim, skipIf: null,
    comparison: null, seo: {title: "TEST FIXTURE: Patient pacing", description: "Read a sourced analysis of patient pacing.", urlSlug: "test-fixture-99703", hook: claim, summary: claim},
  });
  vi.spyOn(analysisCache, "readCachedCommunityAnalysis").mockResolvedValue(report);
  for (let visit = 0; visit < 2; visit++) {
    const response = await app.inject("/api/v1/anime/anilist:99703/community-analysis");
    expect(response.statusCode).toBe(200);
    expect(response.json()).toEqual({status: "ready", report});
  }
  expect(generate).not.toHaveBeenCalled();
});
