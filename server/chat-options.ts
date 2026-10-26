/** Keep direct Groq requests within the operator's output budget. */
export function chatOptions(
  baseUrl: string,
  model: string,
  maxTokens: number,
  outputLimit: number,
) {
  return {
    max_tokens: Math.min(maxTokens, outputLimit),
    ...(new URL(baseUrl).hostname === "api.groq.com" &&
    ["openai/gpt-oss-120b", "openai/gpt-oss-20b"].includes(model)
      ? { reasoning_effort: "low" }
      : {}),
  };
}
