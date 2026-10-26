import type { Review } from "../src/shared/types.js";
import { AppError } from "./lib.js";

export interface CommunityQuote {
  quoteId: string;
  reviewId: string;
  quote: string;
}

const sentences = new Intl.Segmenter("en", { granularity: "sentence" });

/** Keep an exact source substring, including its original spelling. */
function boundedQuote(segment: string): string {
  const trimmed = segment.trim();
  if (trimmed.length <= 300) return trimmed;
  let prefix = trimmed.slice(0, 300);
  // Avoid cutting a surrogate pair at the character limit.
  if (/[\uD800-\uDBFF]$/.test(prefix)) prefix = prefix.slice(0, -1);
  const boundary = prefix.search(/\s+\S*$/u);
  return (boundary >= 12 ? prefix.slice(0, boundary) : prefix).trimEnd();
}

/** Prepare at most three literal, bounded sentence excerpts per review. */
export function prepareCommunityQuotes(reviews: Review[]): CommunityQuote[] {
  const quotes: CommunityQuote[] = [];
  for (const review of reviews) {
    const text = review.text || "";
    const seen = new Set<string>();
    const selected: string[] = [];
    const add = (segment: string) => {
      const quote = boundedQuote(segment);
      if (
        selected.length < 3 &&
        quote.length >= 12 &&
        quote.length <= 300 &&
        text.includes(quote) &&
        !seen.has(quote)
      ) {
        seen.add(quote);
        selected.push(quote);
      }
    };
    const paragraphs = text.split(/(?:\r?\n){2,}/u);
    for (const paragraph of paragraphs) {
      for (const sentence of sentences.segment(paragraph)) {
        add(sentence.segment);
        if (selected.length === 3) break;
      }
      if (selected.length === 3) break;
    }
    // Short sentences can still form a useful literal paragraph excerpt.
    if (!selected.length) paragraphs.forEach(add);
    for (const quote of selected) {
      quotes.push({ quoteId: `q${quotes.length + 1}`, reviewId: review.id, quote });
    }
  }
  return quotes;
}

/** Let the model select evidence identifiers instead of rewriting quotations. */
export function communityStructuredFormat(
  quotes: CommunityQuote[],
  candidateIds: string[],
) {
  const quoteIds = [...new Set(quotes.map((quote) => quote.quoteId))];
  if (!quoteIds.length)
    throw new AppError(
      502,
      "No source quotes are available for structured community analysis.",
      "AI_INVALID_EVIDENCE",
    );
  const citation = {
    type: "object",
    properties: { quoteId: { type: "string", enum: quoteIds } },
    required: ["quoteId"],
    additionalProperties: false,
  };
  const claim = {
    type: "object",
    properties: {
      text: { type: "string" },
      citations: { type: "array", items: citation },
    },
    required: ["text", "citations"],
    additionalProperties: false,
  };
  const nullableClaim = { anyOf: [claim, { type: "null" }] };
  const candidates = [...new Set(candidateIds)];
  const comparison = candidates.length
    ? {
        anyOf: [
          {
            type: "object",
            properties: {
              animeId: { type: "string", enum: candidates },
              sharedGenres: { type: "array", items: { type: "string" } },
              argument: claim,
            },
            required: ["animeId", "sharedGenres", "argument"],
            additionalProperties: false,
          },
          { type: "null" },
        ],
      }
    : { type: "null" };
  return {
    name: "aniworth_community" as const,
    schema: {
      type: "object",
      properties: {
        consensus: claim,
        loved: { type: "array", items: claim },
        shortcomings: { type: "array", items: claim },
        forWhom: nullableClaim,
        skipIf: nullableClaim,
        comparison,
        seo: {
          type: "object",
          properties: { hook: claim, summary: claim },
          required: ["hook", "summary"],
          additionalProperties: false,
        },
      },
      required: [
        "consensus", "loved", "shortcomings", "forWhom", "skipIf", "comparison", "seo",
      ],
      additionalProperties: false,
    },
  };
}

/** Expand only an unambiguous quote selected from the supplied evidence map. */
export function expandCommunityQuotes(
  output: unknown,
  quotes: CommunityQuote[],
): unknown {
  const known = new Map<string, CommunityQuote>();
  for (const quote of quotes) {
    const previous = known.get(quote.quoteId);
    if (previous && (previous.reviewId !== quote.reviewId || previous.quote !== quote.quote))
      throw new AppError(502, "An evidence quote identifier is ambiguous.", "AI_INVALID_EVIDENCE");
    known.set(quote.quoteId, quote);
  }
  const expandCitation = (value: unknown): unknown => {
    if (!value || typeof value !== "object" || Array.isArray(value)) return value;
    const citation = value as Record<string, unknown>;
    if (typeof citation.quoteId !== "string") {
      // The structured contract never permits model-owned raw quotations.
      if ("reviewId" in citation || "quote" in citation)
        throw new AppError(502, "A citation must select a supplied quote identifier.", "AI_INVALID_EVIDENCE");
      return value;
    }
    const evidence = known.get(citation.quoteId);
    if (!evidence)
      throw new AppError(502, "A citation references an unknown source quote.", "AI_INVALID_EVIDENCE");
    // Preserve malformed extra fields for the public draft schema to reject.
    if (Object.keys(citation).length !== 1) return value;
    return { reviewId: evidence.reviewId, quote: evidence.quote };
  };
  const walk = (value: unknown): unknown => {
    if (Array.isArray(value)) return value.map(walk);
    if (!value || typeof value !== "object") return value;
    return Object.fromEntries(
      Object.entries(value).map(([key, child]) => [
        key,
        key === "citations" && Array.isArray(child)
          ? child.map(expandCitation)
          : walk(child),
      ]),
    );
  };
  return walk(output);
}
