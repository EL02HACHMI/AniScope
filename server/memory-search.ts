import { createHash } from "node:crypto";
import { localAIAvailable, encodeTexts } from "./local-ai.js";
import { search } from "./catalog.js";
import { AppError } from "./lib.js";
import {
  memoryAIConfigured,
  rankMemoryCandidates,
  type MemoryAIRanking,
} from "./memory-ai.js";
import type { Anime } from "../src/shared/types.js";
import type {
  MemorySearchRequest,
  MemorySearchResponse,
} from "../src/shared/memory-search.js";

const MAX_CANDIDATES = 120;
const MAX_AI_SHORTLIST = 10;

const stopWords = new Set([
  "about",
  "after",
  "again",
  "all",
  "also",
  "always",
  "and",
  "anime",
  "another",
  "any",
  "are",
  "avec",
  "because",
  "been",
  "before",
  "being",
  "both",
  "but",
  "can",
  "could",
  "dans",
  "des",
  "did",
  "does",
  "doing",
  "during",
  "elle",
  "est",
  "even",
  "ever",
  "every",
  "for",
  "from",
  "had",
  "has",
  "have",
  "here",
  "how",
  "into",
  "its",
  "just",
  "know",
  "les",
  "like",
  "made",
  "make",
  "many",
  "maybe",
  "more",
  "most",
  "much",
  "must",
  "never",
  "not",
  "now",
  "off",
  "once",
  "one",
  "only",
  "or",
  "other",
  "our",
  "out",
  "over",
  "own",
  "people",
  "perhaps",
  "really",
  "remember",
  "said",
  "same",
  "see",
  "she",
  "should",
  "show",
  "some",
  "someone",
  "something",
  "still",
  "such",
  "than",
  "that",
  "the",
  "their",
  "them",
  "then",
  "there",
  "these",
  "they",
  "thing",
  "think",
  "this",
  "those",
  "through",
  "too",
  "under",
  "until",
  "very",
  "want",
  "was",
  "watch",
  "way",
  "were",
  "what",
  "when",
  "where",
  "which",
  "while",
  "who",
  "why",
  "will",
  "with",
  "without",
  "would",
  "you",
  "your",
  "من",
  "في",
  "مع",
  "الذي",
  "التي",
]);

function terms(description: string) {
  const found = [
    ...new Set(
      description
        .toLocaleLowerCase()
        .normalize("NFKD")
        .replace(/\p{M}/gu, "")
        .match(/[\p{L}\p{N}]{3,}/gu)
        ?.filter((term) => !stopWords.has(term)) || [],
    ),
  ];
  // Distinctive words first: long clues usually carry more signal than
  // generic words such as "boy" or "joins".
  return found.sort((a, b) => b.length - a.length).slice(0, 12);
}

function textOf(anime: Anime) {
  return [
    anime.title,
    ...anime.titles.slice(0, 3),
    (anime.synopsis || "").slice(0, 500),
    ...anime.genres,
  ]
    .filter(Boolean)
    .join(" ");
}

function keywordScore(description: string, anime: Anime) {
  const haystack = textOf(anime).toLocaleLowerCase();
  const requested = terms(description);
  const matched = requested.filter((term) => haystack.includes(term));
  return {
    score: matched.length / Math.max(requested.length, 1),
    matched,
  };
}

function localizedMatch(semantic: number, matched: string[]) {
  const termsText = matched.length
    ? ` Matching catalogue terms: ${matched.join(", ")}.`
    : "";
  return `${semantic >= 0.5 ? "Strong" : "Possible"} semantic match.${termsText}`;
}

function withWarning(
  response: MemorySearchResponse,
  warning?: string,
): MemorySearchResponse {
  if (!warning) return response;
  return {
    ...response,
    warning: [response.warning, warning].filter(Boolean).join(" "),
  };
}

function popularityOf(anime: Anime) {
  return anime.popularity ?? -1;
}

async function collectCandidates(input: MemorySearchRequest) {
  const keywords = terms(input.description).slice(
    0,
    input.mode === "memory" ? 2 : 1,
  );
  const targeted = keywords.map((q) =>
    search({
      q,
      page: 1,
      limit: 12,
      sort: "popular",
    }),
  );
  const popularPages = input.mode === "memory" ? [1, 2] : [1, 2, 3];
  const popular = popularPages.map((page) =>
    search({
      page,
      limit: 24,
      sort: "popular",
    }),
  );
  const results = await Promise.allSettled([...targeted, ...popular]);
  const items = results.flatMap((result) =>
    result.status === "fulfilled" ? result.value.items : [],
  );
  if (!items.length)
    throw new AppError(
      503,
      "Le catalogue est momentanément indisponible.",
      "CATALOG_UNAVAILABLE",
    );
  return [
    ...new Map(
      items.map((anime) => [
        anime.malId ? `mal:${anime.malId}` : anime.id,
        anime,
      ]),
    ).values(),
  ].slice(0, MAX_CANDIDATES);
}

