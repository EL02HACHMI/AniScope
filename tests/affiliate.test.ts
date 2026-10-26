import { describe, expect, it } from "vitest";
import {
  amazonSearchUrl,
  crunchyrollSearchUrl,
} from "../src/shared/affiliate";
import { outboundEventSchema } from "../server/outbound";

describe("affiliate destination builders", () => {
  it("adds the Associates tag and keeps the title encoded", () => {
    const url = new URL(
      amazonSearchUrl("Natsume Yuujinchou & friends", {
        enabled: true,
        amazonTag: "aniworth-20",
        amazonDomain: "www.amazon.fr",
      }),
    );
    expect(url.origin).toBe("https://www.amazon.fr");
    expect(url.pathname).toBe("/s");
    expect(url.searchParams.get("k")).toBe("Natsume Yuujinchou & friends");
    expect(url.searchParams.get("tag")).toBe("aniworth-20");
  });

  it("does not invent a tag when none is configured", () => {
    const url = new URL(amazonSearchUrl("Bleach"));
    expect(url.searchParams.has("tag")).toBe(false);
    expect(url.origin).toBe("https://www.amazon.com");
  });

  it("falls back to the default storefront for an invalid domain", () => {
    const url = new URL(
      amazonSearchUrl("Bleach", {
        enabled: false,
        amazonTag: null,
        amazonDomain: "https://evil.example/path",
      }),
    );
    expect(url.origin).toBe("https://www.amazon.com");
    expect(
      new URL(
        amazonSearchUrl("Bleach", {
          amazonDomain: "amazon.evil.example",
        }),
      ).origin,
    ).toBe("https://www.amazon.com");
  });

  it("keeps valid international Amazon storefronts", () => {
    expect(
      new URL(
        amazonSearchUrl("Bleach", { amazonDomain: "www.amazon.co.uk" }),
      ).origin,
    ).toBe("https://www.amazon.co.uk");
    expect(
      new URL(
        amazonSearchUrl("Bleach", { amazonDomain: "amazon.com.au" }),
      ).origin,
    ).toBe("https://amazon.com.au");
  });

  it("builds the official Crunchyroll search URL", () => {
    const url = new URL(crunchyrollSearchUrl("Spirited Away"));
    expect(url.origin).toBe("https://www.crunchyroll.com");
    expect(url.pathname).toBe("/search");
    expect(url.searchParams.get("q")).toBe("Spirited Away");
  });
});

describe("outbound event validation", () => {
  it("accepts a bounded, non-personal event", () => {
    const event = outboundEventSchema.parse({
      provider: "amazon",
      animeId: "tenrai:269",
      language: "en",
      placement: "detail-watch",
    });
    expect(event).toEqual({
      provider: "amazon",
      animeId: "tenrai:269",
      language: "en",
      placement: "detail-watch",
    });
  });

  it("rejects unknown providers and unsafe identifiers", () => {
    expect(
      outboundEventSchema.safeParse({
        provider: "wakanim",
        animeId: "tenrai:269",
      }).success,
    ).toBe(false);
    expect(
      outboundEventSchema.safeParse({
        provider: "amazon",
        animeId: "../../etc/passwd",
      }).success,
    ).toBe(false);
  });
});
