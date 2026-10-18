import { afterEach, expect, it, vi } from "vitest";
import { env } from "../server/config";
import { buildWatchGuide, watchGuidePrompt } from "../server/watch-guide";
import { anime, review } from "./fixtures";
vi.mock("../server/ai", () => ({
  aiConfigured: () => false,
  requestAI: vi.fn(),
}));
const original = { ...env };
afterEach(() => Object.assign(env, original));
it("makes an explicit negative judgment when usable audience criticism dominates", async () => {
  const reviews = Array.from({ length: 6 }, (_, i) => ({
    ...review,
    id: `negative:${i}`,
    externalId: `negative:${i}`,
    author: `voice${i}`,
    sentiment: "negative" as const,
    sentimentOrigin: "source" as const,
    text: `The pacing is rushed and the characters are shallow. Separate opinion number ${i}.`,
  }));
  const result = await buildWatchGuide(
    { ...anime, id: "critical:negative", title: "TEST TITLE" },
    reviews,
    { language: "en", hideSpoilers: true },
  );
  expect(result.verdict.kind).toBe("SKIP");
  expect(result.summary?.text).toContain("is a disappointment");
  expect(result.summary?.text).toContain("rushed");
  expect(result.summary?.text).not.toMatch(
    /sampled|reviewers|according to|references/,
  );
});
it("asks for direct editorial writing while retaining internal evidence validation", () => {
  expect(watchGuidePrompt("en")).toContain("opinionated anime critic");
  expect(watchGuidePrompt("en")).toContain("INTERNAL ONLY");
  expect(watchGuidePrompt("en")).toContain("STRICT NO SPOILERS");
});