interface ScoredCandidate {
  anime: Anime;
  similarity: number;
  matched: string[];
  semantic: number;
}

async function scoreCandidates(
  input: MemorySearchRequest,
  candidates: Anime[],
): Promise<{
  method: "local-semantic" | "catalogue-keyword";
  scores: ScoredCandidate[];
}> {
  if (localAIAvailable()) {
    const vectors = await encodeTexts([
      input.description,
      ...candidates.map(textOf),
    ]);
    const query = vectors[0];
    const cosine = (a: number[], b: number[]) =>
      a.reduce((total, value, index) => total + value * b[index], 0);
    const scores = candidates
      .map((anime, index) => {
        const semantic = Math.max(
          0,
          Math.min(1, cosine(query, vectors[index + 1])),
        );
        const lexical = keywordScore(input.description, anime);
        return {
          anime,
          similarity: semantic * 0.7 + lexical.score * 0.3,
          matched: lexical.matched,
          semantic,
        };
      })
      .sort((a, b) => b.similarity - a.similarity);
    return { method: "local-semantic", scores };
  }
  const scores = candidates
    .map((anime) => {
      const lexical = keywordScore(input.description, anime);
      return {
        anime,
        similarity: lexical.score,
        matched: lexical.matched,
        semantic: 0,
      };
    })
    .sort(
      (a, b) =>
        b.similarity - a.similarity ||
        popularityOf(b.anime) - popularityOf(a.anime),
    );
  return { method: "catalogue-keyword", scores };
}

function buildLocalResponse(
  input: MemorySearchRequest,
  method: "local-semantic" | "catalogue-keyword",
  scores: ScoredCandidate[],
  collectedAt: string,
): MemorySearchResponse {
  const hasAmbiguousLanguage =
    /\b(maybe|perhaps|or|both|no|not|without|either|could|might|something)\b/i.test(
      input.description,
    );
  if (method === "local-semantic") {
    const ranked = scores
      .filter(
        ({ similarity, semantic, matched }) =>
          similarity >= 0.34 &&
          (semantic >= 0.72 || matched.length > 0),
      )
      .slice(0, 8);
    const status =
      ranked.length === 0
        ? "no-match"
        : ranked.length === 1
          ? hasAmbiguousLanguage
            ? "uncertain"
            : "matches"
          : !hasAmbiguousLanguage &&
              ranked[0].similarity - (ranked[1]?.similarity || 0) >= 0.08
            ? "matches"
            : "uncertain";
    return {
      method,
      status,
      confidence:
        status !== "matches"
          ? "low"
          : ranked[0]?.similarity >= 0.65
            ? "high"
            : "moderate",
      catalogueSize: scores.length,
      collectedAt,
      ...(status === "uncertain"
        ? {
            warning:
              "The leading matches are close together. The description is not sufficient to identify one anime reliably.",
          }
        : {}),
      items: ranked.map(({ anime, similarity, matched }) => ({
        ...anime,
        similarity,
        match: localizedMatch(similarity, matched),
      })),
    };
  }
  const ranked = scores
    .filter(({ similarity }) => similarity >= 0.2)
    .slice(0, 8);
  const status =
    ranked.length === 0
      ? "no-match"
      : ranked.length === 1 || ranked[0].similarity - (ranked[1]?.similarity || 0) >= 0.15
        ? "matches"
        : "uncertain";
  return {
    method,
    status,
    confidence: status === "matches" ? "moderate" : "low",
    catalogueSize: scores.length,
    collectedAt,
    warning: [
      "The local semantic model is unavailable: results only use words found in the catalogue.",
      status === "uncertain"
        ? "The leading keyword matches are close together. The description is not sufficient to identify one anime reliably."
        : "",
    ]
      .filter(Boolean)
      .join(" "),
    items: ranked.map(({ anime, similarity, matched }) => ({
      ...anime,
      similarity,
      match: `Catalogue keyword match: ${matched.join(", ")}.`,
    })),
  };
}

