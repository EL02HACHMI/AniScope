export type ContentLanguage = "fr" | "en" | "ar";
export interface LocalizedContent {
  language: ContentLanguage;
  status: "translated" | "original" | "unavailable";
  title: string;
  synopsis: string;
  genres?: { name: string; label: string }[];
  reviews: { id: string; text: string }[];
  model?: string;
  translatedAt?: string;
  warning?: string;
}
