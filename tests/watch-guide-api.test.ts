import { afterAll, afterEach, beforeAll, expect, it, vi } from "vitest";
import { buildApp } from "../server/app";
import { providers } from "../server/catalog";
import { anime, review } from "./fixtures";

const app = await buildApp();
beforeAll(() => app.ready());
afterAll(() => app.close());
afterEach(() => vi.restoreAllMocks());
it("serves the public explanation with AI disabled and always reads page one", async () => {
  vi.spyOn(providers[0], "detail").mockResolvedValue({
    ...anime,
    id: "anilist:99501",
  });
  const rows = ["a", "b", "c"].map((id, i) => ({
    ...review,
    id,
    externalId: id,
    author: id,
    text:
      i === 0
        ? "The animation is beautiful, but the pacing is rushed."
        : i === 1
          ? "The music is excellent and the characters are shallow."
          : "The premise is interesting and the writing is inconsistent.",
  }));
  const source = vi
    .spyOn(providers[0], "reviews")
    .mockResolvedValue({ items: rows, hasNextPage: true });
  const response = await app.inject({
    method: "POST",
    url: "/api/v1/anime/anilist:99501/watch-guide",
    payload: { language: "en", hideSpoilers: true },
    headers: { origin: "http://localhost:5173" },
  });
  expect(response.statusCode).toBe(200);
  expect(response.json().mode).toBe("themes");
  expect(response.json().sampleSize).toBe(3);
  expect(response.json().watch.length).toBeGreaterThan(0);
  expect(source).toHaveBeenCalledWith(99501, 1, "recent");
  expect(JSON.stringify(response.json())).not.toContain("textTruncated");
});
it("reports source failure and rejects disabling spoiler protection", async () => {
  vi.spyOn(providers[0], "detail").mockResolvedValue({
    ...anime,
    id: "anilist:99502",
  });
  vi.spyOn(providers[0], "reviews").mockRejectedValue(
    new Error("TEST provider unavailable"),
  );
  const response = await app.inject({
    method: "POST",
    url: "/api/v1/anime/anilist:99502/watch-guide",
    payload: { language: "en" },
    headers: { origin: "http://localhost:5173" },
  });
  expect(response.statusCode).toBe(503);
  expect(response.json().error.code).toBe("SOURCE_REVIEWS_UNAVAILABLE");
  const unsafe = await app.inject({
    method: "POST",
    url: "/api/v1/anime/anilist:99502/watch-guide",
    payload: { hideSpoilers: false },
    headers: { origin: "http://localhost:5173" },
  });
  expect(unsafe.statusCode).toBe(400);
});
