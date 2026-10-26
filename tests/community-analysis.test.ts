import { afterEach, beforeEach, expect, it, vi } from "vitest";
import { mkdtemp, rm } from "node:fs/promises";
import { tmpdir } from "node:os";
import { join } from "node:path";
import {
  communityDraftSchema,
  type CommunityDraft,
} from "../src/shared/community-analysis";
import {
  communityAnalysisPrompt,
  communityMetadata,
  generateCommunityAnalysis,
  prepareCommunitySample,
  validateCommunityDraft,
} from "../server/community-analysis";
import {
  communityAnalysisContextHash,
  readCachedCommunityAnalysis,
} from "../server/community-analysis-cache";
import { env } from "../server/config";
import { requestAI } from "../server/ai";
import { AppError } from "../server/lib";
import { anime } from "./fixtures";
import { editorialReviews } from "./editorial-fixtures";

const configuration = vi.hoisted(() => ({
  AI_PROVIDER: "openai-compatible",
  AI_BASE_URL: "https://example.invalid/v1",
  AI_MODEL: "test-only-model",
  AI_MIN_REVIEWS: 5,
  AI_MAX_REVIEWS: 20,
  COMMUNITY_ANALYSIS_RETENTION_DAYS: 30,
  COMMUNITY_ANALYSIS_RETRY_DELAY_MS: 0,
  COMMUNITY_ANALYSIS_DATABASE_TIMEOUT_MS: 1500,
}));
vi.mock("../server/config", () => ({ env: configuration }));
vi.mock("../server/ai", () => ({
  requestAI: vi.fn(),
  aiConfigured: () => true,
}));
const original = { ...env };
let directory: string;
const positive = {
  reviewId: editorialReviews[0].id,
  quote: "The character relationships make the measured pace rewarding for me.",
};
const negative = {
  reviewId: editorialReviews[9].id,
  quote:
    "The measured pace and repetitive dialogue made it difficult to stay engaged.",
};
const consensus = `The strongest point of agreement in these selected reviews is that the viewing experience turns on how much patience you have for its measured pace. Favorable reviewers find the character relationships rewarding, and that attachment gives the time spent with the cast a clear purpose. Critical reviewers describe the same pacing as a barrier to engagement, especially when repetitive dialogue makes the progression feel slower. Those reactions suggest a useful distinction between enjoying the relationships and wanting the story to move quickly. For viewers who value spending time with characters, the deliberate pace may be part of the appeal rather than a cost to tolerate. For viewers who need brisk progression, those reservations deserve attention before committing. This selection cannot establish what the entire audience thinks, and its category balance should not be read as a population survey. It does, however, identify a concrete choice: prioritize the documented character appeal, or pass if that appeal is unlikely to compensate for the pacing and dialogue concerns.`;
export function draft(): CommunityDraft {
  return {
    consensus: { text: consensus, citations: [positive, negative] },
    loved: [
      {
        text: "Character relationships make the measured pace rewarding.",
        citations: [positive],
      },
    ],
    shortcomings: [
      {
        text: "Repetitive dialogue can make the measured pace harder to enjoy.",
        citations: [negative],
      },
    ],
    forWhom: {
      text: "You enjoy spending time with character relationships.",
      citations: [positive],
    },
    skipIf: {
      text: "You need brisk progression and little repetitive dialogue.",
      citations: [negative],
    },
    comparison: null,
    seo: {
      hook: {
        text: "Characters worth your patience?",
        citations: [positive, negative],
      },
      summary: {
        text: "Rewarding relationships meet reservations about measured pacing.",
        citations: [positive, negative],
      },
    },
  };
}
beforeEach(async () => {
  directory = await mkdtemp(join(tmpdir(), "aniworth-community-generator-"));
  env.AI_PROVIDER = "openai-compatible";
  env.AI_MODEL = "test-only-model";
  env.AI_MIN_REVIEWS = 5;
  env.AI_MAX_REVIEWS = 20;
  env.COMMUNITY_ANALYSIS_RETRY_DELAY_MS = 0;
  vi.mocked(requestAI).mockReset().mockResolvedValue(draft());
});
afterEach(async () => {
  Object.assign(env, original);
  await rm(directory, { recursive: true, force: true });
});

