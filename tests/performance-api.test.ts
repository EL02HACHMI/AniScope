import { expect, it } from "vitest";
import { buildApp } from "../server/app";
it("compresses text, exposes timing and keeps personal/error responses out of public caches", async () => {
  const app = await buildApp();
  try {
    const publicResponse = await app.inject("/api/v1/config");
    expect(publicResponse.headers["cache-control"]).toBe(
      "public, max-age=30, s-maxage=60",
    );
    expect(publicResponse.headers["server-timing"]).toContain("app;dur=");
    for (const path of [
      "/api/v1/billing/access",
      "/api/v1/anime/nonexistent",
      "/api/v1/preferences",
    ]) {
      expect((await app.inject(path)).headers["cache-control"], path).toBe(
        "private, no-store",
      );
    }
    const compressed = await app.inject({
      url: "/api/docs/json",
      headers: { "accept-encoding": "gzip" },
    });
    expect(compressed.statusCode).toBe(200);
    expect(compressed.headers["content-encoding"]).toBe("gzip");
    expect(compressed.headers.vary).toContain("accept-encoding");
  } finally {
    await app.close();
  }
});
