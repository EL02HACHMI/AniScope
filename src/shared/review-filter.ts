import type { Review, Sentiment } from "./types.js";

const sentiments: Sentiment[] = ["positive", "mixed", "negative"];

/** Round-robin sources without filtering out low ratings or critical voices. */
export function crossSourceSample(reviews: Review[], limit: number): Review[] {
  const groups = new Map<string, Review[]>();
  for (const review of reviews) {
    const group = groups.get(review.provider) || [];
    group.push(review);
    groups.set(review.provider, group);
  }
  const output: Review[] = [];
  for (let offset = 0; output.length < limit; offset++) {
    let added = false;
    for (const group of groups.values()) {
      if (group[offset] && output.length < limit) {
        output.push(group[offset]);
        added = true;
      }
    }
    if (!added) break;
  }
  return output;
}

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
