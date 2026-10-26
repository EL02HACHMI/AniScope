import { beforeEach, afterEach, expect, it, vi } from "vitest";
import { openAIJSON } from "../server/openai-json";

const configuration = vi.hoisted(() => ({
  AI_BASE_URL: "https://api.groq.com/openai/v1",
  AI_API_KEY: "TEST_FIXTURE_CREDENTIAL",
  AI_CLIENT: "generic" as "generic" | "agentrouter",
  AI_MAX_OUTPUT_TOKENS: 12000,
}));
vi.mock("../server/config", () => ({ env: configuration }));

beforeEach(() => {
  configuration.AI_BASE_URL = "https://api.groq.com/openai/v1";
  configuration.AI_API_KEY = "TEST_FIXTURE_CREDENTIAL";
  configuration.AI_CLIENT = "generic";
  configuration.AI_MAX_OUTPUT_TOKENS = 12000;
});
afterEach(() => vi.unstubAllGlobals());

const chatResponse = (content = '{"ok":true}') =>
  new Response(
    JSON.stringify({
      choices: [{ message: { content } }],
    }),
  );

it("routes Groq through Chat Completions with JSON mode and server-side authorization", async () => {
  const fetch = vi.fn().mockImplementation(async () => chatResponse());
  vi.stubGlobal("fetch", fetch);
  await expect(
    openAIJSON(
      "Return JSON only.",
      { fixture: true },
      "llama-3.3-70b-versatile",
      512,
    ),
  ).resolves.toEqual({ ok: true });
  const [url, init] = fetch.mock.calls[0] as [string, RequestInit];
  expect(url).toBe("https://api.groq.com/openai/v1/chat/completions");
  expect(init.headers).toEqual({
    "Content-Type": "application/json",
    Authorization: "Bearer TEST_FIXTURE_CREDENTIAL",
  });
  const body = JSON.parse(init.body as string);
  expect(body.model).toBe("llama-3.3-70b-versatile");
  expect(body.messages[0]).toEqual({
    role: "system",
    content: "Return JSON only.",
  });
  expect(JSON.parse(body.messages[1].content)).toEqual({
    outputFormat: "json",
    data: { fixture: true },
  });
  expect(body.response_format).toEqual({ type: "json_object" });
  expect(body.max_tokens).toBe(512);
  expect(body.temperature).toBe(0);
  expect(body).not.toHaveProperty("reasoning");
  expect(body).not.toHaveProperty("reasoning_effort");
  expect(body).not.toHaveProperty("max_output_tokens");
  expect(body).not.toHaveProperty("text");
  expect(body).not.toHaveProperty("store");
  expect(init.signal).toBeInstanceOf(AbortSignal);
});

it("normalizes a trailing slash and never adds Responses-only fields to Groq", async () => {
  configuration.AI_BASE_URL += "/";
  const fetch = vi.fn().mockImplementation(async () => chatResponse());
  vi.stubGlobal("fetch", fetch);
  await openAIJSON("Return JSON only.", {}, "gpt-6-TEST-FIXTURE");
  expect(fetch.mock.calls[0][0]).toBe(
    "https://api.groq.com/openai/v1/chat/completions",
  );
  const body = JSON.parse(fetch.mock.calls[0][1].body);
  expect(body).not.toHaveProperty("reasoning");
  expect(body).not.toHaveProperty("instructions");
  expect(body.max_tokens).toBe(8000);
});

it("applies the configured Groq output budget and scopes GPT OSS reasoning to Groq", async () => {
  configuration.AI_MAX_OUTPUT_TOKENS = 3500;
  const fetch = vi.fn().mockImplementation(async (url: string) =>
    url.endsWith("/responses")
      ? new Response(
          JSON.stringify({
            status: "completed",
            output: [
              { content: [{ type: "output_text", text: '{"ok":true}' }] },
            ],
          }),
        )
      : chatResponse(),
  );
  vi.stubGlobal("fetch", fetch);
  for (const model of ["openai/gpt-oss-120b", "openai/gpt-oss-20b"]) {
    await expect(
      openAIJSON("Return JSON only.", { fixture: true }, model, 8000),
    ).resolves.toEqual({ ok: true });
    const [url, init] = fetch.mock.calls.at(-1)! as [string, RequestInit];
    expect(url).toBe("https://api.groq.com/openai/v1/chat/completions");
    const body = JSON.parse(init.body as string);
    expect(body.max_tokens).toBe(3500);
    expect(body.reasoning_effort).toBe("low");
    expect(body.response_format).toEqual({ type: "json_object" });
    expect(body).not.toHaveProperty("reasoning");
  }
  for (const provider of [
    {
      base: "https://generativelanguage.googleapis.com/v1beta/openai",
      client: "generic" as const,
    },
    { base: "https://agentrouter.org/v1", client: "agentrouter" as const },
  ]) {
    configuration.AI_BASE_URL = provider.base;
    configuration.AI_CLIENT = provider.client;
    await expect(
      openAIJSON("Return JSON only.", {}, "openai/gpt-oss-120b", 8000),
    ).resolves.toEqual({ ok: true });
    const init = fetch.mock.calls.at(-1)![1] as RequestInit;
    expect(JSON.parse(init.body as string)).not.toHaveProperty(
      "reasoning_effort",
    );
  }
});

