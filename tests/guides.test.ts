import { describe, expect, it } from "vitest";
import { guideIndexSEO, guidePageSEO } from "../server/guides";
import { guides } from "../src/shared/guides";

describe("guide affiliate links", () => {
  it("adds tagged Amazon links and a disclosure when a tag is configured", () => {
    const page = guidePageSEO("anime-like-frieren", "https://aniworth.example", {
      enabled: true,
      amazonTag: "aniworth21-21",
      amazonDomain: "www.amazon.fr",
    });

    expect(page).not.toBeNull();
    expect(page!.affiliate).toEqual({
      enabled: true,
      amazonTag: "aniworth21-21",
      amazonDomain: "www.amazon.fr",
    });
    expect(page!.html).toContain("https://www.amazon.fr/s?k=");
    expect(page!.html).toContain("tag=aniworth21-21");
    expect(page!.html).toContain(
      'rel="sponsored nofollow noopener noreferrer"',
    );
    expect(page!.html).toContain(
      "As an Amazon Associate, AniWorth earns from qualifying purchases.",
    );
    expect(page!.html).toContain("Buy on Amazon");
    expect(page!.html).toContain('class="affiliate-badge">Affiliate</span>');
    expect(page!.html).toContain("Search Crunchyroll");
    expect(page!.html).toContain('class="guide-hero"');
    expect(page!.image).toBe(
      "https://aniworth.example/guides/anime-like-frieren.svg",
    );
  });

  it("publishes artwork on guide cards and in the guide index", () => {
    expect(guides.length).toBeGreaterThanOrEqual(20);
    const index = guideIndexSEO("https://aniworth.example");
    expect(index.html).toContain('class="guides-poster-art"');
    expect(index.html).toContain(
      "/guides/backgrounds/anime-like-frieren.svg",
    );
  });

  it("keeps Amazon links non-sponsored when no tag is configured", () => {
    const page = guidePageSEO("anime-like-frieren", "https://aniworth.example", {
      enabled: false,
      amazonTag: null,
      amazonDomain: "www.amazon.com",
    });

    expect(page).not.toBeNull();
    expect(page!.html).toContain("Search on Amazon");
    expect(page!.html).toContain('rel="noopener noreferrer"');
    expect(page!.html).not.toContain("sponsored");
    expect(page!.html).not.toContain("As an Amazon Associate");
  });
});
