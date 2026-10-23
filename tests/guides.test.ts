// @vitest-environment jsdom
import { existsSync } from "node:fs";
import { resolve } from "node:path";
import { describe, expect, it } from "vitest";
import { guideIndexSEO, guidePageSEO } from "../server/guides";
import { guideCardBackground, guideCardKicker, guideCardMeta, guides } from "../src/shared/guides";

const newGuideSlugs = [
  "anime-like-berserk",
  "anime-like-monster",
  "anime-like-evangelion",
  "anime-like-bleach",
  "anime-like-dragon-ball",
  "anime-like-one-punch-man",
  "anime-like-mob-psycho-100",
  "anime-like-blue-lock",
  "anime-like-kaguya-sama",
  "anime-like-bocchi-the-rock",
  "anime-like-nana",
  "anime-like-fruits-basket",
  "anime-like-made-in-abyss",
  "anime-like-re-zero",
  "anime-like-dandadan",
  "anime-like-the-apothecary-diaries",
  "anime-like-delicious-in-dungeon",
  "anime-like-cyberpunk-edgerunners",
  "anime-like-hellsing-ultimate",
  "anime-like-gintama",
];

const newEditorialGuideSlugs = [
  "100-best-anime-of-all-time",
  "is-naruto-worth-watching",
  "the-boxer-anime-worth-watching",
];

function guideIndexDOM() {
  const root = document.createElement("div");
  root.innerHTML = guideIndexSEO("https://aniworth.example").html;
  return root;
}

describe("guide catalogue", () => {
  it("contains exactly 46 guides with unique slugs", () => {
    expect(guides).toHaveLength(46);
    expect(new Set(guides.map((guide) => guide.slug)).size).toBe(46);
  });

  it("includes exactly the 20 new guides updated on 2026-10-22", () => {
    expect(
      guides.filter((guide) => guide.updated === "2026-10-22")
        .map((guide) => guide.slug).sort(),
    ).toEqual([...newGuideSlugs].sort());
    expect(newGuideSlugs).toHaveLength(20);
  });

  it("includes the three editorial guides updated on 2026-10-23", () => {
    expect(
      guides.filter((guide) => guide.updated === "2026-10-23")
        .map((guide) => guide.slug).sort(),
    ).toEqual([...newEditorialGuideSlugs].sort());
  });

  it("publishes 100 unique ranked picks with transparent metadata", () => {
    const guide = guides.find((item) => item.slug === "100-best-anime-of-all-time")!;
    expect(guide.sections).toHaveLength(12);
    expect(guide.sources?.length).toBeGreaterThanOrEqual(3);
    expect(guide.jumpLinks?.length).toBeGreaterThanOrEqual(6);
    const picks = guide.sections.flatMap((section) => section.picks ?? []);
    expect(picks).toHaveLength(100);
    expect(new Set(picks.map((pick) => pick.title)).size).toBe(100);
    expect(new Set(picks.map((pick) => pick.rank)).size).toBe(100);
    expect(picks.map((pick) => pick.rank)).toEqual(
      Array.from({ length: 100 }, (_, index) => index + 1),
    );
    for (const pick of picks) {
      expect(pick.meta?.trim()).not.toBe("");
      expect(pick.audience?.trim()).not.toBe("");
      expect(pick.reason.trim().length).toBeGreaterThanOrEqual(80);
    }
  });

  it.each(newGuideSlugs)("publishes five substantial picks for %s", (slug) => {
    const guide = guides.find((item) => item.slug === slug);
    expect(guide).toBeDefined();
    expect(guide!.updated).toBe("2026-10-22");
    expect(guide!.description.trim().length).toBeGreaterThanOrEqual(100);
    expect(guide!.intro.trim().length).toBeGreaterThanOrEqual(100);
    const picks = guide!.sections.flatMap((section) => section.picks ?? []);
    expect(picks).toHaveLength(5);
    for (const pick of picks) {
      expect(pick.title.trim()).not.toBe("");
      expect(pick.href).toBe(`/search?q=${encodeURIComponent(pick.title)}`);
      expect(pick.reason.trim().length).toBeGreaterThanOrEqual(100);
    }
  });

  it.each(guides)("has local article and card artwork for $slug", (guide) => {
    expect(guide.image).toBe(`/guides/${guide.slug}.svg`);
    expect(guideCardBackground(guide)).toBe(`/guides/backgrounds/${guide.slug}.svg`);
    expect(guide.imageAlt.trim()).not.toBe("");
    for (const path of [guide.image, guideCardBackground(guide)]) {
      expect(existsSync(resolve(process.cwd(), `public${path}`))).toBe(true);
    }
  });
});

