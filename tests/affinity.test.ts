import { afterEach, expect, it, vi } from "vitest";
import { estimateAffinity } from "../server/affinity";
import { affinityRequestSchema } from "../src/shared/affinity";
import { env } from "../server/config";
import { anime, review } from "./fixtures";
const original = { ...env };
afterEach(() => {
  Object.assign(env, original);
  vi.unstubAllGlobals();
});
const sample = Array.from({ length: 5 }, (_, i) => ({
  ...review,
  id: `affinity-fixture:${i}`,
}));
const input = {
  language: "en" as const,
  preferences: "I enjoy character development and dislike repetitive fights.",
};
const output = {
  percentage: 76,
  explanation: "TEST FIXTURE — A subjective estimate with limited evidence.",
  reasons: [
    {
      text: "TEST FIXTURE — Character development matches your tastes.",
      reviewIds: [sample[0].id],
    },
  ],
  cautions: [],
};
function configure(value: unknown = output) {
  env.AI_PROVIDER = "openai-compatible";
  env.AI_MODEL = "affinity-test";
  env.AI_API_KEY = "test-only-key";
  const mock = vi.fn().mockImplementation(
    async () =>
      new Response(
        JSON.stringify({
          status: "completed",
          output: [
            { content: [{ type: "output_text", text: JSON.stringify(value) }] },
          ],
        }),
      ),
  );
  vi.stubGlobal("fetch", mock);
  return mock;
}
it("grounds personal affinity in supplied reviews and passes tastes and language to the model", async () => {
  const mock = configure();
  const result = await estimateAffinity(anime, sample, input);
  expect(result.percentage).toBe(76);
  expect(result.sampleSize).toBe(5);
  expect(result.evidence.map((r) => r.id)).toEqual([sample[0].id]);
  const body = JSON.parse(mock.mock.calls[0][1].body);
  expect(body.instructions).toContain("English");
  expect(body.instructions).toContain("not a calibrated probability");
  expect(JSON.parse(body.input).data.preferences).toBe(input.preferences);
  await estimateAffinity(anime, sample, {
    language: "en",
    preferences: "I prefer slower adventures with complex characters.",
  });
  expect(mock).toHaveBeenCalledTimes(2);
  expect(JSON.parse(mock.mock.calls[1][1].body).instructions).toContain(
    "English",
  );
});
it("refuses fabricated evidence and out-of-range percentages", async () => {
  configure({
    ...output,
    reasons: [{ text: "Invented", reviewIds: ["nonexistent"] }],
  });
  await expect(estimateAffinity(anime, sample, input)).rejects.toMatchObject({
    code: "AI_INVALID_EVIDENCE",
  });
  configure({ ...output, percentage: 101 });
  await expect(estimateAffinity(anime, sample, input)).rejects.toMatchObject({
    code: "AI_INVALID_OUTPUT",
  });
});
it("requires configured AI, enough reviews and explicit tastes", async () => {
  const mock = configure();
  env.AI_PROVIDER = "disabled";
  await expect(estimateAffinity(anime, sample, input)).rejects.toMatchObject({
    code: "AI_DISABLED",
  });
  env.AI_PROVIDER = "openai-compatible";
  await expect(estimateAffinity(anime, [review], input)).rejects.toMatchObject({
    code: "INSUFFICIENT_SAMPLE",
  });
  expect(mock).not.toHaveBeenCalled();
  expect(
    affinityRequestSchema.safeParse({ ...input, preferences: "  " }).success,
  ).toBe(false);
  expect(
    affinityRequestSchema.safeParse({ ...input, preferences: "x".repeat(801) })
      .success,
  ).toBe(false);
});