it("keeps Google Chat and OpenAI/AgentRouter Responses routing unchanged", async () => {
  const fetch = vi.fn().mockImplementation(async (url: string) =>
    url.endsWith("/responses")
      ? new Response(
          JSON.stringify({
            status: "completed",
            output: [
              { content: [{ type: "output_text", text: '{"ok":true}' }] },
            ],
          }),
        )
      : chatResponse(),
  );
  vi.stubGlobal("fetch", fetch);
  const providers = [
    {
      base: "https://generativelanguage.googleapis.com/v1beta/openai",
      client: "generic" as const,
      suffix: "/chat/completions",
    },
    {
      base: "https://api.openai.com/v1",
      client: "generic" as const,
      suffix: "/responses",
    },
    {
      base: "https://agentrouter.org/v1",
      client: "agentrouter" as const,
      suffix: "/responses",
    },
  ];
  for (const provider of providers) {
    configuration.AI_BASE_URL = provider.base;
    configuration.AI_CLIENT = provider.client;
    await expect(
      openAIJSON("Return JSON only.", {}, "TEST_FIXTURE_MODEL", 512),
    ).resolves.toEqual({ ok: true });
    const call = fetch.mock.calls.at(-1)!;
    expect(call[0]).toBe(provider.base + provider.suffix);
    const headers = call[1].headers as Record<string, string>;
    if (provider.client === "agentrouter")
      expect(headers["X-Title"]).toBe("Roo Code");
    else expect(headers).not.toHaveProperty("X-Title");
  }
});

it("reports Groq authentication failures without echoing credentials or upstream text", async () => {
  for (const status of [401, 403]) {
    const fetch = vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          error: {
            message: "TEST FIXTURE upstream diagnostic TEST_FIXTURE_CREDENTIAL",
          },
        }),
        { status },
      ),
    );
    vi.stubGlobal("fetch", fetch);
    const failure = await openAIJSON(
      "Return JSON only.",
      {},
      "TEST_FIXTURE_MODEL",
    ).catch((error) => error);
    if (!(failure instanceof Error))
      throw new Error("Expected a Groq authentication failure.");
    expect(failure).toMatchObject({ statusCode: 502, code: "AI_AUTH" });
    expect(failure.message).not.toContain("TEST_FIXTURE_CREDENTIAL");
    expect(failure.message).not.toContain("upstream diagnostic");
  }
});

it("reports Groq quota or rate limits without exposing the request credential", async () => {
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          error: {
            message: "TEST FIXTURE upstream limit TEST_FIXTURE_CREDENTIAL",
          },
        }),
        { status: 429 },
      ),
    ),
  );
  const failure = await openAIJSON(
    "Return JSON only.",
    {},
    "TEST_FIXTURE_MODEL",
  ).catch((error) => error);
  if (!(failure instanceof Error))
    throw new Error("Expected a Groq quota failure.");
  expect(failure).toMatchObject({ statusCode: 429, code: "AI_QUOTA" });
  expect(failure.message).not.toContain("TEST_FIXTURE_CREDENTIAL");
});

it("rejects malformed JSON and absent content rather than returning a successful result", async () => {
  for (const create of [
    () => chatResponse("TEST FIXTURE not JSON"),
    () => new Response(JSON.stringify({ choices: [{ message: {} }] })),
  ]) {
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(async () => create()),
    );
    await expect(
      openAIJSON("Return JSON only.", {}, "TEST_FIXTURE_MODEL"),
    ).rejects.toMatchObject({ statusCode: 502, code: "AI_INVALID_OUTPUT" });
  }
});

it("does not call Groq when no server credential is configured", async () => {
  configuration.AI_API_KEY = "";
  const fetch = vi.fn();
  vi.stubGlobal("fetch", fetch);
  await expect(
    openAIJSON("Return JSON only.", {}, "TEST_FIXTURE_MODEL"),
  ).rejects.toMatchObject({
    statusCode: 503,
    code: "TRANSLATION_NOT_CONFIGURED",
  });
  expect(fetch).not.toHaveBeenCalled();
});
