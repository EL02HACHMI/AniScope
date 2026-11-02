export type Source =
  "anilist" | "myanimelist" | "jikan" | "tenrai" | "kitsu" | "community";
export type Sentiment = "positive" | "mixed" | "negative" | "unclassified";
export type ReviewSort = "recent" | "highest" | "lowest";
export interface Score {
  provider: Source;
  value: number;
  scale: number;
  votes: number | null;
  url: string;
  collectedAt?: string;
}
export interface DataProvenance {
  provider: Source;
  collectedAt: string;
  sourceUpdatedAt: string | null;
  sourceUpdatedAtAvailable: boolean;
}
export interface EpisodeBreakdown {
  /** Number of episodes inspected by the source. */
  classified: number;
  filler: number;
  recap: number;
  provider: Source;
  url: string;
}
export interface Anime {
  id: string;
  malId?: number;
  publicPath?: string;
  title: string;
  titles: string[];
  japaneseTitle?: string | null;
  nativeTitle?: string | null;
  poster: string | null;
  /** Smaller URL supplied by the source itself; never synthesized from a CDN URL. */
  posterSmall?: string | null;
  banner: string | null;
  synopsis: string;
  genres: string[];
  year: number | null;
  format: string;
  status: string;
  episodes?: number | null;
  episodeMinutes?: number | null;
  episodeBreakdown?: EpisodeBreakdown | null;
  scores: Score[];
  popularity: number | null;
  url: string;
  updatedAt: string;
  provenance?: DataProvenance;
  distribution: { score: number; count: number }[];
  liveActivity?: {
    provider: "anilist";
    status: string;
    nextEpisode: number | null;
    airingAt: string | null;
    timeUntilAiring: number | null;
    collectedAt: string;
  };
  recommendations?: Anime[];
}
export interface Review {
  id: string;
  provider: Source;
  externalId: string;
  animeId: string;
  evaluatedAnimeId?: string | null;
  author: string | null;
  /** Public profile supplied by the review source, when it exposes one. */
  authorUrl?: string | null;
  /** Avatar supplied by the review source; rendered only after URL validation. */
  authorAvatar?: string | null;
  rating: number | null;
  scale: number;
  publishedAt: string | null;
  collectedAt: string;
  url: string | null;
  text: string | null;
  textTruncated?: boolean;
  viewingStatus?: string;
  spoiler?: boolean;
  sentiment: Sentiment;
  sentimentOrigin?: "source" | "ai";
  sourceLabel?: string;
  confidence?: number;
  helpful?: boolean;
  helpfulVotes?: number;
  summary?: string | null;
  utility?: { nice: number; loveIt: number; funny: number; total: number };
  segment?: "S1" | "S2" | "film" | "global";
  model?: string;
  analyzedAt?: string;
}
export interface SearchInput {
  q?: string;
  page: number;
  limit: number;
  sort: "popular" | "score" | "title";
  genre?: string;
  year?: number;
  format?: string;
}
export interface SearchResult {
  availability?: "available" | "not_configured" | "partial";
  items: Anime[];
  page: number;
  hasNextPage: boolean;
  warnings: string[];
  collectedAt?: string;
  metricProvenance?: {
    popularity: {
      available: boolean;
      historical: boolean;
      source: string | null;
    };
    score: {
      available: boolean;
      historical: boolean;
      source: string | null;
    };
  };
}
export interface ProviderStatus {
  name: Source;
  enabled: boolean;
  available: boolean;
  reason: string;
  capabilities: string[];
  lastSuccess?: string;
  lastError?: string;
}
export interface Provider {
  name: Source;
  status(): ProviderStatus;
  search(input: SearchInput): Promise<SearchResult>;
  detail(id: number): Promise<Anime>;
  genres?(): Promise<string[]>;
  reviews(
    id: number,
    page: number,
    sort?: ReviewSort,
  ): Promise<{ items: Review[]; hasNextPage: boolean }>;
  distribution?(id: number): Promise<{ score: number; count: number }[]>;
  episodeBreakdown?(id: number): Promise<EpisodeBreakdown | null>;
  recommendations(id: number): Promise<Anime[]>;
  match?(anime: Anime): Promise<Anime | null>;
}
