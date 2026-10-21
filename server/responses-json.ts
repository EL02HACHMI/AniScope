import { AppError } from "./lib.js";

export interface ResponsesJSONOptions {
  baseUrl: string;
  apiKey: string;
  model: string;
  headers?: Record<string, string>;
  maxTokens?: number;
  timeoutMs?: number;
  reasoning?: unknown;
}

function safeValue(value: unknown) {
  return typeof value === "string" && /^[a-zA-Z0-9_.-]{1,80}$/.test(value)
    ? value
    : null;
}

/**
 * Calls an OpenAI-compatible Responses API endpoint and returns validated JSON.
 * The API key and endpoint stay on the server.
 */
export async function responsesJSON(
  instructions: string,
  data: unknown,
  options: ResponsesJSONOptions,
): Promise<unknown> {
  const base = options.baseUrl.replace(/\/$/, "");
  const response = await fetch(`${base}/responses`, {
    method: "POST",
    headers: {
      "Content-Type": "application/json",
      Authorization: `Bearer ${options.apiKey}`,
      ...options.headers,
    },
    body: JSON.stringify({
      model: options.model,
      instructions,
      // JSON mode validates the input messages themselves, not only instructions.
      input: JSON.stringify({ outputFormat: "json", data }),
      store: false,
      max_output_tokens: options.maxTokens ?? 8000,
      ...(options.reasoning ? { reasoning: options.reasoning } : {}),
      text: { format: { type: "json_object" } },
    }),
    signal: AbortSignal.timeout(options.timeoutMs ?? 60000),
  });
  if (!response.ok) {
    const failure = await response.json().catch(() => null);
    const details = [
      safeValue(failure?.error?.code),
      safeValue(failure?.error?.param),
    ]
      .filter(Boolean)
      .join(", ");
    const status =
      response.status === 401 || response.status === 403
        ? 502
        : response.status === 429
          ? 429
          : 502;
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
          : `AI provider: HTTP ${response.status}${details ? ` (${details})` : ""}.`;
    throw new AppError(status, message, code);
  }
  const body = await response.json();
  if (body?.error || (body?.status && body.status !== "completed"))
    throw new AppError(
      502,
      "Incomplete AI response. No content was validated.",
      "AI_INVALID_OUTPUT",
    );
  const output =
    typeof body?.output_text === "string"
      ? body.output_text
      : (body?.output
          ?.flatMap((item: any) => item.content || [])
          .filter((part: any) => part.type === "output_text")
          .map((part: any) => part.text)
          .join("") ?? "");
  try {
    return JSON.parse(output);
  } catch {
    throw new AppError(
      502,
      "Invalid AI response or service unavailable.",
      "AI_INVALID_OUTPUT",
    );
  }
}
