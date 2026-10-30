import { z } from "zod";
import { AppError } from "../../server/lib.js";
const optionalText = z.string().nullable().optional();
const common = {
  id: z.number().int().positive(),
  genres: z.array(z.unknown()).optional(),
};
export const aniListAnimeSchema = z
  .object({
    ...common,
    title: z
      .object({
        english: optionalText,
        romaji: optionalText,
        native: optionalText,
      })
      .refine((t) => !!(t.english || t.romaji || t.native)),
    averageScore: z.number().min(0).max(100).nullable().optional(),
    meanScore: z.number().min(0).max(100).nullable().optional(),
    popularity: z.number().int().nonnegative().nullable().optional(),
    episodes: z.number().int().nonnegative().nullable().optional(),
    duration: z.number().int().nonnegative().nullable().optional(),
    status: optionalText,
    nextAiringEpisode: z
      .object({
        airingAt: z.number().int().positive(),
        timeUntilAiring: z.number().int().nonnegative(),
        episode: z.number().int().positive(),
      })
      .nullable()
      .optional(),
    stats: z
      .object({
        scoreDistribution: z
          .array(
            z.object({
              score: z.number().min(10).max(100),
              amount: z.number().int().nonnegative(),
            }),
          )
          .optional(),
      })
      .nullable()
      .optional(),
  })
  .passthrough();
export const malAnimeSchema = z
  .object({
    ...common,
    title: z.string().min(1),
    mean: z.number().min(0).max(10).nullable().optional(),
    num_scoring_users: z.number().int().nonnegative().nullable().optional(),
  })
  .passthrough();
export function validateRemote<T>(schema: z.ZodType<T>, data: unknown): T {
  const parsed = schema.safeParse(data);
  if (!parsed.success)
    throw new AppError(
      502,
      "Réponse fournisseur non conforme au format attendu.",
      "PROVIDER_INVALID_DATA",
    );
  return parsed.data;
}
