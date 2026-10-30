import type { Anime, Review } from "../src/shared/types";
// Deterministic test-only records. Never imported by production code.
export const anime: Anime = {
  id: "anilist:1",
  malId: 1,
  title: "TEST FIXTURE — Cowboy Bebop",
  titles: ["TEST FIXTURE — Cowboy Bebop"],
  poster: null,
  banner: null,
  synopsis: "Synopsis de test déterministe, aucune donnée de production.",
  genres: ["Sci-Fi"],
  year: 1998,
  format: "TV",
  status: "FINISHED",
  scores: [
    {
      provider: "anilist",
      value: 85,
      scale: 100,
      votes: null,
      url: "https://anilist.co/anime/1",
    },
  ],
  popularity: 1,
  url: "https://anilist.co/anime/1",
  updatedAt: "2026-01-01T00:00:00Z",
  distribution: [
    { score: 8, count: 30 },
    { score: 9, count: 30 },
  ],
};
export const review: Review = {
  id: "anilist:10",
  externalId: "10",
  animeId: anime.id,
  provider: "anilist",
  author: "TEST FIXTURE",
  rating: 80,
  scale: 100,
  publishedAt: "2026-01-01T00:00:00Z",
  collectedAt: "2026-01-01T00:00:00Z",
  url: "https://anilist.co/review/10",
  text: "TEST FIXTURE : un avis de test avec suffisamment de caractères.",
  sentiment: "unclassified",
};

const positiveSentences = [
  "The characters are excellent and their relationships feel believable.",
  "The story is compelling with satisfying twists.",
  "The ending is emotional and heartfelt.",
  "The animation is beautiful with detailed backgrounds.",
  "The world building is original and inventive.",
  "The pacing is engaging and immersive.",
  "The music is beautiful and the voice acting is strong.",
];

const negativeSentences = [
  "The characters are shallow and underdeveloped.",
  "The story is incoherent and predictable.",
  "The emotional impact is weak and forgettable.",
  "The animation is ugly and stiff.",
  "The world building is generic and unoriginal.",
  "The pacing is slow and boring.",
  "The music is forgettable and the voice acting is stiff.",
];

const mixedSentences = [
  "The characters are excellent but their relationships feel shallow.",
  "The story is compelling but the ending is predictable.",
  "The emotional impact is heartfelt but the voice acting is stiff.",
  "The animation is beautiful but the pacing is slow.",
  "The world building is original but the music is forgettable.",
  "The characters are developed but the cast is inconsistent.",
];

function evaluationReview(
  id: string,
  sentences: string[],
  provider: Review["provider"] = "anilist",
): Review {
  return {
    ...review,
    id: `${provider}:${id}`,
    externalId: id,
    provider,
    author: `TEST FIXTURE ${id}`,
    url: `https://anilist.co/review/${id}`,
    text: `Test review ${id}. ${sentences.join(" ")}`,
    sentiment: "unclassified",
  };
}

export const positiveEvaluationReviews: Review[] = [
  evaluationReview("pos-1", positiveSentences, "anilist"),
  evaluationReview("pos-2", positiveSentences, "myanimelist"),
  evaluationReview("pos-3", positiveSentences, "anilist"),
  evaluationReview("pos-4", positiveSentences, "myanimelist"),
];

export const negativeEvaluationReviews: Review[] = [
  evaluationReview("neg-1", negativeSentences, "anilist"),
  evaluationReview("neg-2", negativeSentences, "myanimelist"),
  evaluationReview("neg-3", negativeSentences, "anilist"),
  evaluationReview("neg-4", negativeSentences, "myanimelist"),
];

export const mixedEvaluationReviews: Review[] = [
  evaluationReview("mix-1", mixedSentences, "anilist"),
  evaluationReview("mix-2", mixedSentences, "myanimelist"),
  evaluationReview("mix-3", mixedSentences, "anilist"),
  evaluationReview("mix-4", mixedSentences, "myanimelist"),
];
