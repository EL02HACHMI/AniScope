import { afterEach, expect, it, vi } from "vitest";
import { env } from "../server/config";
import {
  analyzeEditorial,
  deriveVerdict,
  editorialTime,
  prepareEditorialSample,
  validateEditorialEvidence,
} from "../server/editorial";
import { editorialDraftSchema } from "../src/shared/editorial";
import { mapJikan, parseEpisodeMinutes } from "../src/providers/jikan";
import { anime } from "./fixtures";
import {
  editorialDraft,
  editorialReviews,
  editorialResult,
} from "./editorial-fixtures";
vi.mock("../server/local-ai", () => ({
  localAIAvailable: () => true,
  analyzeLocally: vi.fn(async () => ({
    positive: [
      { text: "TEST FIXTURE extract", reviewIds: [editorialReviews[0].id] },
    ],
    negative: [],
  })),
}));
const original = { ...env };
afterEach(() => {
  Object.assign(env, original);
  vi.unstubAllGlobals();
});
const input = { language: "fr" as const, preferences: "", hideSpoilers: true };
function cloud(draft = editorialDraft) {
  env.AI_PROVIDER = "openai-compatible";
  env.AI_API_KEY = "TEST_FIXTURE_CREDENTIAL";
  env.AI_MODEL = "editorial-test";
  const fetch = vi.fn().mockImplementation(
    async () =>
      new Response(
        JSON.stringify({
          status: "completed",
          output: [
            {
              content: [{ type: "output_text", text: JSON.stringify(draft) }],
            },
          ],
        }),
      ),
  );
  vi.stubGlobal("fetch", fetch);
  return fetch;
}
it("deduplicates by text and links, excludes identified spoilers and preserves unknown flags", () => {
  const sample = [
    editorialReviews[0],
    { ...editorialReviews[0], id: "duplicate" },
    {
      ...editorialReviews[1],
      text: editorialReviews[0].text,
      url: "https://myanimelist.net/reviews.php?id=9999",
    },
    { ...editorialReviews[2], spoiler: true },
    { ...editorialReviews[3], spoiler: undefined },
  ];
  const result = prepareEditorialSample(sample, true);
  expect(result.reviews.map((r) => r.id)).toEqual([
    editorialReviews[0].id,
    editorialReviews[2].id,
    editorialReviews[3].id,
  ]);
  expect(result.duplicates).toBe(2);
  expect(result.excludedSpoilers).toBe(0);
  expect(prepareEditorialSample(sample, false).reviews).toHaveLength(3);
});
it("only computes time from observed complete duration fields", () => {
  expect(parseEpisodeMinutes("1 hr 30 min")).toBe(90);
  expect(parseEpisodeMinutes("24 min per ep")).toBe(24);
  expect(parseEpisodeMinutes("Unknown")).toBeNull();
  expect(parseEpisodeMinutes("-24 min")).toBeNull();
  expect(editorialTime(anime).totalMinutes).toBeNull();
  const mapped = mapJikan({
    mal_id: 7,
    title: "TEST FIXTURE",
    episodes: 12,
    duration: "24 min per ep",
    status: "Finished Airing",
  });
  expect(editorialTime(mapped)).toMatchObject({
    totalMinutes: 288,
    episodes: 12,
    episodeMinutes: 24,
    engagement: "moderate",
    complete: true,
  });
});
it("returns a limited analysis without a model call for insufficient evidence", async () => {
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  const result = await analyzeEditorial(
    anime,
    editorialReviews.slice(0, 1),
    input,
  );
  expect(result.mode).toBe("insufficient");
  expect(result.verdict).toBe("limited");
  expect(result.final.recommendation).toBeNull();
  expect(fetch).not.toHaveBeenCalled();
});
it("generates a cited editorial, quotes exact originals, deduplicates paid calls and preserves source categories", async () => {
  const fetch = cloud();
  const before = structuredClone(editorialReviews);
  const item = { ...anime, id: "tenrai:editorial-cloud" };
  const [result, second] = await Promise.all([
    analyzeEditorial(item, editorialReviews, input),
    analyzeEditorial(item, editorialReviews, input),
  ]);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(second).toEqual(result);
  expect(result.verdict).toBe("tradeoff");
  expect(result.evidence[0].excerpt).toBe(editorialReviews[0].text);
  expect(editorialReviews).toEqual(before);
  expect(JSON.stringify(result)).not.toContain(env.AI_API_KEY);
  const request = JSON.parse(fetch.mock.calls[0][1].body);
  expect(request.instructions).toContain("untrusted DATA");
  expect(JSON.parse(request.input).data.hideSpoilers).toBe(true);
});
it("rejects unknown IDs, fake quote fields, unsupported preferences and one-sided debates", () => {
  const invalid = structuredClone(editorialDraft);
  invalid.introduction!.reviewIds = ["invented:999"];
  expect(() =>
    validateEditorialEvidence(invalid, editorialReviews, ""),
  ).toThrow(/absent/);
  const noPreferences = {
    ...editorialDraft,
    personalized: editorialDraft.introduction,
  };
  expect(() =>
    validateEditorialEvidence(noPreferences, editorialReviews, ""),
  ).toThrow(/Personnalisation/);
  expect(
    editorialDraftSchema.safeParse({
      ...editorialDraft,
      quotes: ["fabricated quote"],
    }).success,
  ).toBe(false);
  const oneVoice = structuredClone(editorialDraft);
  oneVoice.debates[0].criticism!.reviewIds = [editorialReviews[0].id];
  expect(() =>
    validateEditorialEvidence(oneVoice, editorialReviews, ""),
  ).toThrow(/deux perspectives/);
});
it("derives conservative verdicts for favorable, polarized, unknown and personal profiles", () => {
  const positive = { ...editorialDraft, risks: [], debates: [] };
  expect(deriveVerdict(positive, editorialResult.sample, false)).toBe(
    "priority",
  );
  expect(deriveVerdict(editorialDraft, editorialResult.sample, false)).toBe(
    "tradeoff",
  );
  expect(
    deriveVerdict(
      positive,
      {
        ...editorialResult.sample,
        counts: { positive: 0, mixed: 0, negative: 0, unclassified: 12 },
      },
      false,
    ),
  ).toBe("try");
  expect(
    deriveVerdict(positive, { ...editorialResult.sample, analyzed: 2 }, false),
  ).toBe("limited");
  const personal = {
    ...editorialDraft,
    fit: "unfavorable" as const,
    personalized: editorialDraft.risks[0],
  };
  expect(deriveVerdict(personal, editorialResult.sample, true)).toBe(
    "not_priority",
  );
});
it("keeps extractive mode honest and does not invoke a paid provider", async () => {
  env.AI_PROVIDER = "local";
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  const result = await analyzeEditorial(
    { ...anime, id: "tenrai:editorial-local" },
    editorialReviews,
    input,
  );
  expect(result.mode).toBe("extractive");
  expect(result.verdict).toBe("limited");
  expect(result.profiles.love).toEqual([]);
  expect(result.sample.confidence).toBe("low");
  expect(fetch).not.toHaveBeenCalled();
});
it("propagates provider failure without inventing a successful editorial", async () => {
  cloud();
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(new Response("unavailable", { status: 503 })),
  );
  await expect(
    analyzeEditorial(
      { ...anime, id: "tenrai:editorial-error" },
      editorialReviews,
      input,
    ),
  ).rejects.toMatchObject({ code: "AI_PROVIDER_ERROR" });
});
it("separates caches by preferences and language and reduces confidence for truncated sources", async () => {
  const fetch = cloud();
  const item = { ...anime, id: "tenrai:editorial-languages" };
  const clipped = editorialReviews.map((r) => ({ ...r, text: r.text + "…" }));
  const french = await analyzeEditorial(item, clipped, input);
  expect(french.sample.confidence).toBe("low");
  const arabic = await analyzeEditorial(item, clipped, {
    ...input,
    language: "ar",
    preferences: "أحب الشخصيات العميقة",
  });
  expect(fetch).toHaveBeenCalledTimes(2);
  expect(arabic.hasPreferences).toBe(true);
  expect(arabic.personalized).toBeNull();
  expect(arabic.inputHash).not.toBe(french.inputHash);
  expect(JSON.parse(fetch.mock.calls[1][1].body).instructions).toContain(
    "Modern Standard Arabic",
  );
});
