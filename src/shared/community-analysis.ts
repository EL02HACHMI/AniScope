import { z } from "zod";

export const communityCitationSchema = z
  .object({
    reviewId: z.string().min(1),
    quote: z.string().trim().min(12).max(500),
  })
  .strict();

export const communityClaimSchema = z
  .object({
    text: z.string().trim().min(12).max(900),
    citations: z.array(communityCitationSchema).min(1).max(12),
  })
  .strict();
export type CommunityClaim = z.infer<typeof communityClaimSchema>;

export const communityDraftSchema = z
  .object({
    consensus: communityClaimSchema.extend({
      text: z
        .string()
        .trim()
        .max(2400)
        .refine((text) => {
          const words = text.split(/\s+/).length;
          return words >= 150 && words <= 200;
        }, "Consensus must contain 150 to 200 words."),
    }),
    loved: z.array(communityClaimSchema).max(4),
    shortcomings: z.array(communityClaimSchema).max(4),
    forWhom: communityClaimSchema.nullable(),
    skipIf: communityClaimSchema.nullable(),
    comparison: z
      .object({
        animeId: z.string().min(1),
        sharedGenres: z.array(z.string().min(1)).min(1).max(4),
        argument: communityClaimSchema,
      })
      .strict()
      .nullable(),
    seo: z
      .object({
        hook: communityClaimSchema.extend({
          text: z.string().trim().min(8).max(65),
        }),
        summary: communityClaimSchema.extend({
          text: z.string().trim().min(12).max(100),
        }),
      })
      .strict(),
  })
  .strict();
export type CommunityDraft = z.infer<typeof communityDraftSchema>;

export const communityAnalysisSchema = communityDraftSchema
  .omit({ seo: true, comparison: true })
  .extend({
    schemaVersion: z.literal(1),
    animeId: z.string().min(1),
    contextHash: z.string().regex(/^[a-f0-9]{64}$/),
    inputHash: z.string().regex(/^[a-f0-9]{64}$/),
    language: z.literal("en"),
    generatedAt: z.string().datetime(),
    expiresAt: z.number().finite().positive(),
    model: z.string().min(1),
    score: z
      .object({
        value: z.number().finite().nonnegative(),
        scale: z.number().finite().positive(),
        votes: z.number().int().nonnegative().nullable(),
        provider: z.string().min(1),
      })
      .strict()
      .nullable(),
    scope: z
      .object({
        received: z.number().int().nonnegative(),
        analyzed: z.number().int().positive(),
        excludedSpoilers: z.number().int().nonnegative(),
        sources: z.array(z.string()),
        counts: z.object({
          positive: z.number(),
          mixed: z.number(),
          negative: z.number(),
          unclassified: z.number(),
        }),
      })
      .strict(),
    evidence: z
      .array(
        z
          .object({
            id: z.string().min(1),
            author: z.string().nullable(),
            provider: z.string().min(1),
            url: z
              .string()
              .url()
              .refine((url) => url.startsWith("https://"))
              .nullable(),
            text: z.string().min(30).max(1800),
          })
          .strict(),
      )
      .min(1)
      .max(20),
    comparison: z
      .object({
        animeId: z.string().min(1),
        title: z.string().min(1),
        path: z.string().regex(/^\/anime\/[^/?#]+$/),
        sharedGenres: z.array(z.string().min(1)).min(1).max(4),
        argument: communityClaimSchema,
      })
      .strict()
      .nullable(),
    seo: z
      .object({
        title: z.string().min(1).max(60),
        description: z.string().min(1).max(155),
        urlSlug: z.string().regex(/^[\p{L}\p{N}-]+$/u),
        hook: communityDraftSchema.shape.seo.shape.hook,
        summary: communityDraftSchema.shape.seo.shape.summary,
      })
      .strict(),
  })
  .strict();
export type CommunityAnalysis = z.infer<typeof communityAnalysisSchema>;
export type CommunityAnalysisResponse = {
  status: "ready" | "not_prepared";
  report: CommunityAnalysis | null;
};

/** Collect published claims, including the wording used in SEO metadata. */
export function communityClaims(
  report: CommunityDraft | CommunityAnalysis,
): CommunityClaim[] {
  return [
    report.consensus,
    ...report.loved,
    ...report.shortcomings,
    report.forWhom,
    report.skipIf,
    report.comparison?.argument,
    report.seo.hook,
    report.seo.summary,
  ].filter((claim): claim is CommunityClaim => !!claim);
}

/** Match each citation against its exact stored source excerpt. */
export function hasCommunityEvidence(report: CommunityAnalysis): boolean {
  const reviews = new Map(
    report.evidence.map((review) => [review.id, review.text]),
  );
  return (
    reviews.size === report.evidence.length &&
    communityClaims(report).every((claim) =>
      claim.citations.every((citation) =>
        reviews.get(citation.reviewId)?.includes(citation.quote),
      ),
    )
  );
}