function shortlistForAI(
  input: MemorySearchRequest,
  method: "local-semantic" | "catalogue-keyword",
  scores: ScoredCandidate[],
) {
  const selected: Anime[] = [];
  const seen = new Set<string>();
  const add = (anime: Anime) => {
    if (seen.has(anime.id) || selected.length >= MAX_AI_SHORTLIST) return;
    seen.add(anime.id);
    selected.push(anime);
  };
  const primary =
    method === "local-semantic"
      ? input.mode === "story"
        ? 7
        : MAX_AI_SHORTLIST
      : input.mode === "story"
        ? 6
        : 7;
  for (const scored of scores.slice(0, primary)) add(scored.anime);
  // Story recommendations benefit from well-known titles; keyword-only
  // searches also need a popularity backfill when the wording is vague.
  if (
    method === "catalogue-keyword" ||
    input.mode === "story"
  ) {
    const popular = [...scores].sort(
      (a, b) => popularityOf(b.anime) - popularityOf(a.anime),
    );
    for (const scored of popular) add(scored.anime);
  }
  return selected;
}

function aiResponse(
  ranking: MemoryAIRanking,
  input: MemorySearchRequest,
  shortlist: Anime[],
  catalogueSize: number,
  collectedAt: string,
): MemorySearchResponse {
  const byId = new Map(shortlist.map((anime) => [anime.id, anime]));
  const items = ranking.picks.flatMap((pick) => {
    const anime = byId.get(pick.id);
    if (!anime) return [];
    return [
      {
        ...anime,
        similarity: Math.max(0, Math.min(1, pick.score)),
        match: `${input.mode === "story" ? "Why it fits" : "Clue match"}: ${pick.reason}`,
      },
    ];
  });
  const status = items.length ? ranking.status : "no-match";
  return {
    method: "ai-assisted",
    status,
    confidence: items.length ? ranking.confidence : "low",
    catalogueSize,
    collectedAt,
    ...(status === "uncertain"
      ? {
          warning:
            "The AI-assisted matches are close together. The description is not sufficient to identify one anime reliably.",
        }
      : {}),
    items,
  };
}

interface PreparedSearch {
  local: MemorySearchResponse;
  shortlist: Anime[];
}

const CACHE_TTL_MS = 5 * 60 * 1000;
const CACHE_MAX_ENTRIES = 40;
const cache = new Map<
  string,
  { expiresAt: number; value: PreparedSearch }
>();

async function prepareSearch(
  input: MemorySearchRequest,
): Promise<PreparedSearch> {
  const key = createHash("sha256")
    .update(`${input.mode}\n${input.description}`)
    .digest("hex");
  const cached = cache.get(key);
  if (cached && cached.expiresAt > Date.now()) return cached.value;

  const candidates = await collectCandidates(input);
  // When AI refinement is configured, the local pass is a quick preview. Cap
  // the embedding workload so the first response does not wait on the whole
  // sampled catalogue; the refine pass still uses the best local candidates.
  const scoringCandidates =
    memoryAIConfigured() && candidates.length > 48
      ? candidates.slice(0, 48)
      : candidates;
  const collectedAt = new Date().toISOString();
  const { method, scores } = await scoreCandidates(input, scoringCandidates);
  const value = {
    local: buildLocalResponse(input, method, scores, collectedAt),
    shortlist: shortlistForAI(input, method, scores),
  };
  cache.set(key, { expiresAt: Date.now() + CACHE_TTL_MS, value });
  if (cache.size > CACHE_MAX_ENTRIES) {
    for (const [entryKey, entry] of cache)
      if (entry.expiresAt <= Date.now()) cache.delete(entryKey);
    while (cache.size > CACHE_MAX_ENTRIES) {
      const oldest = cache.keys().next().value;
      if (oldest === undefined) break;
      cache.delete(oldest);
    }
  }
  return value;
}

/** Fast local/keyword search. It never waits for an external AI provider. */
export async function searchFromMemory(
  input: MemorySearchRequest,
): Promise<MemorySearchResponse> {
  return (await prepareSearch(input)).local;
}

/**
 * Optional second pass that asks the configured model to rerank the locally
 * shortlisted candidates. The API route is separate so the client can show
 * local results immediately and refine them when the model answers.
 */
export async function refineFromMemory(
  input: MemorySearchRequest,
): Promise<MemorySearchResponse> {
  const prepared = await prepareSearch(input);
  if (!memoryAIConfigured()) return prepared.local;
  if (!prepared.shortlist.length)
    return withWarning(
      prepared.local,
      "AI assistance was unavailable for this search; results use the local catalogue index.",
    );
  const aiRanking = await rankMemoryCandidates(input, prepared.shortlist);
  if (!aiRanking)
    return withWarning(
      prepared.local,
      "AI assistance was unavailable for this search; results use the local catalogue index.",
    );
  return aiResponse(
    aiRanking,
    input,
    prepared.shortlist,
    prepared.local.catalogueSize,
    prepared.local.collectedAt,
  );
}
