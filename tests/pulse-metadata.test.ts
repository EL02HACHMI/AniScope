// @vitest-environment jsdom
import { afterEach, describe, expect, it } from "vitest";
import { clearPulseSchema, setPulseMetadata } from "../src/pulse-metadata";
import { aniwaPosts, aniwaShareImage } from "../src/shared/aniwa";

const metadata = (index: number) => ({
  title: aniwaPosts[index].title,
  description: aniwaPosts[index].excerpt,
  image: aniwaShareImage(aniwaPosts[index]),
  imageAlt: aniwaPosts[index].imageAlt,
  article: true,
  post: aniwaPosts[index],
});
const schema = () =>
  JSON.parse(document.getElementById("aniworth-pulse-schema")!.textContent!);
afterEach(() => {
  document.head.innerHTML = "";
});

describe("Pulse navigation metadata", () => {
  it("replaces server structured data when navigating to another article", () => {
    const script = document.createElement("script");
    script.id = "aniworth-pulse-schema";
    script.type = "application/ld+json";
    script.textContent = JSON.stringify({ headline: "Old server article" });
    document.head.append(script);
    setPulseMetadata(metadata(0));
    setPulseMetadata(metadata(1));
    expect(document.querySelectorAll("#aniworth-pulse-schema")).toHaveLength(1);
    expect(schema().headline).toBe(aniwaPosts[1].title);
    expect(schema().mainEntityOfPage).toBe(
      `${window.location.origin}/pulse/${aniwaPosts[1].slug}`,
    );
    expect(schema()["@type"]).toBe("BlogPosting");
    expect(
      document
        .querySelector('meta[property="og:image"]')
        ?.getAttribute("content"),
    ).toBe(window.location.origin + aniwaShareImage(aniwaPosts[1]));
    expect(
      document
        .querySelector('meta[property="og:image:alt"]')
        ?.getAttribute("content"),
    ).toBe(aniwaPosts[1].imageAlt);
    expect(
      document
        .querySelector('meta[name="twitter:image:alt"]')
        ?.getAttribute("content"),
    ).toBe(aniwaPosts[1].imageAlt);
    expect(
      document
        .querySelector('meta[name="twitter:card"]')
        ?.getAttribute("content"),
    ).toBe("summary_large_image");
    expect(
      document
        .querySelector('meta[name="keywords"]')
        ?.getAttribute("content"),
    ).toContain(aniwaPosts[1].tags[0]);
  });

  it("replaces article schema with the full collection and removes it on exit", () => {
    setPulseMetadata(metadata(0));
    setPulseMetadata({
      title: "Anime Pulse",
      description: "Conversations",
      image: aniwaShareImage(aniwaPosts[0]),
      collection: true,
    });
    expect(schema()["@type"]).toBe("CollectionPage");
    expect(schema().mainEntity.numberOfItems).toBe(29);
    expect(schema().mainEntity.itemListElement).toHaveLength(29);
    clearPulseSchema();
    expect(document.getElementById("aniworth-pulse-schema")).toBeNull();
  });

  it("does not leave article schema on an unknown article page", () => {
    setPulseMetadata(metadata(0));
    setPulseMetadata({
      title: "Not found",
      description: "No article",
      image: aniwaShareImage(aniwaPosts[0]),
    });
    expect(document.getElementById("aniworth-pulse-schema")).toBeNull();
  });
});
