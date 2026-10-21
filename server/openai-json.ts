import { env } from "./config.js";
import { AppError } from "./lib.js";
import { responsesJSON } from "./responses-json.js";
import { agentRouterHeaders } from "./provider-headers.js";

const agentRouter = () =>
  env.AI_CLIENT === "agentrouter" ||
  /(^|\.)agentrouter\./i.test(new URL(env.AI_BASE_URL).hostname);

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
