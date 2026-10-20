export const premiumFeatureCopy = {
  editorial: {
    title: "Unlock the personalized AI analysis",
    description:
      "Premium writes a spoiler-aware verdict from real reviews, shaped by the tastes you actually describe.",
    benefits: [
      "A clear watch-or-skip reading for this title",
      "Strengths, risks and who the story is for",
      "Optional spoiler hiding before the model runs",
    ],
  },
  affinity: {
    title: "Unlock your affinity score",
    description:
      "Premium compares this anime with the tastes you write, then shows a sourced match instead of a generic score.",
    benefits: [
      "An estimated affinity percentage for this title",
      "What is likely to please or disappoint you",
      "Evidence drawn from the review sample, not invented quotes",
    ],
  },
} as const;

export type PremiumFeature = keyof typeof premiumFeatureCopy;
