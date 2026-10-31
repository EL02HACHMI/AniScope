import { aniwaPosts, type AniwaPost } from "./shared/aniwa";

export function clearPulseSchema() {
  document.getElementById("aniworth-pulse-schema")?.remove();
}

export function setPulseMetadata({
  title,
  description,
  image,
  imageAlt = "AniWorth editorial illustration",
  article = false,
  post,
  collection = false,
}: {
  title: string;
  description: string;
  image: string;
  imageAlt?: string;
  article?: boolean;
  post?: AniwaPost;
  collection?: boolean;
}) {
  document.title = title;
  const setMeta = (
    attribute: "name" | "property",
    key: string,
    value: string,
  ) => {
    let node = document.querySelector<HTMLMetaElement>(
      `meta[${attribute}="${key}"]`,
    );
    if (!node) {
      node = document.createElement("meta");
      node.setAttribute(attribute, key);
      document.head.appendChild(node);
    }
    node.content = value;
  };
  setMeta("name", "description", description);
  setMeta(
    "name",
    "keywords",
    post
      ? [...post.tags, post.anime, "anime analysis"].join(", ")
      : "anime release dates, upcoming anime 2027, winter 2027 anime, anime analysis",
  );
  setMeta("property", "og:type", article ? "article" : "website");
  setMeta("property", "og:title", title);
  setMeta("property", "og:description", description);
  setMeta(
    "property",
    "og:url",
    window.location.origin + window.location.pathname,
  );
  setMeta("property", "og:site_name", "AniWorth");
  setMeta("property", "og:locale", "en_US");
  setMeta("property", "og:image", new URL(image, window.location.origin).href);
  setMeta("property", "og:image:width", "1200");
  setMeta("property", "og:image:height", "630");
  setMeta("property", "og:image:alt", imageAlt);
  setMeta("name", "twitter:card", "summary_large_image");
  setMeta("name", "twitter:title", title);
  setMeta("name", "twitter:description", description);
  setMeta("name", "twitter:image", new URL(image, window.location.origin).href);
  setMeta("name", "twitter:image:alt", imageAlt);

  const canonical = new URL(
    post ? `/pulse/${post.slug}` : "/pulse",
    window.location.origin,
  ).href;
  const schema = post
    ? {
        "@context": "https://schema.org",
        "@type": "BlogPosting",
        headline: post.title,
        description,
        mainEntityOfPage: canonical,
        url: canonical,
        image: new URL(image, window.location.origin).href,
        datePublished: post.published,
        dateModified: post.published,
        author: { "@type": "Organization", name: "AniWorth editorial" },
        publisher: { "@type": "Organization", name: "AniWorth" },
        inLanguage: "en",
        articleSection: post.category,
        keywords: post.tags,
        citation: post.sources.map((source) => source.url),
      }
    : collection
      ? {
          "@context": "https://schema.org",
          "@type": "CollectionPage",
          name: title,
          description,
          url: canonical,
          inLanguage: "en",
          mainEntity: {
            "@type": "ItemList",
            numberOfItems: aniwaPosts.length,
            itemListElement: aniwaPosts.map((item, index) => ({
              "@type": "ListItem",
              position: index + 1,
              name: item.title,
              url: new URL(`/pulse/${item.slug}`, window.location.origin).href,
            })),
          },
        }
      : null;
  if (!schema) {
    clearPulseSchema();
    return;
  }
  let script = document.getElementById("aniworth-pulse-schema");
  if (!script) {
    script = document.createElement("script");
    script.id = "aniworth-pulse-schema";
    script.setAttribute("type", "application/ld+json");
    document.head.appendChild(script);
  }
  script.textContent = JSON.stringify(schema).replace(/</g, "\\u003c");
}
