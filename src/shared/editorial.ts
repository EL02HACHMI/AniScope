import { z } from "zod";
import type { Review } from "./types.js";
import type { ArbitrationResult } from "./arbitration.js";

export const editorialRequestSchema = z
  .object({
    // English-only analysis policy: coerce legacy "fr"/"ar" values to "en".
    language: z
      .enum(["fr", "en", "ar"])
      .catch("en")
      .transform(() => "en" as const)
      .default("en"),
    preferences: z.string().trim().max(800).default(""),
    hideSpoilers: z.boolean().default(true),
  })
  .strict();
export type EditorialRequest = z.infer<typeof editorialRequestSchema>;
export const argumentSchema = z
  .object({
    text: z.string().trim().min(12).max(900),
    reviewIds: z.array(z.string().min(1)).min(1).max(12),
    importance: z.enum(["major", "minor"]),
  })
  .strict();
export type EditorialArgument = z.infer<typeof argumentSchema>;
export const editorialDraftSchema = z
  .object({
    introduction: argumentSchema.nullable(),
    strengths: z.array(argumentSchema).max(3),
    risks: z.array(argumentSchema).max(3),
    profiles: z.object({
      love: z.array(argumentSchema).max(2),
      avoid: z.array(argumentSchema).max(2),
      surprise: z.array(argumentSchema).max(2),
    }),
    experience: z
      .array(
        z.object({
          angle: z.enum([
            "pace",
            "mood",
            "characters",
            "visuals",
            "sound",
            "emotion",
            "dialogue",
            "action",
            "humor",
            "story",
            "hook",
            "dropoff",
            "conditions",
          ]),
          argument: argumentSchema,
        }),
      )
      .max(6),
    debates: z
      .array(
        z.object({
          topic: z.string().trim().min(3).max(120),
          appreciation: argumentSchema.nullable(),
          criticism: argumentSchema.nullable(),
          coexistence: argumentSchema,
        }),
      )
      .max(3),
    final: z.object({
      watch: argumentSchema.nullable(),
      skip: argumentSchema.nullable(),
      tradeoff: argumentSchema.nullable(),
      recommendation: argumentSchema.nullable(),
    }),
    personalized: argumentSchema.nullable(),
    fit: z.enum(["favorable", "conditional", "unfavorable", "unknown"]),
  })
  .strict();
export type EditorialDraft = z.infer<typeof editorialDraftSchema>;
export type Verdict =
  | "priority"
  | "try"
  | "tradeoff"
  | "right_moment"
  | "not_priority"
  | "divisive"
  | "limited";
export interface EditorialResult extends EditorialDraft {
  verdict: Verdict;
  mode: "generated" | "extractive" | "insufficient";
  language: EditorialRequest["language"];
  hasPreferences: boolean;
  analyzedAt: string;
  model: string;
  inputHash: string;
  sample: {
    received: number;
    usable: number;
    analyzed: number;
    duplicates: number;
    excludedSpoilers: number;
    unknownSpoilers: number;
    truncated: number;
    sources: string[];
    authors: number;
    counts: {
      positive: number;
      mixed: number;
      negative: number;
      unclassified: number;
    };
    confidence: "low" | "moderate";
    reasons: (
      | "small_sample"
      | "single_source"
      | "paged_sample"
      | "truncated_text"
      | "unknown_spoilers"
      | "limited_method"
      | "few_authors"
    )[];
    arbitration: ArbitrationResult;
  };
  time: {
    episodes: number | null;
    episodeMinutes: number | null;
    totalMinutes: number | null;
    complete: boolean;
    engagement: "short" | "moderate" | "long" | "unknown";
    sourceUrl: string;
  };
  evidence: (Pick<
    Review,
    "id" | "author" | "provider" | "url" | "rating" | "scale" | "publishedAt"
  > & {
    excerpt: string;
    truncated: boolean;
    spoiler: boolean | null;
  })[];
}
