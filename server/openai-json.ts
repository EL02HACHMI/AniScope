import { env } from "./config.js";
import { AppError } from "./lib.js";
import { responsesJSON } from "./responses-json.js";
import { agentRouterHeaders } from "./provider-headers.js";
import { chatOptions } from "./chat-options.js";

const agentRouter = () =>
  env.AI_CLIENT === "agentrouter" ||
  /(^|\.)agentrouter\./i.test(new URL(env.AI_BASE_URL).hostname);

async function chatCompletionsJSON(
  instructions: string,
  data: unknown,
  model: string,
  maxTokens: number,
): Promise<unknown> {
  const base = env.AI_BASE_URL.replace(/\/$/, "");
  const response = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${env.AI_API_KEY}`,
    },
    body: JSON.stringify({
      model,
      messages: [
        { role: "system", content: instructions },
        {
          role: "user",
          content: JSON.stringify({ outputFormat: "json", data }),
        },
      ],
      temperature: 0,
      ...chatOptions(base, model, maxTokens, env.AI_MAX_OUTPUT_TOKENS),
      response_format: { type: "json_object" },
    }),
    signal: AbortSignal.timeout(60000),
  });
  if (!response.ok) {
    const status = response.status === 429 ? 429 : 502;
    const code =
      response.status === 401 || response.status === 403
        ? "AI_AUTH"
        : response.status === 429
          ? "AI_QUOTA"
          : "AI_PROVIDER_ERROR";
    const message =
      code === "AI_AUTH"
        ? "The AI provider refused authentication or authorization."
        : code === "AI_QUOTA"
          ? "The AI provider quota or credit is exhausted."
          : `AI provider: HTTP ${response.status}.`;
    throw new AppError(status, message, code);
  }
  const body = await response.json();
  const output = body?.choices?.[0]?.message?.content;
  if (typeof output !== "string")
    throw new AppError(502, "Invalid AI response.", "AI_INVALID_OUTPUT");
  try {
    return JSON.parse(output);
  } catch {
    throw new AppError(502, "Invalid AI response.", "AI_INVALID_OUTPUT");
  }
}

// Credentials and model configuration stay exclusively on the server.
export async function openAIJSON(
  instructions: string,
  data: unknown,
  model: string,
  maxTokens = 8000,
): Promise<unknown> {
  if (!env.AI_API_KEY)
    throw new AppError(
      503,
      "AI is unavailable: configure an API key on the server.",
      "TRANSLATION_NOT_CONFIGURED",
    );
  if (
    ["generativelanguage.googleapis.com", "api.groq.com"].includes(
      new URL(env.AI_BASE_URL).hostname,
    )
  )
    return chatCompletionsJSON(instructions, data, model, maxTokens);
  const useAgentRouter = agentRouter();
  return responsesJSON(instructions, data, {
    baseUrl: env.AI_BASE_URL,
    apiKey: env.AI_API_KEY,
    model,
    headers: useAgentRouter ? agentRouterHeaders : undefined,
    maxTokens,
    timeoutMs: 60000,
    reasoning: model.startsWith("gpt-6") ? { effort: "none" } : undefined,
  });
}
