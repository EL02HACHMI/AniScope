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