describe("guide index server markup", () => {
  it("renders the redesigned hero, archive headings and usable CTA links", () => {
    const root = guideIndexDOM();
    expect(root.querySelector("#guides-title")?.textContent).toBe(
      "Great anime.Your next obsession.",
    );
    expect(root.querySelector("#guides-archive-title")?.textContent).toBe(
      "The watchlist starts here.",
    );
    expect(root.querySelector(".guides-archive-cta h2")?.textContent).toBe(
      "Some stories stay with you.",
    );
    expect(root.textContent).toContain("THE ANIWORTH FIELD GUIDE");
    expect(root.textContent).toContain(`${guides.length} guides. Zero spoilers.`);
    expect(root.querySelector('a[href="#guide-archive"]')?.textContent).toContain(
      "Find your next watch",
    );
    expect(root.querySelector("#guide-archive")).not.toBeNull();
    expect(root.querySelector('.guides-archive-cta a[href="/"]')?.textContent).toContain(
      "Find a forgotten anime",
    );
    expect(root.querySelector(".guides-library-meta")?.textContent).toBe(
      `${guides.length} CURATED GUIDES`,
    );
    expect(root.querySelector('[role="status"]')?.textContent).toBe(
      `${guides.length} guides / All worlds`,
    );
    const index = guideIndexSEO("https://aniworth.example");
    expect(index.description).toBe(
      `Find your next anime with ${guides.length} spoiler-aware guides. Explore curated recommendations by show, genre and mood.`,
    );
    const structuredData = JSON.parse(index.head.match(/<script[^>]*>(.*?)<\/script>/)![1]);
    expect(structuredData.description).toBe(index.description);
  });

  it("features Frieren with only local fallback artwork", () => {
    const root = guideIndexDOM();
    const feature = root.querySelector(".guides-feature");
    expect(feature?.getAttribute("href")).toBe("/guides/anime-like-frieren");
    expect(feature?.getAttribute("aria-label")).toContain("Featured guide:");
    expect(feature?.textContent).toContain("EDITOR’S PICK");
    expect(feature?.textContent).toContain("Still thinkingabout Frieren?");
    expect(feature?.textContent).toContain("6 quiet fantasy journeys to try next");
    const art = feature?.querySelector(".guides-feature-fallback");
    expect(art?.getAttribute("src")).toBe("/guides/backgrounds/anime-like-frieren.svg");
    expect(art?.getAttribute("fetchpriority")).toBe("high");
    for (const image of root.querySelectorAll("img")) {
      expect(image.getAttribute("src")).toMatch(/^\/guides\/backgrounds\/.+\.svg$/);
    }
  });

  it("renders all 46 guide links with redesigned card details", () => {
    const cards = guideIndexDOM().querySelectorAll(".guides-poster-list > li");
    expect(cards).toHaveLength(46);
    guides.forEach((guide, index) => {
      const card = cards[index];
      const meta = guideCardMeta(guide);
      expect(card.getAttribute("style")).toBe(`--i:${index % 6}`);
      expect(card.querySelector("a")?.getAttribute("href")).toBe(`/guides/${guide.slug}`);
      expect(card.querySelector("a")?.getAttribute("aria-label")).toBe(guide.title);
      expect(card.querySelector(".guides-poster-art")?.getAttribute("src")).toBe(
        guideCardBackground(guide),
      );
      expect(card.querySelector(".guides-poster-kicker")?.textContent).toBe(
        `${guideCardKicker(guide)}${String(index + 1).padStart(2, "0")} / FIELD NOTES`,
      );
      expect(card.querySelector(".guides-poster-title")?.textContent).toBe(meta.name);
      expect(card.querySelector(".guides-poster-subtitle")?.textContent).toBe(meta.subtitle);
      const watermark = card.querySelector(".guides-poster-watermark");
      expect(watermark?.textContent).toBe(meta.name);
      expect(watermark?.getAttribute("aria-hidden")).toBe("true");
      expect(card.querySelector(".guides-poster-footer .guides-poster-tags")?.textContent).toBe(
        meta.genres.join(" / "),
      );
      const picks = guide.sections.flatMap((section) => section.picks ?? []).length;
      expect(card.querySelector(".guides-poster-footer .guides-poster-count")?.textContent).toContain(
        picks ? `${picks} picks` : "Read guide",
      );
    });
  });
});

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
    expect(guides).toHaveLength(46);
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
