import { z } from "zod";
export const affinityRequestSchema = z
  .object({
    language: z.enum(["fr", "en", "ar"]).default("fr"),
    preferences: z.string().trim().min(10).max(800),
  })
  .strict();
const reason = z.object({
  text: z.string().min(1).max(600),
  reviewIds: z.array(z.string()).min(1).max(20),
});
export const affinityOutputSchema = z.object({
  percentage: z.number().int().min(0).max(100),
  explanation: z.string().min(1).max(1200),
  reasons: z.array(reason).min(1).max(4),
  cautions: z.array(reason).max(4),
});
export type AffinityRequest = z.infer<typeof affinityRequestSchema>;
export type AffinityResult = z.infer<typeof affinityOutputSchema> & {
  model: string;
  analyzedAt: string;
  sampleSize: number;
  evidence: {
    id: string;
    author: string | null;
    source: string;
    url: string | null;
  }[];
};
