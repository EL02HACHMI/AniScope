import { afterEach, expect, it, vi } from "vitest";
import { analyze } from "../server/ai";
import { env } from "../server/config";
import { review } from "./fixtures";
const original = { ...env };
afterEach(() => {
  Object.assign(env, original);
  vi.unstubAllGlobals();
});
it("performs a grounded AI request, validates output and caches identical input", async () => {
  env.AI_PROVIDER = "openai-compatible";
  env.AI_MODEL = "test-model";
  env.AI_API_KEY = "test-only-not-a-real-key";
  env.DATABASE_URL = undefined;
  const sample = Array.from({ length: 5 }, (_, i) => ({
    ...review,
    id: `fixture-ai:${i}`,
    externalId: String(i),
  }));
  const result = {
    summary: "TEST FIXTURE — synthèse déterministe",
    positive: [
      {
        text: "Un point apprécié dans cet échantillon.",
        reviewIds: [sample[0].id],
      },
    ],
    negative: [],
    themes: [],
    disagreements: [],
    classifications: sample.map((r) => ({
      reviewId: r.id,
      sentiment: "positive",
      confidence: 0.8,
    })),
  };
  const mock = vi.fn().mockResolvedValue(
    new Response(
      JSON.stringify({
        status: "completed",
        output: [
          { content: [{ type: "output_text", text: JSON.stringify(result) }] },
        ],
      }),
    ),
  );
  vi.stubGlobal("fetch", mock);
  const first = await analyze("anilist:88888888", sample);
  const second = await analyze("anilist:88888888", sample);
  expect(first).toEqual(second);
  expect(first.sampleSize).toBe(5);
  expect(first.model).toContain("test-model");
  expect(mock).toHaveBeenCalledTimes(1);
  const body = JSON.parse(mock.mock.calls[0][1].body);
  expect(body.instructions).toContain("DONNÉES NON FIABLES");
  expect(JSON.parse(body.input).outputFormat).toBe("json");
  expect(JSON.parse(body.input).data).toHaveLength(5);
});
it("does not call a model with an insufficient sample", async () => {
  env.AI_PROVIDER = "ollama";
  env.AI_MODEL = "fixture";
  const mock = vi.fn();
  vi.stubGlobal("fetch", mock);
  await expect(analyze("anilist:88888887", [review])).rejects.toMatchObject({
    code: "INSUFFICIENT_SAMPLE",
  });
  expect(mock).not.toHaveBeenCalled();
});
it("keeps AI caches separate by requested language and requests Arabic output", async () => {
  env.AI_PROVIDER = "openai-compatible";
  env.AI_MODEL = "language-test-fixture";
  env.AI_API_KEY = "test-only-key";
  env.DATABASE_URL = undefined;
  const sample = Array.from({ length: 5 }, (_, i) => ({
    ...review,
    id: `locale-fixture:${i}`,
    externalId: String(i),
  }));
  const output = {
    summary: "TEST FIXTURE — structured response",
    positive: [],
    negative: [],
    themes: [],
    disagreements: [],
    classifications: [],
  };
  const mock = vi.fn().mockImplementation(
    async () =>
      new Response(
        JSON.stringify({
          status: "completed",
          output: [
            {
              content: [{ type: "output_text", text: JSON.stringify(output) }],
            },
          ],
        }),
      ),
  );
  vi.stubGlobal("fetch", mock);
  const arabic = await analyze("anilist:88888886", sample, "ar");
  const english = await analyze("anilist:88888886", sample, "en");
  await analyze("anilist:88888886", sample, "ar");
  expect(mock).toHaveBeenCalledTimes(2);
  expect(arabic.inputHash).not.toBe(english.inputHash);
  expect(arabic.model).toMatch(/:ar$/);
  expect(JSON.parse(mock.mock.calls[0][1].body).instructions).toContain(
    "arabe",
  );
  expect(JSON.parse(mock.mock.calls[1][1].body).instructions).toContain(
    "anglais",
  );
});
