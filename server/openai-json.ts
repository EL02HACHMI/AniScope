import { env } from "./config.js";
import { AppError } from "./lib.js";
import { responsesJSON } from "./responses-json.js";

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
      "Traduction indisponible : clé OpenAI à configurer sur le serveur.",
      "TRANSLATION_NOT_CONFIGURED",
    );
  return responsesJSON(instructions, data, {
    baseUrl: "https://api.openai.com/v1",
    apiKey: env.AI_API_KEY,
    model,
    maxTokens,
    timeoutMs: 60000,
    reasoning: model === "gpt-6-luna" ? { effort: "none" } : undefined,
  });
}