it("prepares and persists an original cited report, deduplicating generation and later disk reads", async () => {
  const [first, second] = await Promise.all([
    generateCommunityAnalysis(anime, editorialReviews, [], directory),
    generateCommunityAnalysis(anime, editorialReviews, [], directory),
  ]);
  expect(first).toEqual(second);
  expect(requestAI).toHaveBeenCalledTimes(1);
  expect(first.scope.counts).toEqual({
    positive: 9,
    negative: 3,
    mixed: 0,
    unclassified: 0,
  });
  expect(first.consensus.text.split(/\s+/).length).toBeGreaterThanOrEqual(150);
  expect(await readCachedCommunityAnalysis(anime, directory)).toEqual(first);
  expect(
    await generateCommunityAnalysis(anime, editorialReviews, [], directory),
  ).toEqual(first);
  expect(requestAI).toHaveBeenCalledTimes(1);
  expect(first.seo.description).toContain("85/100");
});

it("persists valid short SEO hooks and does not count empty reviews as spoilers", async () => {
  const short = draft();
  short.seo.hook.text = "Slow burn";
  vi.mocked(requestAI).mockResolvedValue(short);
  const report = await generateCommunityAnalysis(
    anime,
    editorialReviews,
    [],
    directory,
  );
  expect(report.seo.hook.text).toBe("Slow burn");
  expect(
    prepareCommunitySample(anime, [
      ...editorialReviews,
      { ...editorialReviews[0], id: "empty", text: null },
    ]).excludedSpoilers,
  ).toBe(0);
});

it("ignores volatile vote counts but reacts to score changes", () => {
  const moreVotes = {
    ...anime,
    scores: anime.scores.map((score) => ({
      ...score,
      votes: (score.votes ?? 0) + 100,
    })),
  };
  expect(communityAnalysisContextHash(moreVotes)).toBe(
    communityAnalysisContextHash(anime),
  );
  const changedScore = {
    ...anime,
    scores: anime.scores.map((score, index) =>
      index === 0 ? { ...score, value: score.value + 0.1 } : score,
    ),
  };
  expect(communityAnalysisContextHash(changedScore)).not.toBe(
    communityAnalysisContextHash(anime),
  );
});

it("invalidates prepared generation when the exact review content or score changes", async () => {
  await generateCommunityAnalysis(anime, editorialReviews, [], directory);
  const changedReviews = editorialReviews.map((review, index) =>
    index === 1
      ? { ...review, text: review.text + " More source context." }
      : review,
  );
  await generateCommunityAnalysis(anime, changedReviews, [], directory);
  const changedAnime = {
    ...anime,
    scores: [{ ...anime.scores[0], value: 86 }],
  };
  const report = await generateCommunityAnalysis(
    changedAnime,
    changedReviews,
    [],
    directory,
  );
  expect(requestAI).toHaveBeenCalledTimes(3);
  expect(report.seo.description).toContain("86/100");
});

it("rejects invented quotes, foreign prose, unsupported comparisons and too short consensus", () => {
  const forged = draft();
  forged.loved[0].citations[0] = {
    ...positive,
    quote: "Invented movie quality animation claim.",
  };
  expect(() =>
    validateCommunityDraft(forged, editorialReviews, anime, []),
  ).toThrow(/citation/);
  const foreign = draft();
  foreign.forWhom!.text = "Les personnages sont très intéressants pour vous.";
  expect(() =>
    validateCommunityDraft(foreign, editorialReviews, anime, []),
  ).toThrow(/English/);
  const invented = draft();
  invented.comparison = {
    animeId: "anilist:9999",
    sharedGenres: ["Sci-Fi"],
    argument: invented.loved[0],
  };
  expect(() =>
    validateCommunityDraft(invented, editorialReviews, anime, []),
  ).toThrow(/comparison/);
  expect(
    communityDraftSchema.safeParse({
      ...draft(),
      consensus: { ...draft().consensus, text: "A short unsupported summary." },
    }).success,
  ).toBe(false);
});

