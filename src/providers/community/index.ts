import type { Review } from "../../shared/types.js";
export function communityReview(row: any): Review {
  return {
    id: `community:${row.id}`,
    externalId: row.id,
    provider: "community",
    animeId: row.animeId,
    author: row.user?.name || null,
    rating: row.rating,
    scale: 10,
    publishedAt: row.createdAt.toISOString(),
    collectedAt: row.updatedAt.toISOString(),
    url: null,
    text: row.text,
    viewingStatus: row.viewingStatus,
    sentiment: "unclassified",
  };
}
