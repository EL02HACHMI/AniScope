import { createHash } from "node:crypto";
import { mkdtemp, readFile, readdir, rm, writeFile } from "node:fs/promises";
import { tmpdir } from "node:os";
import { isAbsolute, join, relative, resolve } from "node:path";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  communityAnalysisContextHash,
  readCachedCommunityAnalysis,
  writeCommunityAnalysis,
} from "../server/community-analysis-cache";
import type { CommunityAnalysis } from "../src/shared/community-analysis";
import { anime } from "./fixtures";

let directory = "";
const quote = "TEST FIXTURE: patient character development rewards attention.";
function fixture(): CommunityAnalysis {
  const claim = {
    text: "TEST FIXTURE: patient viewers appreciate the character development.",
    citations: [{ reviewId: "fixture-review", quote }],
  };
  return {
    schemaVersion: 1,
    animeId: anime.id,
    contextHash: communityAnalysisContextHash(anime),
    inputHash: "a".repeat(64),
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
  };
}
function pathFor(id = anime.id): string {
  return join(
    directory,
    createHash("sha256").update(id).digest("hex") + ".json",
  );
}

beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), "aniworth-community-cache-"));
});
afterEach(async () => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
  // Verify that recursive cleanup stays inside this test's temporary directory.
  const target = resolve(directory);
  const location = relative(resolve(tmpdir()), target);
  if (
    isAbsolute(location) ||
    location.startsWith("..") ||
    !location.startsWith("aniworth-community-cache-")
  )
    throw new Error("Unexpected community-cache test cleanup path.");
  await rm(target, { recursive: true, force: true });
});

describe("durable community analysis cache", () => {
  it("returns an empty cache without generating content or writing files", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    expect(await readCachedCommunityAnalysis(anime, directory)).toBeNull();
    expect(await readdir(directory)).toEqual([]);
    expect(fetch).not.toHaveBeenCalled();
  });

  it("reads the same validated report from disk after a module reload", async () => {
    const report = fixture();
    await writeCommunityAnalysis(report, directory);
    expect(JSON.parse(await readFile(pathFor(), "utf8"))).toEqual(report);
    vi.resetModules();
    const reloaded = await import("../server/community-analysis-cache");
    expect(
      await reloaded.readCachedCommunityAnalysis(anime, directory),
    ).toEqual(report);
  });

  it("expires stored reports and never writes an expired report", async () => {
    vi.useFakeTimers();
    const report = fixture();
    await writeCommunityAnalysis(report, directory);
    vi.setSystemTime(report.expiresAt);
    expect(await readCachedCommunityAnalysis(anime, directory)).toBeNull();
    await expect(writeCommunityAnalysis(report, directory)).rejects.toThrow(
      /expired/,
    );
  });

  it("ignores collection timestamps but invalidates changed metadata and ratings", async () => {
    const report = fixture();
    await writeCommunityAnalysis(report, directory);
    const later = {
      ...anime,
      updatedAt: "2026-10-26T18:00:00Z",
      scores: anime.scores.map((score) => ({
        ...score,
        collectedAt: "2026-10-26T18:00:00Z",
      })),
    };
    expect(communityAnalysisContextHash(later)).toBe(report.contextHash);
    expect(await readCachedCommunityAnalysis(later, directory)).toEqual(report);
    for (const changed of [
      { ...anime, title: anime.title + " updated" },
      { ...anime, synopsis: anime.synopsis + " updated" },
      { ...anime, genres: [...anime.genres, "Drama"] },
      { ...anime, format: "MOVIE" },
      {
        ...anime,
        scores: anime.scores.map((score) => ({ ...score, value: 86 })),
      },
      {
        ...anime,
        scores: anime.scores.map((score) => ({ ...score, votes: 123 })),
      },
    ]) {
      expect(await readCachedCommunityAnalysis(changed, directory)).toBeNull();
    }
  });

  it("treats malformed, old, mismatched and unsupported files as cache misses", async () => {
    const report = fixture();
    for (const invalid of [
      { ...report, schemaVersion: 0 },
      { ...report, animeId: "another-anime" },
      { ...report, contextHash: "b".repeat(64) },
      {
        ...report,
        loved: [
          {
            ...report.loved[0],
            citations: [{ reviewId: "invented-review", quote }],
          },
        ],
      },
      {
        ...report,
        loved: [
          {
            ...report.loved[0],
            citations: [
              {
                reviewId: "fixture-review",
                quote: "A fabricated quotation that was never supplied.",
              },
            ],
          },
        ],
      },
      { ...report, evidence: [...report.evidence, ...report.evidence] },
      { ...report, generatedAt: new Date(report.expiresAt + 1).toISOString() },
    ]) {
      await writeFile(pathFor(), JSON.stringify(invalid));
      expect(await readCachedCommunityAnalysis(anime, directory)).toBeNull();
    }
    await writeFile(pathFor(), "broken JSON");
    expect(await readCachedCommunityAnalysis(anime, directory)).toBeNull();
  });

  it("does not replace a valid file with unsupported citations", async () => {
    const report = fixture();
    await writeCommunityAnalysis(report, directory);
    const invalid = structuredClone(report);
    invalid.consensus.citations[0].quote =
      "Invented praise without an original quotation.";
    await expect(writeCommunityAnalysis(invalid, directory)).rejects.toThrow(
      /unsupported/,
    );
    expect(await readCachedCommunityAnalysis(anime, directory)).toEqual(report);
  });

  it("atomically replaces one report during concurrent writes without temporary files", async () => {
    const first = fixture();
    const second = { ...first, inputHash: "b".repeat(64) };
    await Promise.all([
      writeCommunityAnalysis(first, directory),
      writeCommunityAnalysis(second, directory),
    ]);
    const stored = await readCachedCommunityAnalysis(anime, directory);
    expect([first.inputHash, second.inputHash]).toContain(stored?.inputHash);
    expect(await readdir(directory)).toEqual([pathFor().split(/[\\/]/).pop()]);
  });
});