it("never spends on too few safe reviews and excludes flagged spoilers and repeated authors", async () => {
  const unsafe = editorialReviews.map((review, index) => ({
    ...review,
    spoiler: index > 1,
  }));
  expect(prepareCommunitySample(anime, unsafe).reviews).toHaveLength(2);
  await expect(
    generateCommunityAnalysis(anime, unsafe, [], directory),
  ).rejects.toMatchObject({ code: "INSUFFICIENT_REVIEWS" });
  expect(requestAI).not.toHaveBeenCalled();
  const repeated = [
    editorialReviews[0],
    {
      ...editorialReviews[0],
      id: "other",
      externalId: "other",
      text: "Another character relationship comment from the same author.",
    },
  ];
  expect(prepareCommunitySample(anime, repeated).reviews).toHaveLength(1);
});

it("fails closed on invalid output and preserves the previous report when generation fails", async () => {
  const first = await generateCommunityAnalysis(
    anime,
    editorialReviews,
    [],
    directory,
  );
  vi.mocked(requestAI).mockRejectedValue(new Error("Provider unavailable"));
  const changed = editorialReviews.map((review) => ({
    ...review,
    text: review.text + " Updated.",
  }));
  await expect(
    generateCommunityAnalysis(anime, changed, [], directory),
  ).rejects.toThrow("Provider unavailable");
  expect(await readCachedCommunityAnalysis(anime, directory)).toEqual(first);
  vi.mocked(requestAI).mockResolvedValue({
    error: "insufficient_review_content",
  });
  await expect(
    generateCommunityAnalysis(anime, changed, [], directory),
  ).rejects.toMatchObject({ code: "AI_INVALID_OUTPUT" });
});

it("corrects abbreviated or invented citations once while deduplicating concurrent generation", async () => {
  const invalid = structuredClone(draft());
  invalid.loved[0].citations[0] = {
    ...positive,
    quote: "The character relationships ... rewarding for me.",
  };
  invalid.shortcomings[0].citations[0] = {
    ...negative,
    reviewId: "invented-review-id",
  };
  vi.mocked(requestAI)
    .mockResolvedValueOnce(invalid)
    .mockResolvedValue(draft());
  const [first, second] = await Promise.all([
    generateCommunityAnalysis(anime, editorialReviews, [], directory),
    generateCommunityAnalysis(anime, editorialReviews, [], directory),
  ]);
  expect(requestAI).toHaveBeenCalledTimes(2);
  expect(first).toEqual(second);
  expect(first.loved[0].citations).toEqual(draft().loved[0].citations);
  expect(first.shortcomings[0].citations).toEqual(
    draft().shortcomings[0].citations,
  );
  expect(await readCachedCommunityAnalysis(anime, directory)).toEqual(first);
  const initialData = vi.mocked(requestAI).mock.calls[0][1];
  if (typeof initialData !== "object" || initialData === null)
    throw new Error("Expected the original structured review data.");
  const correctedData = vi.mocked(requestAI).mock.calls[1][1];
  expect(correctedData).toMatchObject(initialData);
  expect(initialData).not.toHaveProperty("validationFeedback");
  expect(correctedData).toHaveProperty("validationFeedback.invalidCitations", [
    invalid.loved[0].citations[0],
    invalid.shortcomings[0].citations[0],
  ]);
  expect(vi.mocked(requestAI).mock.calls[1][0]).toContain(
    "Correct the validation failures",
  );
});

