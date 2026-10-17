import type { Review, Sentiment } from "./types.js";

const sentiments: Sentiment[] = ["positive", "mixed", "negative"];

export function eligibleReviews(reviews: Review[]): Review[] {
  return reviews.filter((review) => {
    const textLength = (review.text || "").replace(/\s+/g, " ").trim().length;
    return (
      textLength >= 50 &&
      (review.rating == null ||
        review.rating / review.scale > 0.2 ||
        review.helpful === true)
    );
  });
}

export function balancedReviews(reviews: Review[]): Review[] {
  const eligible = eligibleReviews(reviews);
  const selected = sentiments.flatMap((sentiment) => {
    const match = eligible.find((review) => review.sentiment === sentiment);
    return match ? [match] : [];
  });
  const selectedIds = new Set(selected.map((review) => review.id));
  return [
    ...selected,
    ...eligible.filter((review) => !selectedIds.has(review.id)),
  ];
}
