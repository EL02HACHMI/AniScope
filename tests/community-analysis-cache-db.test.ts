import { afterEach, expect, it, vi } from "vitest";
import type { CommunityAnalysis } from "../src/shared/community-analysis";
import { anime } from "./fixtures";

const table = vi.hoisted(() => ({
  findUnique: vi.fn(),
  upsert: vi.fn(),
}));
vi.mock("../server/config", async (importOriginal) => {
  const actual = await importOriginal<typeof import("../server/config")>();
  return {
    ...actual,
    env: {
      ...actual.env,
      DATABASE_URL: "postgresql://test.invalid/aniworth",
    },
  };
});
vi.mock("../server/db", () => ({
  db: {
    communityAnalysisCache: table,
  },
}));

const quote = "TEST FIXTURE: patient character development rewards attention.";
function fixture(id = "anilist:99710"): { item: typeof anime; report: CommunityAnalysis } {
  const item = { ...anime, id };
  const claim = {
    text: "TEST FIXTURE: patient viewers appreciate the character development.",
    citations: [{ reviewId: "fixture-review", quote }],
  };
  return {
    item,
    report: {
      schemaVersion: 1,
      animeId: id,
      contextHash: "a".repeat(64),
      inputHash: "b".repeat(64),
      language: "en",
      generatedAt: new Date().toISOString(),
      expiresAt: Date.now() + 86400000,
      model: "TEST FIXTURE MODEL",
      consensus: {
        ...claim,
        text: "TEST FIXTURE community analysis ".repeat(40).trim(),
      },
      loved: [claim],
      shortcomings: [],
      forWhom: claim,
      skipIf: null,
      score: { value: 85, scale: 100, votes: null, provider: "anilist" },
      scope: {
        received: 1,
        analyzed: 1,
        excludedSpoilers: 0,
        sources: ["anilist"],
        counts: { positive: 1, mixed: 0, negative: 0, unclassified: 0 },
      },
      evidence: [
        {
          id: "fixture-review",
          author: "TEST FIXTURE AUTHOR",
          provider: "anilist",
          url: "https://example.invalid/fixture-review",
          text: quote,
        },
      ],
      comparison: null,
      seo: {
        title: "TEST FIXTURE: Patience rewards attention",
        description:
          "TEST FIXTURE rated 85/100. Read the sourced community analysis.",
        urlSlug: "test-fixture-community-review-analysis",
        hook: { ...claim, text: "Patient character development" },
        summary: claim,
      },
    },
  };
}

afterEach(() => {
  vi.resetModules();
  vi.resetAllMocks();
});

it("upserts the validated report in PostgreSQL", async () => {
  const { report } = fixture();
  const cache = await import("../server/community-analysis-cache");
  await cache.writeCommunityAnalysis(report);
  expect(table.upsert).toHaveBeenCalledWith({
    where: { animeId: report.animeId },
    create: expect.objectContaining({
      animeId: report.animeId,
      inputHash: report.inputHash,
      report,
    }),
    update: expect.objectContaining({
      inputHash: report.inputHash,
      report,
    }),
  });
});

it("reads and validates a report from PostgreSQL after a module reload", async () => {
  const { item, report } = fixture();
  const cache = await import("../server/community-analysis-cache");
  report.contextHash = cache.communityAnalysisContextHash(item);
  table.findUnique.mockResolvedValue({ report });
  vi.resetModules();
  const reloaded = await import("../server/community-analysis-cache");
  await expect(reloaded.readCachedCommunityAnalysis(item)).resolves.toEqual(
    report,
  );
  expect(table.findUnique).toHaveBeenCalledWith({
    where: { animeId: item.id },
    select: { report: true },
  });
});

it("fails preparation when the configured database cannot persist the report", async () => {
  const { report } = fixture("anilist:99711");
  table.upsert.mockRejectedValue(new Error("TEST FIXTURE database outage"));
  const cache = await import("../server/community-analysis-cache");
  await expect(cache.writeCommunityAnalysis(report)).rejects.toThrow(
    "database outage",
  );
});
