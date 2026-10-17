import { localAIAvailable, encodeTexts } from "./local-ai.js";
import { search } from "./catalog.js";
import { AppError } from "./lib.js";
import type { Anime } from "../src/shared/types.js";
import type {
  MemorySearchRequest,
  MemorySearchResponse,
} from "../src/shared/memory-search.js";

const stopWords = new Set([
  "avec",
  "dans",
  "des",
  "elle",
  "est",
  "les",
  "où",
  "qui",
  "sur",
  "the",
  "and",
  "with",
  "from",
  "that",
  "this",
  "من",
  "في",
  "مع",
  "الذي",
  "التي",
]);

function terms(description: string) {
  return [
    ...new Set(
      description
        .toLocaleLowerCase()
        .normalize("NFKD")
        .replace(/\p{M}/gu, "")
        .match(/[\p{L}\p{N}]{3,}/gu)
        ?.filter((term) => !stopWords.has(term)) || [],
    ),
  ].slice(0, 12);
}

function textOf(anime: Anime) {
  return [anime.title, ...anime.titles, anime.synopsis, ...anime.genres]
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

export async function searchFromMemory(
  input: MemorySearchRequest,
): Promise<MemorySearchResponse> {
  const pages = await Promise.all(
    [1, 2, 3, 4].map((page) =>
      search({
        page,
        limit: 24,
        sort: "popular",
      }),
    ),
  );
  const catalogue = {
    items: [
      ...new Map(
        pages
          .flatMap((page) => page.items)
          .map((anime) => [anime.malId ? `mal:${anime.malId}` : anime.id, anime]),
      ).values(),
    ],
  };
  if (!catalogue.items.length)
    throw new AppError(
      503,
      "Le catalogue est momentanément indisponible.",
      "CATALOG_UNAVAILABLE",
    );
  const candidates = catalogue.items;
  const collectedAt = new Date().toISOString();
  const hasAmbiguousLanguage =
    /\b(maybe|perhaps|or|both|no|not|without|either)\b/i.test(
      input.description,
    );
  if (localAIAvailable()) {
    const vectors = await encodeTexts([
      input.description,
      ...candidates.map(textOf),
    ]);
    const query = vectors[0];
    const cosine = (a: number[], b: number[]) =>
      a.reduce((total, value, index) => total + value * b[index], 0);
    const ranked = candidates
      .map((anime, index) => {
        const similarity = Math.max(
          0,
          Math.min(1, cosine(query, vectors[index + 1])),
        );
        const lexical = keywordScore(input.description, anime);
        return {
          anime,
          similarity: similarity * 0.7 + lexical.score * 0.3,
          matched: lexical.matched,
          semantic: similarity,
        };
      })
      .sort((a, b) => b.similarity - a.similarity)
      .filter(
        ({ similarity, semantic: semanticScore, matched }) =>
          similarity >= 0.34 &&
          (semanticScore >= 0.72 || matched.length > 0),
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
      method: "local-semantic",
      status,
      confidence:
        status !== "matches"
          ? "low"
          : ranked[0]?.similarity >= 0.65
            ? "high"
            : "moderate",
      catalogueSize: candidates.length,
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
  const ranked = candidates
    .map((anime) => ({ anime, ...keywordScore(input.description, anime) }))
    .filter(({ score }) => score >= 0.2)
    .sort((a, b) => b.score - a.score)
    .slice(0, 8);
  const status =
    ranked.length === 0
      ? "no-match"
      : ranked.length === 1 || ranked[0].score - (ranked[1]?.score || 0) >= 0.15
        ? "matches"
        : "uncertain";
  return {
    method: "catalogue-keyword",
    status,
    confidence: status === "matches" ? "moderate" : "low",
    catalogueSize: candidates.length,
    collectedAt,
    ...(status === "uncertain"
      ? {
          warning:
            "The leading keyword matches are close together. The description is not sufficient to identify one anime reliably.",
        }
      : {}),
    warning:
      "The local semantic model is unavailable: results only use words found in the catalogue.",
    items: ranked.map(({ anime, score, matched }) => ({
      ...anime,
      similarity: score,
      match: `Catalogue keyword match: ${matched.join(", ")}.`,
    })),
  };
}
