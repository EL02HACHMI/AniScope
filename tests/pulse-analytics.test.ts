// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { aniwaPosts } from "../src/shared/aniwa";

beforeEach(() => {
  vi.resetModules();
  localStorage.clear();
  document.head.innerHTML = "";
  delete window.gtag;
  delete window.dataLayer;
});
afterEach(() => {
  vi.restoreAllMocks();
  vi.unstubAllGlobals();
  localStorage.clear();
  document.head.innerHTML = "";
  delete window.gtag;
  delete window.dataLayer;
});

const actions = ["catalogue", "guide", "memory"] as const;
const post = aniwaPosts[0];

describe("Pulse analytics uses existing opt-in consent", () => {
  it.each([null, "denied", "true", "invalid"])(
    "sends nothing with consent %s even when gtag exists",
    async (consent) => {
      if (consent !== null) localStorage.setItem("cookie-consent", consent);
      const gtag = vi.fn();
      const fetch = vi.fn();
      window.gtag = gtag;
      vi.stubGlobal("fetch", fetch);
      const { trackPulseAction } = await import("../src/pulse-analytics");
      for (const action of actions) trackPulseAction(action, post.slug);
      expect(gtag).not.toHaveBeenCalled();
      expect(fetch).not.toHaveBeenCalled();
      expect(document.querySelector("script")).toBeNull();
      expect(window.dataLayer).toBeUndefined();
    },
  );

  it("starts only after existing consent is accepted and stops after denial", async () => {
    const gtag = vi.fn();
    const fetch = vi.fn();
    window.gtag = gtag;
    vi.stubGlobal("fetch", fetch);
    const { grantAnalyticsConsent, denyAnalyticsConsent } =
      await import("../src/analytics");
    const { trackPulseAction } = await import("../src/pulse-analytics");
    for (const action of actions) trackPulseAction(action, post.slug);
    expect(gtag).not.toHaveBeenCalled();
    grantAnalyticsConsent();
    expect(localStorage.getItem("cookie-consent")).toBe("accepted");
    for (const action of actions) trackPulseAction(action, post.slug);
    expect(gtag.mock.calls).toEqual(
      actions.map((action) => [
        "event",
        `pulse_${action}_click`,
        { article_slug: post.slug },
      ]),
    );
    denyAnalyticsConsent();
    for (const action of actions) trackPulseAction(action, post.slug);
    expect(gtag).toHaveBeenCalledTimes(3);
    expect(fetch).not.toHaveBeenCalled();
    expect(document.querySelector("script")).toBeNull();
  });

  it("sends only action and article slug, never article or user-entered text", async () => {
    localStorage.setItem("cookie-consent", "accepted");
    window.history.replaceState(
      null,
      "",
      "/pulse?search=private-search#private-scene",
    );
    const gtag = vi.fn();
    window.gtag = gtag;
    const { trackPulseAction } = await import("../src/pulse-analytics");
    try {
      for (const article of aniwaPosts) {
        for (const action of actions) trackPulseAction(action, article.slug);
      }
      expect(gtag).toHaveBeenCalledTimes(aniwaPosts.length * actions.length);
      for (const [event, name, payload] of gtag.mock.calls) {
        expect(event).toBe("event");
        expect(actions.some((action) => name === `pulse_${action}_click`)).toBe(
          true,
        );
        expect(Object.keys(payload)).toEqual(["article_slug"]);
        expect(
          aniwaPosts.some((article) => article.slug === payload.article_slug),
        ).toBe(true);
      }
      const sent = JSON.stringify(gtag.mock.calls);
      expect(sent).not.toContain("private-search");
      expect(sent).not.toContain("private-scene");
      for (const article of aniwaPosts) {
        expect(sent).not.toContain(article.title);
        expect(sent).not.toContain(article.question);
        expect(sent).not.toContain(article.excerpt);
      }
    } finally {
      window.history.replaceState(null, "", "/");
    }
  });

  it("fails closed when consent storage is blocked", async () => {
    window.gtag = vi.fn();
    vi.spyOn(Storage.prototype, "getItem").mockImplementation(() => {
      throw new Error("Storage blocked");
    });
    const { trackPulseAction } = await import("../src/pulse-analytics");
    for (const action of actions)
      expect(() => trackPulseAction(action, post.slug)).not.toThrow();
    expect(window.gtag).not.toHaveBeenCalled();
  });

  it("does not install a tracker when accepted consent has no gtag", async () => {
    localStorage.setItem("cookie-consent", "accepted");
    const { trackPulseAction } = await import("../src/pulse-analytics");
    for (const action of actions)
      expect(() => trackPulseAction(action, post.slug)).not.toThrow();
    expect(window.gtag).toBeUndefined();
    expect(window.dataLayer).toBeUndefined();
    expect(document.querySelector("script")).toBeNull();
  });
});
