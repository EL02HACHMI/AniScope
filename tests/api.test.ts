import * as billingAccess from "../server/billing";
import { env } from "../server/config";
import { beforeAll, afterAll, describe, it, expect, vi } from "vitest";
import { buildApp } from "../server/app";
import { providers } from "../server/catalog";
import { anime, review } from "./fixtures";
import {
  createRouletteSessionId,
  rouletteUsageCookie,
  signRouletteUsage,
} from "../server/roulette-quota";
const app = await buildApp();
beforeAll(async () => { vi.spyOn(billingAccess, "premiumAccess").mockResolvedValue({ active: true, authenticated: true, authenticationRequired: true, hasSubscription: true, legacyAvailable: false }); await app.ready(); });
afterAll(async () => app.close());
describe("public API and graceful configuration", () => {
  it("enforces the weekly free roulette limit while allowing Premium and the active session", async () => {
    const accessSpy = vi.spyOn(billingAccess, "premiumAccess");
    accessSpy.mockResolvedValue({
      active: false,
      authenticated: false,
      authenticationRequired: true,
      hasSubscription: false,
      legacyAvailable: false,
    });
    const usage = {
      usedAt: Date.now() - 1000,
      sessionId: createRouletteSessionId(),
    };
    const cookie = `${rouletteUsageCookie}=${signRouletteUsage(usage)}`;
    const base = {
      method: "POST" as const,
      url: "/api/v1/roulette",
      payload: { genres: ["Action"] },
      headers: { origin: "http://localhost:5173", cookie },
    };
    const blocked = await app.inject(base);
    expect(blocked.statusCode).toBe(429);
    expect(blocked.json().error.code).toBe("ROULETTE_WEEKLY_LIMIT");

    const continuation = await app.inject({
      ...base,
      payload: { genres: ["Action"], sessionId: usage.sessionId },
    });
    expect(continuation.json().error.code).toBe("ROULETTE_UNAVAILABLE");

    accessSpy.mockResolvedValue({
      active: true,
      authenticated: true,
      authenticationRequired: true,
      hasSubscription: true,
      legacyAvailable: false,
    });
    const premium = await app.inject(base);
    expect(premium.json().error.code).toBe("ROULETTE_UNAVAILABLE");

    accessSpy.mockResolvedValue({
      active: true,
      authenticated: true,
      authenticationRequired: true,
      hasSubscription: true,
      legacyAvailable: false,
    });
  });
  it("keeps Premium auth separate from retired favourites and community endpoints", async () => {
    const previous = env.CATALOG_ONLY;
    env.CATALOG_ONLY = true;
    try {
      expect((await app.inject("/api/v1/config")).json().authEnabled).toBe(
        false,
      );
      for (const path of [
        "/watchlist",
        "/community/reviews/mine",
        "/moderation/reports",
      ]) {
        const response = await app.inject("/api/v1" + path);
        expect(response.statusCode).toBe(410);
        expect(response.json().error.code).toBe("FEATURE_REMOVED");
      }
      expect((await app.inject("/api/v1/auth/me")).statusCode).toBe(503);
    } finally {
      env.CATALOG_ONLY = previous;
    }
  });
  it("responds to health and provider status", async () => {
    expect((await app.inject("/health")).statusCode).toBe(200);
    expect((await app.inject("/health/ready")).statusCode).toBe(200);
    const r = await app.inject("/api/v1/providers/status");
    expect(r.json().providers.every((p: any) => !p.enabled)).toBe(true);
  });
  it("provides config, OpenAPI and honest empty discovery", async () => {
    expect(
      (await app.inject("/api/v1/discover/community?mode=controversial")).json()
        .items,
    ).toEqual([]);
    expect(
      (await app.inject("/api/v1/discover/community?mode=invalid")).statusCode,
    ).toBe(400);
    expect((await app.inject("/api/v1/config")).statusCode).toBe(200);
    const config = (await app.inject("/api/v1/config")).json();
    expect(config.stripeEnabled).toBe(false);
    // Without Stripe keys the billing endpoints fail honestly (503),
    // never fabricating a checkout session.
    for (const path of ["/billing/subscription-session", "/billing/donation-session"]) {
      const blocked = await app.inject({
        method: "POST",
        url: "/api/v1" + path,
        payload: { language: "en", amount: "5" },
        headers: { origin: "http://localhost:5173" },
      });
      expect(blocked.statusCode, path).toBe(503);
      expect(blocked.json().error.code).toBe(path.includes("subscription") ? "AUTH_DISABLED" : "STRIPE_NOT_CONFIGURED");
    }
    expect(
      (
        await app.inject({
          method: "POST",
          url: "/api/v1/billing/donation-session",
          payload: { amount: "7", language: "en" },
          headers: { origin: "http://localhost:5173" },
        })
      ).statusCode,
    ).toBe(400);
    expect((await app.inject("/api/docs/json")).json().openapi).toBeTruthy();
    const r = await app.inject("/api/v1/search");
    expect(r.json().items).toEqual([]);
    expect(r.json().availability).toBe("not_configured");
    expect(r.json().warnings.length).toBeGreaterThan(0);
  });
  it("accepts bounded outbound click events and rejects unsafe payloads", async () => {
    const accepted = await app.inject({
      method: "POST",
      url: "/api/v1/events/outbound",
      payload: {
        provider: "amazon",
        animeId: "tenrai:269",
        language: "en",
        placement: "detail-watch",
      },
      headers: { origin: "http://localhost:5173" },
    });
    expect(accepted.statusCode).toBe(200);
    expect(accepted.json()).toEqual({ ok: true });
    const rejected = await app.inject({
      method: "POST",
      url: "/api/v1/events/outbound",
      payload: { provider: "netflix", animeId: "tenrai:269" },
      headers: { origin: "http://localhost:5173" },
    });
    expect(rejected.statusCode).toBe(400);
  });
  it("rejects malformed input and unsafe origins", async () => {
    expect((await app.inject("/api/v1/search?page=0")).statusCode).toBe(400);
    expect((await app.inject("/api/v1/anime/bad")).statusCode).toBe(404);
    expect(
      (
        await app.inject({
          method: "POST",
          url: "/api/v1/auth/login",
          payload: {},
          headers: { origin: "https://evil.invalid" },
        })
      ).statusCode,
    ).toBe(403);
  });
  it("validates memory search input and never fabricates unavailable catalogue results", async () => {
    const invalid = await app.inject({
      method: "POST",
      url: "/api/v1/memory-search",
      payload: { description: "short" },
      headers: { origin: "http://localhost:5173" },
    });
    expect(invalid.statusCode).toBe(400);
    expect(invalid.json().error.code).toBe("INVALID_INPUT");
    const unavailable = await app.inject({
      method: "POST",
      url: "/api/v1/memory-search",
      payload: {
        description: "A student discovers supernatural powers at school.",
        language: "en",
      },
      headers: { origin: "http://localhost:5173" },
    });
    expect(unavailable.statusCode).toBe(503);
    expect(unavailable.json().items).toBeUndefined();
  });
  it("covers all detail endpoints with explicitly mocked provider fixtures", async () => {
    const p = providers[0];
    const mocks = [
      vi.spyOn(p, "detail").mockResolvedValue(anime),
      vi
        .spyOn(p, "reviews")
        .mockResolvedValue({ items: [review], hasNextPage: false }),
      vi.spyOn(p, "recommendations").mockResolvedValue([anime]),
    ];
    try {
      for (const part of [
        "",
        "/scores",
        "/reviews",
        "/statistics",
        "/recommendations",
      ]) {
        const r = await app.inject("/api/v1/anime/anilist:1" + part);
        expect(r.statusCode, part).toBe(200);
      }
      expect(
        (
          await app.inject("/api/v1/anime/anilist:1/reviews?sentiment=negative")
        ).json().items,
      ).toEqual([]);
      const summary = await app.inject("/api/v1/anime/anilist:1/summary");
      expect(summary.statusCode).toBe(503);
      expect(summary.json().error.code).toBe("AI_DISABLED");
      const editorial = await app.inject({
        method: "POST",
        url: "/api/v1/anime/anilist:1/editorial",
        payload: { language: "ar", hideSpoilers: true },
        headers: { origin: "http://localhost:5173" },
      });
      expect(editorial.statusCode).toBe(200);
      expect(editorial.json().mode).toBe("insufficient");
      const invalidEditorial = await app.inject({
        method: "POST",
        url: "/api/v1/anime/anilist:1/editorial",
        payload: { preferences: "x".repeat(801) },
        headers: { origin: "http://localhost:5173" },
      });
      expect(invalidEditorial.statusCode).toBe(400);
      mocks[1].mockRejectedValueOnce(
        new Error("TEST FIXTURE upstream unavailable"),
      );
      const unavailableEditorial = await app.inject({
        method: "POST",
        url: "/api/v1/anime/anilist:1/editorial",
        payload: { language: "fr" },
        headers: { origin: "http://localhost:5173" },
      });
      expect(unavailableEditorial.statusCode).toBe(503);
      expect(unavailableEditorial.json().error.code).toBe(
        "SOURCE_REVIEWS_UNAVAILABLE",
      );
    } finally {
      mocks.forEach((m) => m.mockRestore());
    }
  });
  it("returns newest reviews first and respects explicit rating sorts", async () => {
    const p = providers[0];
    const older = {
      ...review,
      id: "anilist:older",
      externalId: "older",
      publishedAt: "2025-01-01T00:00:00Z",
      rating: 9,
      scale: 10,
    };
    const newer = {
      ...review,
      id: "anilist:newer",
      externalId: "newer",
      publishedAt: "2026-01-01T00:00:00Z",
      rating: 5,
      scale: 10,
    };
    const detail = vi.spyOn(p, "detail").mockResolvedValue(anime);
    const reviews = vi
      .spyOn(p, "reviews")
      .mockResolvedValue({ items: [older, newer], hasNextPage: false });
    try {
      const recent = await app.inject(
        "/api/v1/anime/anilist:1/reviews?sort=recent",
      );
      expect(recent.statusCode).toBe(200);
      expect(recent.json().items.map((r: { id: string }) => r.id)).toEqual([
        "anilist:newer",
        "anilist:older",
      ]);
      expect(reviews).toHaveBeenCalledWith(1, 1, "recent");

      const highest = await app.inject(
        "/api/v1/anime/anilist:1/reviews?sort=highest",
      );
      expect(highest.json().items.map((r: { id: string }) => r.id)).toEqual([
        "anilist:older",
        "anilist:newer",
      ]);
      expect(reviews).toHaveBeenCalledWith(1, 1, "highest");
    } finally {
      detail.mockRestore();
      reviews.mockRestore();
    }
  });
  it("validates affinity requests and reports disabled AI without fabricated scores", async () => {
    const request = (payload: unknown) =>
      app.inject({
        method: "POST",
        url: "/api/v1/anime/anilist:1/affinity",
        payload: payload as any,
        headers: { origin: "http://localhost:5173" },
      });
    expect((await request({ preferences: "" })).statusCode).toBe(400);
    const response = await request({
      preferences: "I enjoy science fiction adventures.",
      language: "fr",
    });
    expect(response.statusCode).toBe(503);
    expect(response.json().error.code).toBe("AI_DISABLED");
    expect(response.json().percentage).toBeUndefined();
  });
  it("returns a structured provider outage, without fake data", async () => {
    const mock = vi
      .spyOn(providers[0], "detail")
      .mockRejectedValue(new Error("private upstream details"));
    const r = await app.inject("/api/v1/anime/anilist:1");
    expect(r.statusCode).toBe(500);
    expect(r.body).not.toContain("private upstream");
    mock.mockRestore();
  });
  it("gates every community endpoint when database/auth is disabled", async () => {
    const routes: [string, string][] = [
      ["POST", "/auth/register"],
      ["POST", "/auth/login"],
      ["POST", "/auth/logout"],
      ["GET", "/auth/me"],
      ["DELETE", "/auth/me"],
      ["GET", "/watchlist"],
      ["PUT", "/watchlist/anilist:1"],
      ["DELETE", "/watchlist/anilist:1"],
      ["GET", "/preferences"],
      ["PUT", "/preferences"],
      ["GET", "/community/reviews/mine"],
      ["POST", "/community/reviews"],
      ["PUT", "/community/reviews/x"],
      ["DELETE", "/community/reviews/x"],
      ["POST", "/community/reviews/x/report"],
      ["GET", "/moderation/reports"],
      ["PUT", "/moderation/reviews/x"],
    ];
    for (const [method, path] of routes) {
      const r = await app.inject({
        method: method as any,
        url: "/api/v1" + path,
        headers: { origin: "http://localhost:5173" },
      });
      expect(r.statusCode, path).toBe(503);
    }
  });
  it("limits abusive reads", async () => {
    const fresh = await buildApp();
    try {
      for (let i = 0; i < 100; i++) await fresh.inject("/health");
      expect((await fresh.inject("/health")).statusCode).toBe(429);
    } finally {
      await fresh.close();
    }
  });
});

it("accepts the local browser loopback alias only in development", async () => {
  const previous = env.NODE_ENV;
  env.NODE_ENV = "development";
  let development;
  try {
    development = await buildApp();
  } finally {
    env.NODE_ENV = previous;
  }
  try {
    const response = await development.inject({
      method: "POST",
      url: "/api/v1/anime/anilist:1/affinity",
      headers: { origin: "http://127.0.0.1:5173" },
      payload: { preferences: "I enjoy character development." },
    });
    expect(response.statusCode).toBe(503);
    expect(response.json().error.code).toBe("AI_DISABLED");
  } finally {
    await development.close();
  }
  const response = await app.inject({
    method: "POST",
    url: "/api/v1/anime/anilist:1/affinity",
    headers: { origin: "http://127.0.0.1:5173" },
    payload: { preferences: "I enjoy character development." },
  });
  expect(response.statusCode).toBe(403);
});
