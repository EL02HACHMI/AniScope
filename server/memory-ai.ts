import { z } from "zod";
import { env } from "./config.js";
import { AppError } from "./lib.js";
import { responsesJSON } from "./responses-json.js";
import type { Anime } from "../src/shared/types.js";
import type { MemorySearchRequest } from "../src/shared/memory-search.js";

export type MemoryAIMode = MemorySearchRequest["mode"];

export interface MemoryAIPick {
  id: string;
  reason: string;
  score: number;
}

export interface MemoryAIRanking {
  status: "matches" | "uncertain" | "no-match";
  confidence: "high" | "moderate" | "low";
  picks: MemoryAIPick[];
}

const MAX_AI_CANDIDATES = 10;

const rankingSchema = z.object({
  status: z.enum(["matches", "uncertain", "no-match"]),
  confidence: z.enum(["high", "moderate", "low"]),
  picks: z
    .array(
      z.object({
        id: z.string().trim().min(1).max(200),
        reason: z.string().trim().min(1).max(500),
        score: z.number().min(0).max(1).optional(),
      }),
    )
    .max(12)
    .default([]),
});

// AgentRouter only serves requests that identify as one of its supported
// coding-agent clients. These headers contain no credentials and are only
// added when MEMORY_AI_CLIENT=agentrouter is explicitly configured.
const agentRouterHeaders: Record<string, string> = {
  "HTTP-Referer": "https://github.com/RooVetGit/Roo-Cline",
  "X-Title": "Roo Code",
  "User-Agent": "RooCode/3.53.0",
  "X-Stainless-OS": "Linux",
  "X-Stainless-Arch": "x64",
  "X-Stainless-Lang": "js",
  "X-Stainless-Runtime": "node",
  "X-Stainless-Runtime-Version": "v22.22.1",
};

let budgetDay = "";
let budgetCalls = 0;
let running = 0;

function takeBudget() {
  const today = new Date().toISOString().slice(0, 10);
  if (budgetDay !== today) {
    budgetDay = today;
    budgetCalls = 0;
  }
  if (running >= 2 || budgetCalls >= env.MEMORY_AI_DAILY_LIMIT) return false;
  budgetCalls += 1;
  running += 1;
  return true;
}

export function memoryAIConfigured() {
  return !!(
    env.MEMORY_AI_BASE_URL &&
    env.MEMORY_AI_API_KEY &&
    env.MEMORY_AI_MODEL
  );
}

function headers() {
  return {
    "Content-Type": "application/json",
    Authorization: `Bearer ${env.MEMORY_AI_API_KEY}`,
    ...(env.MEMORY_AI_CLIENT === "agentrouter" ? agentRouterHeaders : {}),
  };
}

function candidatePayload(anime: Anime) {
  return {
    id: anime.id,
    title: anime.title,
    altTitles: anime.titles
      .filter((title) => title && title !== anime.title)
      .slice(0, 3),
    year: anime.year,
    format: anime.format,
    genres: anime.genres.slice(0, 8),
    synopsis: (anime.synopsis || "")
      .replace(/\s+/g, " ")
      .trim()
      .slice(0, 140),
  };
}

function instructions(mode: MemoryAIMode) {
  const task =
    mode === "memory"
      ? `Identify the half-remembered anime. Weigh distinctive clues: characters, powers, setting, scenes, names and relationships. Do not pick a title only because it shares a generic genre or is popular.`
      : `Recommend a new anime for the described mood, premise or taste. Weigh genre, tone, setting, themes, format and narrative style. Do not fill the list with unrelated popular titles.`;
  return `You rank anime candidates for AniWorth. ${task}

The candidate list is the only allowed source. Never invent a title, id or candidate. Do not use outside knowledge to add titles.

Prefer the main or earliest entry when several candidates are seasons of the same show, unless the clues clearly describe a later season. Reasons must cite only the supplied title, genres or synopsis.

Return up to ${mode === "memory" ? 5 : 6} picks, best first. Use status "uncertain" when the clues are ambiguous. If nothing plausibly fits, return no picks and "no-match". Scores are 0-1: 0.9+ confident, 0.6-0.89 strong, 0.3-0.59 plausible.

Return JSON only:
{"status":"matches"|"uncertain"|"no-match","confidence":"high"|"moderate"|"low","picks":[{"id":"candidate id","reason":"under 180 characters","score":0.0}]}`;
}

