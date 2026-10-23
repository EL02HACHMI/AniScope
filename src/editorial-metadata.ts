export function setEditorialMetadata({
  title,
  description,
  image,
  imageAlt,
  type = "article",
}: {
  title: string;
  description: string;
  image: string;
  imageAlt: string;
  type?: "article" | "website";
}) {
  document.title = title;
  document.getElementById("aniworth-pulse-schema")?.remove();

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

  const canonical = new URL(window.location.pathname, window.location.origin);
  const imageURL = new URL(image, window.location.origin).href;
  setMeta("name", "description", description);
  setMeta("property", "og:type", type);
  setMeta("property", "og:site_name", "AniWorth");
  setMeta("property", "og:locale", "en_US");
  setMeta("property", "og:title", title);
  setMeta("property", "og:description", description);
  setMeta("property", "og:url", canonical.href);
  setMeta("property", "og:image", imageURL);
  setMeta("property", "og:image:width", "1200");
  setMeta("property", "og:image:height", "630");
  setMeta("property", "og:image:alt", imageAlt);
  setMeta("name", "twitter:card", "summary_large_image");
  setMeta("name", "twitter:title", title);
  setMeta("name", "twitter:description", description);
  setMeta("name", "twitter:image", imageURL);
  setMeta("name", "twitter:image:alt", imageAlt);

  let link = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!link) {
    link = document.createElement("link");
    link.rel = "canonical";
    document.head.append(link);
  }
  link.href = canonical.href;
}
