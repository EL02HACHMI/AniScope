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
    text: "TEST FIXTURE — Essaie-le pour ses personnages, si tu acceptes une progression mesurée.",
    reviewIds: [editorialReviews[0].id, editorialReviews[9].id],
    importance: "major",
  },
  strengths: [
    {
      text: "TEST FIXTURE — Les relations entre personnages donnent une raison de poursuivre.",
      reviewIds: [editorialReviews[0].id, editorialReviews[1].id],
      importance: "major",
    },
  ],
  risks: [
    {
      text: "TEST FIXTURE — La lenteur peut décevoir un spectateur qui attend une intrigue rapide.",
      reviewIds: [editorialReviews[9].id],
      importance: "major",
    },
  ],
  profiles: {
    love: [
      {
        text: "TEST FIXTURE — Tu privilégies des relations de personnages développées.",
        reviewIds: [editorialReviews[0].id],
        importance: "major",
      },
    ],
    avoid: [
      {
        text: "TEST FIXTURE — Tu attends un rythme rapide et peu de dialogues répétitifs.",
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
        text: "TEST FIXTURE — Une progression mesurée, appréciée ou vécue comme lente selon les attentes.",
        reviewIds: [editorialReviews[0].id, editorialReviews[9].id],
        importance: "major",
      },
    },
  ],
  debates: [
    {
      topic: "TEST FIXTURE — Le rythme",
      appreciation: {
        text: "TEST FIXTURE — Le temps consacré aux relations est apprécié.",
        reviewIds: [editorialReviews[0].id],
        importance: "major",
      },
      criticism: {
        text: "TEST FIXTURE — Une réserve sur la lenteur est exprimée.",
        reviewIds: [editorialReviews[9].id],
        importance: "major",
      },
      coexistence: {
        text: "TEST FIXTURE — L’attachement aux personnages et l’attente de vitesse conduisent à deux lectures.",
        reviewIds: [editorialReviews[0].id, editorialReviews[9].id],
        importance: "major",
      },
    },
  ],
  final: {
    watch: {
      text: "TEST FIXTURE — Laisse une place aux relations entre personnages.",
      reviewIds: [editorialReviews[0].id],
      importance: "major",
    },
    skip: {
      text: "TEST FIXTURE — Passe si le rythme lent te fait décrocher.",
      reviewIds: [editorialReviews[9].id],
      importance: "major",
    },
    tradeoff: {
      text: "TEST FIXTURE — Accepter le rythme mesuré pour suivre les relations.",
      reviewIds: [editorialReviews[0].id, editorialReviews[9].id],
      importance: "major",
    },
    recommendation: {
      text: "TEST FIXTURE — À essayer si tu recherches des personnages plutôt qu’une intrigue rapide.",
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
  language: "fr",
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
