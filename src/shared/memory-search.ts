import { z } from "zod";
import type { Anime } from "./types.js";

export const memorySearchRequestSchema = z
  .object({
    description: z.string().trim().min(10).max(800),
    language: z.literal("en").default("en"),
    mode: z.enum(["memory", "story"]).default("memory"),
  })
  .strict();
export type MemorySearchRequest = z.infer<typeof memorySearchRequestSchema>;

export interface MemorySearchResult extends Anime {
  match: string;
  similarity: number;
}

export interface MemorySearchResponse {
  items: MemorySearchResult[];
  method: "ai-assisted" | "local-semantic" | "catalogue-keyword";
  status: "matches" | "uncertain" | "no-match";
  confidence: "high" | "moderate" | "low";
  catalogueSize: number;
  collectedAt: string;
  warning?: string;
}