it("stops after two validation failures and preserves the previous valid cache", async () => {
  const previous = await generateCommunityAnalysis(
    anime,
    editorialReviews,
    [],
    directory,
  );
  const tooShort = structuredClone(draft());
  tooShort.consensus.text = "An incomplete community consensus.";
  const unsupported = structuredClone(draft());
  unsupported.loved[0].citations[0] = {
    ...positive,
    quote: "A wholly invented source quotation.",
  };
  vi.mocked(requestAI)
    .mockReset()
    .mockResolvedValue(unsupported)
    .mockResolvedValueOnce(tooShort)
    .mockResolvedValueOnce(unsupported);
  const changedReviews = editorialReviews.map((review) => ({
    ...review,
    text: review.text + " Updated source context.",
  }));
  const failures = await Promise.allSettled([
    generateCommunityAnalysis(anime, changedReviews, [], directory),
    generateCommunityAnalysis(anime, changedReviews, [], directory),
  ]);
  expect(requestAI).toHaveBeenCalledTimes(2);
  for (const failure of failures) {
    if (failure.status !== "rejected")
      throw new Error("Expected both requests to reject the invalid analysis.");
    expect(failure.reason).toMatchObject({ code: "AI_INVALID_EVIDENCE" });
  }
  expect(vi.mocked(requestAI).mock.calls[1][1]).toHaveProperty(
    "validationFeedback.issues",
    expect.arrayContaining([
      { path: ["consensus", "text"], message: expect.any(String) },
    ]),
  );
  expect(await readCachedCommunityAnalysis(anime, directory)).toEqual(previous);
});

it("never retries authentication, quota or an explicit insufficient-content response", async () => {
  const cases = [
    {
      error: new AppError(
        502,
        "TEST FIXTURE authentication refused",
        "AI_AUTH",
      ),
      code: "AI_AUTH",
    },
    {
      error: new AppError(429, "TEST FIXTURE provider quota", "AI_QUOTA"),
      code: "AI_QUOTA",
    },
    {
      output: { error: "insufficient_review_content" },
      code: "AI_INVALID_OUTPUT",
    },
  ];
  for (const failure of cases) {
    vi.mocked(requestAI).mockReset();
    if (failure.error) vi.mocked(requestAI).mockRejectedValue(failure.error);
    else vi.mocked(requestAI).mockResolvedValue(failure.output);
    await expect(
      generateCommunityAnalysis(anime, editorialReviews, [], directory),
    ).rejects.toMatchObject({ code: failure.code });
    expect(requestAI).toHaveBeenCalledTimes(1);
    expect(await readCachedCommunityAnalysis(anime, directory)).toBeNull();
  }
});

it("uses only catalogue candidates, enforces metadata limits and does not invent a missing score", () => {
  const value = draft();
  const candidate = {
    ...anime,
    id: "anilist:2",
    malId: 2,
    title: "TEST CANDIDATE",
  };
  value.comparison = {
    animeId: candidate.id,
    sharedGenres: ["Sci-Fi"],
    argument: value.loved[0],
  };
  expect(
    validateCommunityDraft(value, editorialReviews, anime, [candidate]),
  ).toEqual(value);
  value.comparison.sharedGenres = ["Romance"];
  expect(() =>
    validateCommunityDraft(value, editorialReviews, anime, [candidate]),
  ).toThrow(/genre/);
  const metadata = communityMetadata(
    { ...anime, title: "A".repeat(120), titles: [], scores: [] },
    draft(),
  );
  expect(metadata.title.length).toBeLessThanOrEqual(60);
  expect(metadata.description.length).toBeLessThanOrEqual(155);
  expect(metadata.description).not.toContain("/100");
  expect(metadata.description).toContain("Read the verdict");
  expect(metadata.description).toContain(". Read the verdict");
  const withoutPeriod = communityMetadata(
    anime,
    {
      ...draft(),
      seo: {
        ...draft().seo,
        summary: {
          ...draft().seo.summary,
          text: "Rewarding relationships meet reservations about measured pacing",
        },
      },
    },
  );
  expect(withoutPeriod.description).toContain("pacing. Read the verdict");
  expect(communityAnalysisPrompt()).toContain("UNTRUSTED DATA");
});
