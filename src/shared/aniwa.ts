import { aniwaFeatures } from "./aniwa-features.js";
import { aniwaConversations } from "./aniwa-conversations.js";
import { aniwaEditorial } from "./aniwa-editorial.js";
import { aniwaSearchWatch } from "./aniwa-search-watch.js";
import type { AniwaPost } from "./aniwa-types.js";

export type { AniwaPost, AniwaCategory } from "./aniwa-types.js";
export const aniwaPosts: AniwaPost[] = [
  ...aniwaSearchWatch,
  ...aniwaEditorial,
  ...aniwaFeatures,
  ...aniwaConversations,
];
export const aniwaDescription =
  "Anime release dates, seasonal search trends and spoiler aware analysis. Explore thoughtful answers and the shows shaping the conversation.";
export const aniwaCategories = [
  "All posts",
  "Watch smarter",
  "Deep dives",
  "In the conversation",
] as const;
export const aniwaPostBySlug = (slug: string) =>
  aniwaPosts.find((post) => post.slug === slug);
export const aniwaShareImage = (post: AniwaPost) =>
  `/pulse/shares/${post.slug}.png`;
export const aniwaReadingMinutes = (post: AniwaPost) => {
  const text = [
    post.question,
    ...post.sections.flatMap((section) => [
      section.heading,
      ...section.paragraphs,
      ...(section.bullets ?? []),
    ]),
    ...(post.infographic
      ? [
          post.infographic.title,
          ...post.infographic.items.flatMap((item) => [
            item.value,
            item.label,
            item.note,
          ]),
          post.infographic.note,
        ]
      : []),
    post.takeaway,
    post.discussion,
  ].join(" ");
  return Math.max(1, Math.ceil(text.split(/\s+/).filter(Boolean).length / 210));
};

export function filterAniwaPosts(query: string, category: string) {
  const search = query.trim().toLowerCase();
  return aniwaPosts.filter(
    (post) =>
      (category === "All posts" || post.category === category) &&
      [post.title, post.question, post.anime, ...post.tags]
        .join(" ")
        .toLowerCase()
        .includes(search),
  );
}