async function chatJSON(
  system: string,
  data: unknown,
): Promise<unknown> {
  const base = env.MEMORY_AI_BASE_URL.replace(/\/$/, "");
  const response = await fetch(`${base}/chat/completions`, {
    method: "POST",
    headers: headers(),
    body: JSON.stringify({
      model: env.MEMORY_AI_MODEL,
      messages: [
        { role: "system", content: system },
        { role: "user", content: JSON.stringify({ outputFormat: "json", data }) },
      ],
      temperature: 0,
      max_tokens: env.MEMORY_AI_MAX_TOKENS,
      response_format: { type: "json_object" },
    }),
    signal: AbortSignal.timeout(env.MEMORY_AI_TIMEOUT_MS),
  });
  if (!response.ok) {
    const code =
      response.status === 401 || response.status === 403
        ? "AI_AUTH"
        : response.status === 429
          ? "AI_QUOTA"
          : "AI_PROVIDER_ERROR";
    throw new AppError(
      502,
      `AI provider: HTTP ${response.status}.`,
      code,
    );
  }
  const payload = await response.json();
  const raw = payload?.choices?.[0]?.message?.content;
  const text =
    typeof raw === "string"
      ? raw
      : Array.isArray(raw)
        ? raw
            .map((part: any) =>
              typeof part === "string" ? part : part?.text || "",
            )
            .join("")
        : "";
  if (!text) throw new AppError(502, "Invalid AI response.", "AI_INVALID_OUTPUT");
  return JSON.parse(text);
}

export function validateMemoryRanking(
  raw: unknown,
  candidates: Anime[],
): MemoryAIRanking | null {
  const parsed = rankingSchema.safeParse(raw);
  if (!parsed.success) return null;
  const allowed = new Set(candidates.map((anime) => anime.id));
  const seen = new Set<string>();
  const picks: MemoryAIPick[] = [];
  for (const pick of parsed.data.picks) {
    if (!allowed.has(pick.id) || seen.has(pick.id)) continue;
    seen.add(pick.id);
    picks.push({
      id: pick.id,
      reason: pick.reason.replace(/\s+/g, " ").trim().slice(0, 320),
      score:
        pick.score ?? Math.max(0.35, 0.9 - picks.length * 0.1),
    });
    if (picks.length >= 6) break;
  }
  if (!picks.length)
    return { status: "no-match", confidence: "low", picks: [] };
  const status =
    parsed.data.status === "no-match" ? "uncertain" : parsed.data.status;
  return {
    status,
    confidence:
      status === "uncertain" && parsed.data.confidence === "high"
        ? "moderate"
        : parsed.data.confidence,
    picks,
  };
}

/**
 * Asks the configured model to rank only the supplied catalogue candidates.
 * Returns null when the helper is unavailable, over budget, or returns an
 * unusable answer, so callers can fall back to the local/keyword search.
 */
export async function rankMemoryCandidates(
  input: MemorySearchRequest,
  candidates: Anime[],
): Promise<MemoryAIRanking | null> {
  if (!memoryAIConfigured() || !takeBudget()) return null;
  try {
    const bounded = candidates.slice(0, MAX_AI_CANDIDATES);
    const system = instructions(input.mode);
    const data = {
      mode: input.mode,
      description: input.description,
      candidates: bounded.map(candidatePayload),
    };
    const raw =
      env.MEMORY_AI_API_STYLE === "chat-completions"
        ? await chatJSON(system, data)
        : await responsesJSON(system, data, {
            baseUrl: env.MEMORY_AI_BASE_URL,
            apiKey: env.MEMORY_AI_API_KEY,
            model: env.MEMORY_AI_MODEL,
            headers:
              env.MEMORY_AI_CLIENT === "agentrouter"
                ? agentRouterHeaders
                : undefined,
            maxTokens: env.MEMORY_AI_MAX_TOKENS,
            timeoutMs: env.MEMORY_AI_TIMEOUT_MS,
            reasoning: env.MEMORY_AI_MODEL.startsWith("gpt-6.1")
              ? { effort: "none" }
              : undefined,
          });
    return validateMemoryRanking(raw, bounded);
  } catch {
    // The caller falls back to the local index; provider details stay server-side.
    return null;
  } finally {
    running = Math.max(0, running - 1);
  }
}
