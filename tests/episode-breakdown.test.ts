import { afterEach, expect, it, vi } from "vitest";
import { episodeBreakdownFor } from "../server/catalog";
import { env } from "../server/config";
import type { Anime } from "../src/shared/types";

const original = { ...env };

afterEach(() => {
  Object.assign(env, original);
  vi.unstubAllGlobals();
});

const partial = {
  id: "anilist:1",
  malId: 1,
  format: "TV",
} as unknown as Anime;

it("uses the first enabled classifier to count filler and recaps", async () => {
  env.NODE_ENV = "development";
  env.ANILIST_ENABLED = false;
  env.KITSU_ENABLED = false;
  env.TENRAI_ENABLED = false;
  env.JIKAN_ENABLED = true;
  const mock = vi.fn(
    async () =>
      new Response(
        JSON.stringify({
          data: [
            { mal_id: 1, filler: false, recap: false },
            { mal_id: 2, filler: true, recap: false },
            { mal_id: 3, filler: false, recap: true },
            { mal_id: 4, filler: true, recap: false },
          ],
          pagination: { has_next_page: false, last_visible_page: 1 },
        }),
        { headers: { "Content-Type": "application/json" } },
      ),
  );
  vi.stubGlobal("fetch", mock);
  await expect(episodeBreakdownFor(partial)).resolves.toEqual({
    classified: 4,
    filler: 2,
    recap: 1,
    provider: "jikan",
    url: "https://myanimelist.net/anime/1/episode",
  });
});

it("skips films and titles without a matched catalogue identity", async () => {
  env.NODE_ENV = "development";
  env.JIKAN_ENABLED = true;
  const mock = vi.fn();
  vi.stubGlobal("fetch", mock);
  await expect(
    episodeBreakdownFor({ ...partial, format: "MOVIE" }),
  ).resolves.toBeNull();
  await expect(
    episodeBreakdownFor({ ...partial, malId: undefined }),
  ).resolves.toBeNull();
  expect(mock).not.toHaveBeenCalled();
});
