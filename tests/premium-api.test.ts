import { expect, it } from "vitest";
import { buildApp } from "../server/app";

it("does not require Premium for analysis endpoints", async () => {
  const app = await buildApp();
  try {
    for (const feature of ["editorial", "affinity", "summary"]) {
      const response = await app.inject({
        method: feature === "summary" ? "GET" : "POST",
        url: `/api/v1/anime/tenrai:1/${feature}`,
        ...(feature === "summary"
          ? {}
          : { payload: { language: "en", preferences: "I like adventures." } }),
        headers: { origin: "http://localhost:5173" },
        cookies: { aniworth_premium: "active" },
      });
      expect(response.statusCode).not.toBe(403);
      if (response.statusCode >= 400)
        expect(response.json().error.code).not.toBe("PREMIUM_REQUIRED");
    }
    expect((await app.inject("/api/v1/billing/access")).json()).toMatchObject({
      active: false,
      authenticated: false,
    });
  } finally {
    await app.close();
  }
});
