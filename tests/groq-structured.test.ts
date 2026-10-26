import { afterEach, beforeEach, expect, it, vi } from "vitest";
import type { AIOutputFormat } from "../server/ai";

const configuration = vi.hoisted(() => ({
  AI_PROVIDER: "openai-compatible",
  AI_BASE_URL: "https://api.groq.com/openai/v1",
  AI_API_KEY: "TEST_FIXTURE_CREDENTIAL",
  AI_CLIENT: "generic",
  AI_MODEL: "openai/gpt-oss-120b",
  AI_DAILY_LIMIT: 100,
  AI_MAX_OUTPUT_TOKENS: 3500,
  AI_RETENTION_DAYS: 7,
}));
vi.mock("../server/config", () => ({ env: configuration }));
vi.mock("../server/db", () => ({ db: {} }));
vi.mock("../server/local-ai", () => ({
  analyzeLocally: vi.fn(),
  localAIAvailable: () => false,
}));

let requestAI: typeof import("../server/ai").requestAI;
const format: AIOutputFormat = {
  name: "community_analysis_fixture",
  schema: {
    type: "object",
    properties: { ok: { type: "boolean" } },
    required: ["ok"],
    additionalProperties: false,
  },
};
const chatResponse = () =>
  new Response(
    JSON.stringify({
      choices: [{ message: { content: '{"ok":true}' } }],
    }),
  );

beforeEach(async () => {
  Object.assign(configuration, {
    AI_PROVIDER: "openai-compatible",
    AI_BASE_URL: "https://api.groq.com/openai/v1",
    AI_API_KEY: "TEST_FIXTURE_CREDENTIAL",
    AI_CLIENT: "generic",
    AI_MODEL: "openai/gpt-oss-120b",
  });
  vi.resetModules();
  ({ requestAI } = await import("../server/ai"));
});
afterEach(() => vi.unstubAllGlobals());

it("sends the requested strict JSON schema only to the supported Groq GPT OSS models", async () => {
  const fetch = vi.fn().mockImplementation(async () => chatResponse());
  vi.stubGlobal("fetch", fetch);
  for (const model of ["openai/gpt-oss-120b", "openai/gpt-oss-20b"]) {
    configuration.AI_MODEL = model;
    await expect(
      requestAI("Return JSON only.", { fixture: true }, 8000, format),
    ).resolves.toEqual({ ok: true });
    const [url, init] = fetch.mock.calls.at(-1)! as [string, RequestInit];
    expect(url).toBe("https://api.groq.com/openai/v1/chat/completions");
    const body = JSON.parse(init.body as string);
    expect(body.response_format).toEqual({
      type: "json_schema",
      json_schema: { name: format.name, strict: true, schema: format.schema },
    });
    expect(body.max_tokens).toBe(3500);
    expect(body.reasoning_effort).toBe("low");
    expect(init.headers).toMatchObject({
      Authorization: "Bearer TEST_FIXTURE_CREDENTIAL",
    });
  }
});

it("keeps the existing JSON object mode when no output format is requested", async () => {
  const fetch = vi.fn().mockImplementation(async () => chatResponse());
  vi.stubGlobal("fetch", fetch);
  await expect(requestAI("Return JSON only.", {}, 512)).resolves.toEqual({
    ok: true,
  });
  const body = JSON.parse(fetch.mock.calls[0][1].body);
  expect(body.response_format).toEqual({ type: "json_object" });
  expect(body.max_tokens).toBe(512);
});

it("does not enable strict schemas for other Groq models", async () => {
  configuration.AI_MODEL = "llama-3.3-70b-versatile";
  const fetch = vi.fn().mockImplementation(async () => chatResponse());
  vi.stubGlobal("fetch", fetch);
  await expect(
    requestAI("Return JSON only.", {}, 512, format),
  ).resolves.toEqual({ ok: true });
  const body = JSON.parse(fetch.mock.calls[0][1].body);
  expect(body.response_format).toEqual({ type: "json_object" });
  expect(body).not.toHaveProperty("reasoning_effort");
});

it("does not change OpenAI or AgentRouter Responses requests when passed the optional schema", async () => {
  const fetch = vi.fn().mockImplementation(
    async () =>
      new Response(
        JSON.stringify({
          status: "completed",
          output: [{ content: [{ type: "output_text", text: '{"ok":true}' }] }],
        }),
      ),
  );
  vi.stubGlobal("fetch", fetch);
  for (const provider of [
    { base: "https://api.openai.com/v1", client: "generic" },
    { base: "https://agentrouter.org/v1", client: "agentrouter" },
  ]) {
    configuration.AI_BASE_URL = provider.base;
    configuration.AI_CLIENT = provider.client;
    await expect(
      requestAI("Return JSON only.", {}, 512, format),
    ).resolves.toEqual({ ok: true });
    const [url, init] = fetch.mock.calls.at(-1)! as [string, RequestInit];
    expect(url).toBe(provider.base + "/responses");
    const body = JSON.parse(init.body as string);
    expect(body.text).toEqual({ format: { type: "json_object" } });
    expect(body).not.toHaveProperty("response_format");
    expect(body).not.toHaveProperty("json_schema");
  }
});

it("keeps the existing JSON mode for other compatible Chat providers", async () => {
  configuration.AI_BASE_URL =
    "https://generativelanguage.googleapis.com/v1beta/openai";
  const fetch = vi.fn().mockImplementation(async () => chatResponse());
  vi.stubGlobal("fetch", fetch);
  await expect(
    requestAI("Return JSON only.", {}, 512, format),
  ).resolves.toEqual({ ok: true });
  expect(JSON.parse(fetch.mock.calls[0][1].body).response_format).toEqual({
    type: "json_object",
  });
});

it("keeps Ollama's local JSON format and output settings unchanged", async () => {
  configuration.AI_PROVIDER = "ollama";
  configuration.AI_BASE_URL = "http://127.0.0.1:11434";
  const fetch = vi
    .fn()
    .mockImplementation(
      async () =>
        new Response(JSON.stringify({ message: { content: '{"ok":true}' } })),
    );
  vi.stubGlobal("fetch", fetch);
  await expect(
    requestAI("Return JSON only.", {}, 512, format),
  ).resolves.toEqual({ ok: true });
  expect(fetch.mock.calls[0][0]).toBe("http://127.0.0.1:11434/api/chat");
  const body = JSON.parse(fetch.mock.calls[0][1].body);
  expect(body.format).toBe("json");
  expect(body.stream).toBe(false);
  expect(body.options).toEqual({ temperature: 0, num_predict: 512 });
  expect(body).not.toHaveProperty("response_format");
});
