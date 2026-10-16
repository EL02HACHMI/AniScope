import { describe, it, expect, beforeAll, afterAll, vi } from "vitest";
import { analyze, invalidateAnalyses } from "../server/ai";
import { review } from "./fixtures";
import { env } from "../server/config";
import { db } from "../server/db";
import { buildApp } from "../server/app";
const enabled = !!process.env.TEST_DATABASE_URL;
describe.skipIf(!enabled)("real PostgreSQL community integration", () => {
  let app: Awaited<ReturnType<typeof buildApp>>;
  let cookieA = "",
    cookieB = "";
  let reviewId = "";
  const suffix = Date.now();
  const emailA = `test-a-${suffix}@example.invalid`,
    emailB = `test-b-${suffix}@example.invalid`;
  const password = "test-password-long-enough";
  const headers = (cookie = "") => ({ origin: env.CORS_ORIGIN, cookie });
  beforeAll(async () => {
    env.AUTH_ENABLED = true;
    env.SESSION_SECRET = "test-session-secret-at-least-thirty-two-characters";
    env.ADMIN_EMAILS = emailB;
    app = await buildApp();
    await db.anime.upsert({
      where: { id: "anilist:99999999" },
      create: { id: "anilist:99999999", title: "TEST DATABASE FIXTURE" },
      update: {},
    });
  });
  afterAll(async () => {
    await db.user.deleteMany({ where: { email: { in: [emailA, emailB] } } });
    await db.anime.deleteMany({ where: { id: "anilist:99999999" } });
    env.AUTH_ENABLED = false;
    await app.close();
    await db.$disconnect();
  });
  it("registers users, rejects duplicates, logs in and sets HttpOnly cookie", async () => {
    for (const [email, name] of [
      [emailA, "Test A"],
      [emailB, "Test moderator"],
    ]) {
      expect(
        (
          await app.inject({
            method: "POST",
            url: "/api/v1/auth/register",
            headers: headers(),
            payload: { email, name, password },
          })
        ).statusCode,
      ).toBe(201);
    }
    const dupe = await app.inject({
      method: "POST",
      url: "/api/v1/auth/register",
      headers: headers(),
      payload: { email: emailA, name: "Duplicate", password },
    });
    expect(dupe.statusCode).toBe(409);
    for (const [email, set] of [
      [emailA, (s: string) => (cookieA = s)],
      [emailB, (s: string) => (cookieB = s)],
    ] as const) {
      const res = await app.inject({
        method: "POST",
        url: "/api/v1/auth/login",
        headers: headers(),
        payload: { email, password },
      });
      expect(res.statusCode).toBe(200);
      expect(String(res.headers["set-cookie"])).toContain("HttpOnly");
      set(String(res.headers["set-cookie"]).split(";")[0]);
    }
    expect(
      (
        await app.inject({ url: "/api/v1/auth/me", headers: headers(cookieA) })
      ).json().email,
    ).toBe(emailA);
  });
  it("enforces watchlist ownership and saves preferences", async () => {
    expect(
      (
        await app.inject({
          method: "PUT",
          url: "/api/v1/watchlist/anilist:99999999",
          headers: headers(cookieA),
        })
      ).statusCode,
    ).toBe(200);
    expect(
      (
        await app.inject({
          url: "/api/v1/watchlist",
          headers: headers(cookieA),
        })
      ).json(),
    ).toHaveLength(1);
    expect(
      (
        await app.inject({
          url: "/api/v1/watchlist",
          headers: headers(cookieB),
        })
      ).json(),
    ).toHaveLength(0);
    expect(
      (
        await app.inject({
          method: "PUT",
          url: "/api/v1/preferences",
          headers: headers(cookieA),
          payload: { genres: ["Action"] },
        })
      ).statusCode,
    ).toBe(200);
    expect(
      (
        await app.inject({
          url: "/api/v1/preferences",
          headers: headers(cookieA),
        })
      ).json().genres,
    ).toEqual(["Action"]);
    expect(
      (
        await app.inject({
          method: "DELETE",
          url: "/api/v1/watchlist/anilist:99999999",
          headers: headers(cookieA),
        })
      ).statusCode,
    ).toBe(200);
  });
  it("validates review create, duplicate prevention, edit and authorization", async () => {
    const input = {
      animeId: "anilist:99999999",
      rating: 8,
      text: "TEST FIXTURE — Ceci est un avis communautaire de test, sans contenu réel.",
      viewingStatus: "completed",
    };
    const res = await app.inject({
      method: "POST",
      url: "/api/v1/community/reviews",
      headers: headers(cookieA),
      payload: input,
    });
    expect(res.statusCode).toBe(201);
    reviewId = res.json().id;
    expect(
      (
        await app.inject({
          method: "POST",
          url: "/api/v1/community/reviews",
          headers: headers(cookieA),
          payload: input,
        })
      ).statusCode,
    ).toBe(409);
    expect(
      (
        await app.inject({
          method: "PUT",
          url: "/api/v1/community/reviews/" + reviewId,
          headers: headers(cookieB),
          payload: { rating: 2, text: input.text, viewingStatus: "watching" },
        })
      ).statusCode,
    ).toBe(404);
    expect(
      (
        await app.inject({
          method: "PUT",
          url: "/api/v1/community/reviews/" + reviewId,
          headers: headers(cookieA),
          payload: { rating: 9, text: input.text, viewingStatus: "watching" },
        })
      ).statusCode,
    ).toBe(200);
    expect(
      (
        await app.inject({
          url: "/api/v1/community/reviews/mine",
          headers: headers(cookieA),
        })
      ).json()[0].rating,
    ).toBe(9);
  });
  it("reports, moderates and hides reviews from public responses", async () => {
    expect(
      (
        await app.inject({
          method: "POST",
          url: `/api/v1/community/reviews/${reviewId}/report`,
          headers: headers(cookieB),
          payload: { reason: "TEST FIXTURE — signalement de test" },
        })
      ).statusCode,
    ).toBe(200);
    expect(
      (
        await app.inject({
          url: "/api/v1/moderation/reports",
          headers: headers(cookieA),
        })
      ).statusCode,
    ).toBe(403);
    expect(
      (
        await app.inject({
          url: "/api/v1/moderation/reports",
          headers: headers(cookieB),
        })
      ).json(),
    ).toHaveLength(1);
    expect(
      (
        await app.inject({
          method: "PUT",
          url: "/api/v1/moderation/reviews/" + reviewId,
          headers: headers(cookieB),
          payload: { hidden: true },
        })
      ).statusCode,
    ).toBe(200);
    expect(
      (await app.inject("/api/v1/anime/anilist:99999999/reviews")).json().items,
    ).toHaveLength(0);
    expect(
      (
        await app.inject({
          method: "DELETE",
          url: "/api/v1/community/reviews/" + reviewId,
          headers: headers(cookieA),
        })
      ).statusCode,
    ).toBe(200);
  });
  it("persists community analysis, reuses it and refreshes an expired database entry", async () => {
    const previous = {
      provider: env.AI_PROVIDER,
      model: env.AI_MODEL,
      key: env.AI_API_KEY,
    };
    env.AI_PROVIDER = "openai-compatible";
    env.AI_MODEL = "database-test-fixture";
    env.AI_API_KEY = "test-only-key";
    const sample = Array.from({ length: 5 }, (_, i) => ({
      ...review,
      id: `community:fixture-${i}`,
      externalId: `fixture-${i}`,
      animeId: "anilist:99999999",
      provider: "community" as const,
    }));
    const output = {
      summary: "TEST FIXTURE — synthèse persistée.",
      positive: [],
      negative: [],
      themes: [],
      disagreements: [],
      classifications: sample.map((r) => ({
        reviewId: r.id,
        sentiment: "positive",
        confidence: 0.8,
      })),
    };
    const mock = vi.fn().mockImplementation(
      async () =>
        new Response(
          JSON.stringify({
            status: "completed",
            output: [
              {
                content: [
                  { type: "output_text", text: JSON.stringify(output) },
                ],
              },
            ],
          }),
        ),
    );
    vi.stubGlobal("fetch", mock);
    try {
      const first = await analyze("anilist:99999999", sample);
      await analyze("anilist:99999999", sample);
      expect(mock).toHaveBeenCalledTimes(1);
      await db.animeSummary.update({
        where: { inputHash: first.inputHash },
        data: { expiresAt: new Date(Date.now() - 1000) },
      });
      await invalidateAnalyses([]);
      await analyze("anilist:99999999", sample);
      expect(mock).toHaveBeenCalledTimes(2);
      const stored = await db.animeSummary.findUniqueOrThrow({
        where: { inputHash: first.inputHash },
      });
      expect(stored.expiresAt.getTime()).toBeGreaterThan(Date.now());
    } finally {
      env.AI_PROVIDER = previous.provider;
      env.AI_MODEL = previous.model;
      env.AI_API_KEY = previous.key;
      vi.unstubAllGlobals();
      await invalidateAnalyses(["anilist:99999999"]);
    }
  });
  it("deletes accounts and revokes sessions", async () => {
    expect(
      (
        await app.inject({
          method: "DELETE",
          url: "/api/v1/auth/me",
          headers: headers(cookieA),
          payload: { password },
        })
      ).statusCode,
    ).toBe(200);
    expect(
      (await app.inject({ url: "/api/v1/auth/me", headers: headers(cookieA) }))
        .statusCode,
    ).toBe(401);
    expect(
      (
        await app.inject({
          method: "POST",
          url: "/api/v1/auth/logout",
          headers: headers(cookieB),
        })
      ).statusCode,
    ).toBe(200);
    expect(
      (await app.inject({ url: "/api/v1/auth/me", headers: headers(cookieB) }))
        .statusCode,
    ).toBe(401);
  });
});
