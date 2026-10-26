import { describe, expect, it } from "vitest";
import {
  watchPlatformIds,
  watchPlatforms,
  watchPlatformSearchUrl,
  type WatchPlatformId,
} from "../src/shared/watch-availability";

describe("watch availability catalogue", () => {
  it("lists the five supported platforms exactly once, in display order", () => {
    expect(watchPlatforms.map((platform) => platform.id)).toEqual([
      "crunchyroll",
      "netflix",
      "prime-video",
      "hidive",
      "adn",
    ]);
    expect(watchPlatformIds).toHaveLength(watchPlatforms.length);
    expect(new Set(watchPlatforms.map((platform) => platform.id)).size).toBe(
      watchPlatforms.length,
    );
  });

  it("keeps public names and decorative brand tints well-formed", () => {
    for (const platform of watchPlatforms) {
      expect(platform.name.trim().length).toBeGreaterThan(0);
      expect(platform.brandColor).toMatch(/^#[0-9a-f]{6}$/i);
    }
  });

  it("builds each platform's official catalogue search URL", () => {
    const cases: Array<[WatchPlatformId, string, string, string]> = [
      ["crunchyroll", "https://www.crunchyroll.com", "/search", "q"],
      ["netflix", "https://www.netflix.com", "/search", "q"],
      ["prime-video", "https://www.primevideo.com", "/search", "phrase"],
      ["hidive", "https://www.hidive.com", "/search", "q"],
      ["adn", "https://animationdigitalnetwork.com", "/video", "search"],
    ];
    for (const [id, origin, pathname, queryKey] of cases) {
      const url = new URL(watchPlatformSearchUrl(id, "Sousou no Frieren"));
      expect(url.origin).toBe(origin);
      expect(url.pathname).toBe(pathname);
      expect(url.searchParams.get(queryKey)).toBe("Sousou no Frieren");
    }
  });

  it("encodes special characters in titles without breaking the URL", () => {
    const url = new URL(
      watchPlatformSearchUrl("prime-video", "Medaka Box & Oddities"),
    );
    expect(url.searchParams.get("phrase")).toBe("Medaka Box & Oddities");
  });

  it("never produces affiliate or tracking parameters", () => {
    for (const platform of watchPlatforms) {
      const url = new URL(platform.searchUrl("Bleach"));
      expect(url.searchParams.has("tag")).toBe(false);
      expect(url.searchParams.has("affiliate")).toBe(false);
    }
  });

  it("rejects an unsupported platform id", () => {
    expect(() =>
      watchPlatformSearchUrl("wakanim" as WatchPlatformId, "Bleach"),
    ).toThrow();
  });
});
