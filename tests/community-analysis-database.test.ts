import { afterAll, describe, expect, it } from "vitest";
import type { Prisma } from "@prisma/client";
import {
  communityAnalysisContextHash,
  readCachedCommunityAnalysis,
  writeCommunityAnalysis,
} from "../server/community-analysis-cache";
import { db } from "../server/db";
import type { CommunityAnalysis } from "../src/shared/community-analysis";
import { anime } from "./fixtures";

const enabled = !!process.env.TEST_DATABASE_URL;
const quote = "TEST FIXTURE: patient character development rewards attention.";

function fixture(id: string): { item: typeof anime; report: CommunityAnalysis } {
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
      contextHash: communityAnalysisContextHash(item),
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

describe.skipIf(!enabled)("community analysis PostgreSQL cache", () => {
  const first = fixture("anilist:99720");
  const second = fixture("anilist:99721");

  afterAll(async () => {
    await db.communityAnalysisCache.deleteMany({
      where: { animeId: { in: [first.item.id, second.item.id] } },
    });
    await db.$disconnect();
  });

  it("persists a validated report and reads another report back from the database", async () => {
    await writeCommunityAnalysis(first.report);
    const stored = await db.communityAnalysisCache.findUnique({
      where: { animeId: first.item.id },
    });
    expect(stored?.report).toEqual(first.report);
    expect(stored?.contextHash).toBe(first.report.contextHash);
    expect(stored?.inputHash).toBe(first.report.inputHash);

    await db.communityAnalysisCache.create({
      data: {
        animeId: second.item.id,
        contextHash: second.report.contextHash,
        inputHash: second.report.inputHash,
        report: second.report as unknown as Prisma.InputJsonValue,
        generatedAt: new Date(second.report.generatedAt),
        expiresAt: new Date(second.report.expiresAt),
      },
    });
    await expect(
      readCachedCommunityAnalysis(second.item),
    ).resolves.toEqual(second.report);
  });
});
