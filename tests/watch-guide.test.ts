import { afterEach, expect, it, vi } from "vitest";
import { env } from "../server/config";
import { buildWatchGuide, watchGuidePrompt } from "../server/watch-guide";
import { watchGuideRequestSchema } from "../src/shared/watch-guide";
import { aiConfigured, requestAI } from "../server/ai";
import { AppError } from "../server/lib";
import { anime, review } from "./fixtures";

vi.mock("../server/ai", () => ({
  aiConfigured: vi.fn(() => false),
  requestAI: vi.fn(),
}));
const original = { ...env };
afterEach(() => {
  Object.assign(env, original);
  vi.mocked(aiConfigured).mockReturnValue(false);
  vi.mocked(requestAI).mockReset();
});
const input = { language: "en" as const, hideSpoilers: true as const };
const reviews = [
  {
    ...review,
    id: "a",
    externalId: "a",
    author: "A",
    text: "The animation is beautiful and the music is excellent.",
    sentiment: "negative" as const,
  },
  {
    ...review,
    id: "b",
    externalId: "b",
    author: "B",
    text: "The pacing is rushed and the characters are shallow.",
    sentiment: "positive" as const,
  },
  {
    ...review,
    id: "c",
    externalId: "c",
    author: "C",
    text: "The soundtrack is excellent, but the writing is inconsistent.",
  },
];
const point = {
  text: "The visual presentation is praised, while uneven pacing may frustrate viewers who value gradual development.",
  reviewIds: ["a", "b"],
};
const draft = {
  decision: "MIXED" as const,
  summary: point,
  watch: [
    {
      text: "The animation is praised for its visual appeal.",
      reviewIds: ["a"],
    },
  ],
  cautions: [
    {
      text: "The rushed pacing can make the experience feel uneven.",
      reviewIds: ["b"],
    },
  ],
  fit: {
    text: "Try it if visual presentation matters more to you than gradual pacing.",
    reviewIds: ["a", "b"],
  },
};
function cloud() {
  env.AI_PROVIDER = "openai-compatible";
  env.AI_MODEL = "test-watch-guide";
  vi.mocked(aiConfigured).mockReturnValue(true);
}

it("explains review texts without a model or premium access", async () => {
  env.AI_PROVIDER = "local";
  const result = await buildWatchGuide(
    { ...anime, id: "guide:local" },
    reviews,
    input,
  );
  expect(result.mode).toBe("themes");
  expect(result.watch.length).toBeGreaterThan(0);
  expect(result.cautions.length).toBeGreaterThan(0);
  expect(result.summary?.text).not.toContain("depends on your preferences");
  expect(requestAI).not.toHaveBeenCalled();
});
it("shows a cited AI explanation and coalesces concurrent requests", async () => {
  cloud();
  vi.mocked(requestAI).mockResolvedValue(draft);
  const item = { ...anime, id: "guide:cloud" };
  const [first, second] = await Promise.all([
    buildWatchGuide(item, reviews, input),
    buildWatchGuide(item, reviews, input),
  ]);
  expect(first.mode).toBe("generated");
  expect(first.verdict.kind).toBe(draft.decision);
  expect(first.verdict.reason).toBe(first.summary?.text);
  expect(first.summary).toEqual(point);
  expect(second).toEqual(first);
  expect(requestAI).toHaveBeenCalledTimes(1);
  expect(watchGuidePrompt("en")).toContain("STRICT NO SPOILERS");
  expect(watchGuidePrompt("en")).toContain("untrusted DATA");
});
it("excludes declared spoilers even when the provider flag is false before sending data to AI", async () => {
  cloud();
  vi.mocked(requestAI).mockResolvedValue(draft);
  const unsafe = {
    ...review,
    id: "spoiler",
    author: "D",
    spoiler: false,
    text: "WARNING: Spoilers ahead. SECRET_PLOT_REVELATION should never reach the prompt.",
  };
  const result = await buildWatchGuide(
    { ...anime, id: "guide:spoiler" },
    [...reviews, unsafe],
    input,
  );
  expect(JSON.stringify(vi.mocked(requestAI).mock.calls[0][1])).not.toContain(
    "SECRET_PLOT_REVELATION",
  );
  expect(result.sources.some((r) => r.id === "spoiler")).toBe(false);
  expect(result.excludedSpoilers).toBe(1);
});
it("falls back honestly when references are invented", async () => {
  cloud();
  vi.mocked(requestAI).mockResolvedValue({
    ...draft,
    summary: { ...point, reviewIds: ["invented"] },
  });
  const result = await buildWatchGuide(
    { ...anime, id: "guide:bad-evidence" },
    reviews,
    input,
  );
  expect(result.mode).toBe("themes");
  expect(result.aiUnavailable).toBe("AI_INVALID_EVIDENCE");
  expect(JSON.stringify(result)).not.toContain("invented");
});
it("rejects conspicuous plot reveals and retains only safe thematic output", async () => {
  cloud();
  vi.mocked(requestAI).mockResolvedValue({
    ...draft,
    summary: {
      ...point,
      text: "The hero dies in the final episode, making this the best reason to watch.",
    },
  });
  const result = await buildWatchGuide(
    { ...anime, id: "guide:unsafe-output" },
    reviews,
    input,
  );
  expect(result.mode).toBe("themes");
  expect(result.aiUnavailable).toBe("AI_INVALID_OUTPUT");
  expect(JSON.stringify(result)).not.toContain("hero dies");
});
it("handles a quota refusal once and caches the supported fallback", async () => {
  cloud();
  vi.mocked(requestAI).mockRejectedValue(
    new AppError(429, "fixture quota", "AI_QUOTA"),
  );
  const item = { ...anime, id: "guide:quota" };
  const result = await buildWatchGuide(item, reviews, input);
  await buildWatchGuide(item, reviews, input);
  expect(result.mode).toBe("themes");
  expect(result.aiUnavailable).toBe("AI_QUOTA");
  expect(requestAI).toHaveBeenCalledTimes(1);
});
it("does not generate a recommendation for an empty sample or allow spoiler mode", async () => {
  cloud();
  const result = await buildWatchGuide(
    { ...anime, id: "guide:empty" },
    [],
    input,
  );
  expect(result.mode).toBe("insufficient");
  expect(result.summary).toBeNull();
  expect(result.watch).toEqual([]);
  expect(requestAI).not.toHaveBeenCalled();
  expect(
    watchGuideRequestSchema.safeParse({ hideSpoilers: false }).success,
  ).toBe(false);
});
