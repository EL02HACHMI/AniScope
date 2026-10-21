// @vitest-environment jsdom
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";

beforeEach(() => {
  vi.resetModules();
  localStorage.clear();
  document.head.innerHTML = "";
  delete window.gtag;
  delete window.dataLayer;
});

afterEach(() => {
  vi.unstubAllGlobals();
});

describe("consent-gated analytics", () => {
  it("does not load GA before consent", async () => {
    const { configureAnalytics } = await import("../src/analytics");
    configureAnalytics("G-TEST123");
    expect(
      document.querySelector('script[src*="googletagmanager"]'),
    ).toBeNull();
  });

  it("loads GA after consent and records page views", async () => {
    const { configureAnalytics, grantAnalyticsConsent, trackPageView } =
      await import("../src/analytics");
    configureAnalytics("G-TEST123");
    grantAnalyticsConsent();
    const script = document.querySelector(
      'script[src*="googletagmanager"]',
    ) as HTMLScriptElement | null;
    expect(script?.src).toContain("G-TEST123");
    const calls: unknown[][] = [];
    window.gtag = (...args: unknown[]) => calls.push(args);
    trackPageView("/guides");
    expect(
      calls.some(
        (args) => args[0] === "event" && args[1] === "page_view",
      ),
    ).toBe(true);
  });

  it("sends outbound clicks to the first-party endpoint", async () => {
    const fetchMock = vi.fn().mockResolvedValue(new Response("{}"));
    vi.stubGlobal("fetch", fetchMock);
    const { trackOutboundEvent } = await import("../src/analytics");
    trackOutboundEvent("amazon", {
      animeId: "tenrai:1",
      placement: "detail-watch",
    });
    expect(fetchMock).toHaveBeenCalledWith(
      "/api/v1/events/outbound",
      expect.objectContaining({
        method: "POST",
        body: JSON.stringify({
          provider: "amazon",
          animeId: "tenrai:1",
          language: "en",
          placement: "detail-watch",
        }),
      }),
    );
  });
});
