import { afterEach, expect, it, vi } from "vitest";
import { env } from "../server/config";
import { localizedContent } from "../server/translation";
import { anime, review } from "./fixtures";
vi.mock("node:fs/promises", () => ({
  mkdir: vi.fn(),
  writeFile: vi.fn(),
  rename: vi.fn(),
  readFile: vi.fn().mockRejectedValue(new Error("no cached translation")),
}));
afterEach(() => {
  env.TRANSLATION_ENABLED = false;
  env.AI_API_KEY = "";
  vi.unstubAllGlobals();
});
it("never labels an untranslated original as Arabic", async () => {
  const result = await localizedContent(anime, [review], "ar", true);
  expect(result.status).toBe("unavailable");
  expect(result.reviews[0].text).toBe(review.text);
});
it("translates only real IDs, hides the key, deduplicates and caches the paid request", async () => {
  env.TRANSLATION_ENABLED = true;
  env.AI_BASE_URL = "https://api.openai.com/v1";
  env.AI_CLIENT = "generic";
  env.AI_API_KEY = "TEST_FIXTURE_CREDENTIAL";
  const fetch = vi.fn().mockResolvedValue(
    new Response(
      JSON.stringify({
        status: "completed",
        output: [
          {
            content: [
              {
                type: "output_text",
                text: JSON.stringify({
                  title: anime.title,
                  synopsis: "ملخص اختباري مترجم",
                  genres: [{ name: "Sci-Fi", label: "خيال علمي" }],
                  reviews: [
                    { id: review.id, text: "رأي اختباري مترجم بأمانة" },
                  ],
                }),
              },
            ],
          },
        ],
      }),
    ),
  );
  vi.stubGlobal("fetch", fetch);
  const item = { ...anime, title: anime.title + " translation fixture" };
  const [first, second] = await Promise.all([
    localizedContent(item, [review], "ar", true),
    localizedContent(item, [review], "ar", true),
  ]);
  expect(fetch).toHaveBeenCalledTimes(1);
  expect(first).toEqual(second);
  expect(first.status).toBe("translated");
  expect(first.reviews[0].id).toBe(review.id);
  expect(JSON.stringify(first)).not.toContain(env.AI_API_KEY);
  const call = fetch.mock.calls[0] as unknown as [string, RequestInit];
  expect(call[0]).toBe("https://api.openai.com/v1/responses");
  expect(JSON.parse(call[1].body as string).store).toBe(false);
  await localizedContent(item, [review], "ar", true);
  expect(fetch).toHaveBeenCalledTimes(1);
});
it("rejects hallucinated review IDs instead of publishing a translation", async () => {
  env.TRANSLATION_ENABLED = true;
  env.AI_BASE_URL = "https://api.openai.com/v1";
  env.AI_CLIENT = "generic";
  env.AI_API_KEY = "TEST_FIXTURE_CREDENTIAL";
  vi.stubGlobal(
    "fetch",
    vi.fn().mockResolvedValue(
      new Response(
        JSON.stringify({
          status: "completed",
          output: [
            {
              content: [
                {
                  type: "output_text",
                  text: JSON.stringify({
                    title: anime.title,
                    synopsis: "اختبار",
                    genres: [{ name: "Sci-Fi", label: "خيال علمي" }],
                    reviews: [{ id: "invented:999", text: "رأي غير موجود" }],
                  }),
                },
              ],
            },
          ],
        }),
      ),
    ),
  );
  await expect(
    localizedContent(
      { ...anime, title: "TEST FIXTURE invalid translation" },
      [review],
      "ar",
      true,
    ),
  ).rejects.toMatchObject({ code: "TRANSLATION_INVALID" });
});
