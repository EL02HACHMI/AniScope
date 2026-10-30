import { afterAll, beforeAll, describe, expect, it } from "vitest";
import { buildApp } from "../server/app";
import { parsePersonalRedirect, reduceProfile } from "../server/personal";

const app = await buildApp();

beforeAll(async () => {
  await app.ready();
});

afterAll(async () => {
  await app.close();
});

describe("personal import API", () => {
  it("returns a clear not-configured state when no OAuth credentials exist", async () => {
    const response = await app.inject(
      "/api/v1/personal/auth-url?provider=anilist&redirect=https://localhost:5173/passport",
    );
    expect(response.statusCode).toBe(503);
    expect(response.json().error.code).toBe("NOT_CONFIGURED");
  });

  it("rejects redirect origins outside the site and local dev hosts", async () => {
    const response = await app.inject(
      "/api/v1/personal/auth-url?provider=anilist&redirect=https://evil.example/cb",
    );
    expect(response.statusCode).toBe(400);
    expect(response.json().error.code).toBe("INVALID_REDIRECT");
  });

  it("keeps import stateless and gated when not configured", async () => {
    const response = await app.inject(
      "/api/v1/personal/import?provider=anilist&code=abc&redirect=https://localhost:5173/passport",
    );
    expect(response.statusCode).toBe(503);
    expect(response.json().error.code).toBe("NOT_CONFIGURED");
  });
});

describe("personal import helpers", () => {
  it("allows local dev redirect hosts only", () => {
    expect(() =>
      parsePersonalRedirect("http://127.0.0.1:5173/passport"),
    ).not.toThrow();
    expect(() => parsePersonalRedirect("https://localhost:5173/passport")).not.toThrow();
    expect(() => parsePersonalRedirect("https://evil.example/cb")).toThrow();
  });

  it("reduces imported rated entries to a small genre profile", () => {
    const profile = reduceProfile("anilist", "tester", [
      { score: 8, genres: ["action", "sci-fi", "Action"] },
      { score: 4, genres: ["action"] },
      { score: 9, genres: ["drama"] },
    ]);
    expect(profile.source).toBe("anilist");
    expect(profile.username).toBe("tester");
    expect(profile.ratedCount).toBe(3);
    expect(profile.genres[0]).toEqual({ genre: "action", count: 2 });
    expect(profile.genres.length).toBeLessThanOrEqual(8);
    expect(profile.entries).toHaveLength(3);
    expect(profile.entries[0].genres).toContain("action");
  });
});
