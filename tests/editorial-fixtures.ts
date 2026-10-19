import type { EditorialDraft, EditorialResult } from "../src/shared/editorial";
import { arbitrateReviews } from "../src/shared/arbitration";
import { anime, review } from "./fixtures";
export const editorialReviews = Array.from({ length: 12 }, (_, index) => ({
  ...review,
  id: `tenrai:editorial-${index}`,
  externalId: `editorial-${index}`,
  provider: "tenrai" as const,
  author: `TEST FIXTURE AUTHOR ${index}`,
  url: `https://myanimelist.net/reviews.php?id=${100 + index}`,
  text: `TEST FIXTURE ${index}: ${index < 9 ? "The character relationships make the measured pace rewarding for me." : "The measured pace and repetitive dialogue made it difficult to stay engaged."}`,
  sentiment: index < 9 ? ("positive" as const) : ("negative" as const),
  sentimentOrigin: "source" as const,
  spoiler: false,
}));
export const editorialDraft: EditorialDraft = {
  introduction: {
    text: "TEST FIXTURE — Try it for the characters if you can accept its measured pace.",
    reviewIds: [editorialReviews[0].id, editorialReviews[9].id],
    importance: "major",
  },
  strengths: [
    {
      text: "TEST FIXTURE — The character relationships give you a reason to keep watching.",
      reviewIds: [editorialReviews[0].id, editorialReviews[1].id],
      importance: "major",
    },
  ],
  risks: [
    {
      text: "TEST FIXTURE — The slow pacing can disappoint viewers expecting a fast-moving plot.",
      reviewIds: [editorialReviews[9].id],
      importance: "major",
    },
  ],
  profiles: {
    love: [
      {
        text: "TEST FIXTURE — You prioritize well-developed character relationships.",
        reviewIds: [editorialReviews[0].id],
        importance: "major",
      },
    ],
    avoid: [
      {
        text: "TEST FIXTURE — You expect brisk pacing without repetitive dialogue.",
        reviewIds: [editorialReviews[9].id],
        importance: "major",
      },
    ],
    surprise: [],
  },
  experience: [
    {
      angle: "pace",
      argument: {
        text: "TEST FIXTURE — Measured progression can feel rewarding or slow depending on expectations.",
        reviewIds: [editorialReviews[0].id, editorialReviews[9].id],
        importance: "major",
      },
    },
  ],
  debates: [
    {
      topic: "TEST FIXTURE — The pacing",
      appreciation: {
        text: "TEST FIXTURE — The time spent developing relationships is rewarding.",
        reviewIds: [editorialReviews[0].id],
        importance: "major",
      },
      criticism: {
        text: "TEST FIXTURE — The slow pacing makes it harder to stay engaged.",
        reviewIds: [editorialReviews[9].id],
        importance: "major",
      },
      coexistence: {
        text: "TEST FIXTURE — Attachment to the characters and a preference for speed lead to different judgments.",
        reviewIds: [editorialReviews[0].id, editorialReviews[9].id],
        importance: "major",
      },
    },
  ],
  final: {
    watch: {
      text: "TEST FIXTURE — Give the character relationships time to develop.",
      reviewIds: [editorialReviews[0].id],
      importance: "major",
    },
    skip: {
      text: "TEST FIXTURE — Skip it if slow pacing makes you lose interest.",
      reviewIds: [editorialReviews[9].id],
      importance: "major",
    },
    tradeoff: {
      text: "TEST FIXTURE — Accept the measured pace to enjoy the relationships.",
      reviewIds: [editorialReviews[0].id, editorialReviews[9].id],
      importance: "major",
    },
    recommendation: {
      text: "TEST FIXTURE — Try it for the characters rather than a fast-moving plot.",
      reviewIds: [editorialReviews[0].id, editorialReviews[9].id],
      importance: "major",
    },
  },
  personalized: null,
  fit: "unknown",
};
export const editorialResult: EditorialResult = {
  ...editorialDraft,
  verdict: "tradeoff",
  mode: "generated",
  language: "en",
  hasPreferences: false,
  analyzedAt: "2026-10-16T12:00:00Z",
  model: "TEST FIXTURE MODEL",
  inputHash: "fixture-not-production",
  sample: {
    received: 12,
    usable: 12,
    analyzed: 12,
    duplicates: 0,
    excludedSpoilers: 0,
    unknownSpoilers: 0,
    truncated: 0,
    sources: ["tenrai"],
    authors: 12,
    counts: { positive: 9, mixed: 0, negative: 3, unclassified: 0 },
    confidence: "moderate",
    reasons: ["single_source", "paged_sample"],
    arbitration: arbitrateReviews(anime, editorialReviews),
  },
  time: {
    episodes: 12,
    episodeMinutes: 24,
    totalMinutes: 288,
    complete: true,
    engagement: "moderate",
    sourceUrl: anime.url,
  },
  evidence: editorialReviews.map((r) => ({
    id: r.id,
    author: r.author,
    provider: r.provider,
    url: r.url,
    rating: r.rating,
    scale: r.scale,
    publishedAt: r.publishedAt,
    excerpt: r.text,
    truncated: false,
    spoiler: false,
  })),
};
