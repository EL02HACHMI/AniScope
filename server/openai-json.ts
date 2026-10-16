import { env } from "./config.js";
import { AppError } from "./lib.js";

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
  const response = await fetch("https://api.openai.com/v1/responses", {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${env.AI_API_KEY}`,
    },
    body: JSON.stringify({
      model,
      instructions,
      input: JSON.stringify(data),
      store: false,
      max_output_tokens: maxTokens,
      ...(model === "gpt-6-luna" ? { reasoning: { effort: "none" } } : {}),
      text: { format: { type: "json_object" } },
    }),
    signal: AbortSignal.timeout(60000),
  });
  if (!response.ok)
    throw new AppError(
      502,
      `Fournisseur IA : HTTP ${response.status}.`,
      "AI_PROVIDER_ERROR",
    );
  const body = await response.json();
  if (body.status !== "completed")
    throw new AppError(
      502,
      "Réponse IA incomplète. Aucun texte traduit n’a été validé.",
      "AI_INVALID_OUTPUT",
    );
  const output = body.output
    ?.flatMap((item: any) => item.content || [])
    .filter((part: any) => part.type === "output_text")
    .map((part: any) => part.text)
    .join("");
  try {
    return JSON.parse(output || "");
  } catch {
    throw new AppError(
      502,
      "Réponse IA invalide ou service indisponible.",
      "AI_INVALID_OUTPUT",
    );
  }
}
