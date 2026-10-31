export type AniwaCategory =
  "Watch smarter" | "Deep dives" | "In the conversation";

export interface AniwaPost {
  slug: string;
  title: string;
  question: string;
  excerpt: string;
  category: AniwaCategory;
  anime: string;
  tags: string[];
  published: string;
  image: string;
  imageAlt: string;
  sections: { heading: string; paragraphs: string[]; bullets?: string[] }[];
  infographic?: {
    eyebrow: string;
    title: string;
    items: { value: string; label: string; note: string }[];
    note: string;
  };
  takeaway: string;
  discussion: string;
  sources: { label: string; url: string }[];
}
