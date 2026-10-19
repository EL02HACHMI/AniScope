import { z } from "zod";
import type { AnimeVerdict } from "./verdict.js";
import type { Source } from "./types.js";

export const watchGuideRequestSchema = z
  .object({
    // English-only analysis policy: coerce legacy "fr"/"ar" values to "en".
    language: z
      .enum(["en", "fr", "ar"])
      .catch("en")
      .transform(() => "en" as const)
      .default("en"),
    hideSpoilers: z.literal(true).default(true),
  })
  .strict();
export type WatchGuideRequest = z.infer<typeof watchGuideRequestSchema>;
const argument = z
  .object({
    text: z.string().trim().min(12).max(500),
    reviewIds: z.array(z.string().min(1)).min(1).max(12),
  })
  .strict();
export const watchGuideDraftSchema = z
  .object({
    decision: z.enum(["MUST_WATCH", "WORTH_WATCHING", "MIXED", "SKIP"]),
    summary: argument.extend({ text: z.string().trim().min(12).max(1000) }),
    watch: z.array(argument).max(3),
    cautions: z.array(argument).max(3),
    fit: argument.nullable(),
  })
  .strict();
export type WatchGuideArgument = z.infer<typeof argument>;
export interface WatchGuideResult {
  verdict: AnimeVerdict;
  mode: "generated" | "themes" | "insufficient";
  summary: WatchGuideArgument | null;
  watch: WatchGuideArgument[];
  cautions: WatchGuideArgument[];
  fit: WatchGuideArgument | null;
  sampleSize: number;
  excludedSpoilers: number;
  analyzedAt: string;
  model: string;
  aiUnavailable?: string;
  sources: { id: string; provider: Source; url: string | null }[];
}
