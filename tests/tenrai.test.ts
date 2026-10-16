import { afterEach, expect, it, vi } from "vitest";
import { tenrai } from "../src/providers/tenrai/index";
import { env } from "../server/config";
const original = { ...env };
afterEach(() => {
  Object.assign(env, original);
  vi.unstubAllGlobals();
});
it("returns attributed excerpts and source recommendation categories without pretending they are AI", async () => {
  env.TENRAI_ENABLED = true;
  env.TENRAI_REVIEWS_ENABLED = true;
  const base = {
    url: "https://myanimelist.net/reviews.php?id=991234",
    date: "2026-01-01T00:00:00+00:00",
    review: "TEST FIXTURE — " + "A long opinion. ".repeat(100),
    score: 8,
    user: { username: "TEST FIXTURE" },
    is_spoiler: false,
  };
  const records = [
    { ...base, mal_id: 991234, tags: ["Recommended"] },
    { ...base, mal_id: 991235, tags: ["Mixed Feelings"] },
    { ...base, mal_id: 991236, tags: ["Not Recommended"] },
    { ...base, mal_id: 991237, tags: ["Recommended"], is_spoiler: true },
  ];
  const mock = vi.fn(
    async (url: string) =>
      new Response(
        JSON.stringify({
          data: [...records, records[0]],
          pagination: { has_next_page: true },
        }),
        { headers: { "X-Test-Request": url } },
      ),
  );
  vi.stubGlobal("fetch", mock);
  const result = await tenrai.reviews(991234, 1);
  expect(result.items).toHaveLength(3);
  expect(result.items.map((r) => r.sentiment)).toEqual([
    "positive",
    "mixed",
    "negative",
  ]);
  expect(
    result.items.every(
      (r) =>
        r.provider === "tenrai" &&
        r.sentimentOrigin === "source" &&
        !r.model &&
        r.text!.length <= 801,
    ),
  ).toBe(true);
  const request = new URL(mock.mock.calls[0][0] as string);
  expect(request.origin).toBe("https://api.tenrai.org");
  expect(request.searchParams.get("spoilers")).toBe("false");
  expect(result.hasNextPage).toBe(true);
});
