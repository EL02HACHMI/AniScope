import sharp from "sharp";
import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import {
  animeThemeCSSVariables,
  animeThemeResponseSchema,
  animeThemeSchema,
  contrastRatio,
  defaultAnimeTheme,
  themeHasContrast,
} from "../src/shared/anime-theme";
import { anime } from "./fixtures";

const mocks = vi.hoisted(() => ({
  files: new Map<string, string>(),
  readFile: vi.fn(),
  writeFile: vi.fn(),
  rename: vi.fn(),
  unlink: vi.fn(),
  mkdir: vi.fn(),
  findUnique: vi.fn(),
  upsert: vi.fn(),
  env: { DATABASE_URL: "" },
}));
vi.mock("node:fs/promises", () => ({
  readFile: mocks.readFile,
  writeFile: mocks.writeFile,
  rename: mocks.rename,
  unlink: mocks.unlink,
  mkdir: mocks.mkdir,
}));
vi.mock("../server/config", () => ({ env: mocks.env }));
vi.mock("../server/db", () => ({
  db: {
    animeThemeCache: {
      findUnique: mocks.findUnique,
      upsert: mocks.upsert,
    },
  },
}));

let engine: typeof import("../server/anime-theme");
const poster = "https://cdn.myanimelist.net/images/anime/1/test-fixture.jpg";
const item = { ...anime, poster };
const png = (color: { r: number; g: number; b: number; alpha?: number }) =>
  sharp({
    create: {
      width: 8,
      height: 8,
      channels: color.alpha === undefined ? 3 : 4,
      background: color,
    },
  })
    .png()
    .toBuffer();
const response = (bytes: Buffer) =>
  new Response(new Uint8Array(bytes), {
    headers: { "content-type": "image/png" },
  });

beforeEach(async () => {
  vi.resetModules();
  vi.clearAllMocks();
  mocks.files.clear();
  mocks.env.DATABASE_URL = "";
  mocks.findUnique.mockReset().mockResolvedValue(null);
  mocks.upsert.mockReset().mockResolvedValue({});
  mocks.readFile.mockImplementation(async (path: string) => {
    if (!mocks.files.has(path)) throw new Error("ENOENT TEST FIXTURE");
    return mocks.files.get(path)!;
  });
  mocks.writeFile.mockImplementation(async (path: string, value: string) => {
    mocks.files.set(path, value);
  });
  mocks.rename.mockImplementation(async (from: string, to: string) => {
    mocks.files.set(to, mocks.files.get(from)!);
    mocks.files.delete(from);
  });
  mocks.unlink.mockImplementation(async (path: string) => {
    mocks.files.delete(path);
  });
  mocks.mkdir.mockResolvedValue(undefined);
  engine = await import("../server/anime-theme");
});
afterEach(() => {
  vi.useRealTimers();
  vi.unstubAllGlobals();
});

describe("poster theme colors", () => {
  it("validates every role, checks WCAG contrast and rejects CSS injection", () => {
    expect(contrastRatio("#000000", "#ffffff")).toBe(21);
    expect(contrastRatio("not a color", "#ffffff")).toBe(0);
    expect(themeHasContrast(defaultAnimeTheme)).toBe(true);
    expect(
      animeThemeSchema.safeParse({ ...defaultAnimeTheme, text: "#181818" })
        .success,
    ).toBe(false);
    expect(
      animeThemeSchema.safeParse({
        ...defaultAnimeTheme,
        primary: "red;background:url(https://evil.invalid)",
      }).success,
    ).toBe(false);
    expect(
      animeThemeCSSVariables(defaultAnimeTheme)["--anime-accent-text"],
    ).toBe(defaultAnimeTheme.accentText);
  });

  it("extracts distinct dominant colors from real red and blue images with readable foregrounds", async () => {
    const red = await engine.extractAnimeTheme(
      await png({ r: 220, g: 35, b: 55 }),
    );
    const blue = await engine.extractAnimeTheme(
      await png({ r: 30, g: 65, b: 230 }),
    );
    expect(red.primary).not.toBe(blue.primary);
    expect(red.background).not.toBe(blue.background);
    expect(parseInt(red.primary.slice(1, 3), 16)).toBeGreaterThan(
      parseInt(red.primary.slice(5, 7), 16),
    );
    expect(parseInt(blue.primary.slice(5, 7), 16)).toBeGreaterThan(
      parseInt(blue.primary.slice(1, 3), 16),
    );
    expect(themeHasContrast(red)).toBe(true);
    expect(themeHasContrast(blue)).toBe(true);
  });

  it("extracts an accent from another image region deterministically", async () => {
    const pixels = Buffer.alloc(16 * 16 * 3);
    for (let index = 0; index < pixels.length; index += 3) {
      const color =
        index < pixels.length * 0.75 ? [210, 35, 50] : [35, 75, 210];
      pixels.set(color, index);
    }
    const image = await sharp(pixels, {
      raw: { width: 16, height: 16, channels: 3 },
    })
      .png()
      .toBuffer();
    const first = await engine.extractAnimeTheme(image);
    expect(first.primary).not.toBe(first.accent);
    expect(await engine.extractAnimeTheme(image)).toEqual(first);
    expect(themeHasContrast(first)).toBe(true);
  });

  it("handles grayscale and transparent images and rejects broken bytes", async () => {
    const grayscale = await sharp(await png({ r: 96, g: 96, b: 96 }))
      .greyscale()
      .png()
      .toBuffer();
    expect(themeHasContrast(await engine.extractAnimeTheme(grayscale))).toBe(
      true,
    );
    expect(
      themeHasContrast(
        await engine.extractAnimeTheme(
          await png({ r: 255, g: 0, b: 0, alpha: 0 }),
        ),
      ),
    ).toBe(true);
    await expect(
      engine.extractAnimeTheme(Buffer.from("TEST FIXTURE broken image")),
    ).rejects.toThrow();
    await expect(
      engine.extractAnimeTheme(
        Buffer.from(
          '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8" fill="red"/></svg>',
        ),
      ),
    ).rejects.toThrow(/raster/);
  });
});

describe("safe theme fetching and persistence", () => {
  it("allows known raster CDNs and rejects local hosts, credentials, impostors and non-image input", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    for (const url of [
      poster,
      "https://s4.anilist.co/file/anilistcdn/media/anime/cover/large/fixture.png",
      "https://media.kitsu.io/anime/poster_images/1/original/fixture.webp",
    ])
      expect(engine.safeAnimePosterUrl(url)).toBe(url);
    for (const url of [
      "http://cdn.myanimelist.net/images/anime/fixture.jpg",
      "https://127.0.0.1/fixture.jpg",
      "https://[::1]/fixture.jpg",
      "https://10.0.0.1/fixture.jpg",
      "https://localhost/fixture.jpg",
      "https://cdn.myanimelist.net.evil.invalid/fixture.jpg",
      "https://user:password@cdn.myanimelist.net/fixture.jpg",
      "https://cdn.myanimelist.net:8443/fixture.jpg",
      "https://cdn.myanimelist.net/fixture.svg",
      "data:image/png;base64,fixture",
    ]) {
      expect(engine.safeAnimePosterUrl(url)).toBeNull();
      const result = await engine.animeTheme({ ...anime, poster: url });
      expect(result.status).toBe("fallback");
      expect(animeThemeResponseSchema.safeParse(result).success).toBe(true);
    }
    expect(fetch).not.toHaveBeenCalled();
  });

  it("never fetches on an SSR cache miss", async () => {
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    expect(await engine.readCachedAnimeTheme(item)).toBeNull();
    expect(fetch).not.toHaveBeenCalled();
    expect(mocks.findUnique).not.toHaveBeenCalled();
  });

  it("deduplicates image requests, persists extracted themes and rereads them after a restart", async () => {
    const image = await png({ r: 210, g: 50, b: 80 });
    const fetch = vi.fn().mockImplementation(async () => response(image));
    vi.stubGlobal("fetch", fetch);
    const [first, second] = await Promise.all([
      engine.animeTheme(item),
      engine.animeTheme(item),
    ]);
    expect(first.status).toBe("extracted");
    expect(second).toEqual(first);
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(fetch.mock.calls[0][1].redirect).toBe("manual");
    expect(fetch.mock.calls[0][1].signal).toBeInstanceOf(AbortSignal);
    expect(mocks.files.size).toBe(1);
    expect(mocks.rename).toHaveBeenCalledTimes(1);
    vi.resetModules();
    engine = await import("../server/anime-theme");
    expect(await engine.readCachedAnimeTheme(item)).toEqual(first);
    expect(fetch).toHaveBeenCalledTimes(1);
  });

  it("uses a brief failure cache, never persists fallback and retries after five minutes", async () => {
    vi.useFakeTimers({ toFake: ["Date"] });
    const image = await png({ r: 40, g: 80, b: 210 });
    const fetch = vi
      .fn()
      .mockRejectedValueOnce(
        new DOMException("TEST FIXTURE timeout", "TimeoutError"),
      )
      .mockImplementationOnce(async () => response(image));
    vi.stubGlobal("fetch", fetch);
    expect((await engine.animeTheme(item)).status).toBe("fallback");
    expect((await engine.animeTheme(item)).status).toBe("fallback");
    expect(fetch).toHaveBeenCalledTimes(1);
    expect(mocks.writeFile).not.toHaveBeenCalled();
    vi.setSystemTime(Date.now() + 5 * 60000 + 1);
    expect((await engine.animeTheme(item)).status).toBe("extracted");
    expect(fetch).toHaveBeenCalledTimes(2);
  });

  it("refuses redirects, SVG payloads and oversize bodies without following external URLs", async () => {
    for (const create of [
      () =>
        new Response("", {
          status: 302,
          headers: { location: "https://localhost/private.png" },
        }),
      () =>
        new Response("<svg/>", {
          headers: { "content-type": "image/svg+xml" },
        }),
      () =>
        new Response(
          '<svg xmlns="http://www.w3.org/2000/svg" width="8" height="8"><rect width="8" height="8" fill="red"/></svg>',
          { headers: { "content-type": "image/png" } },
        ),
      () =>
        new Response("", {
          headers: {
            "content-type": "image/png",
            "content-length": String(5 * 1024 * 1024 + 1),
          },
        }),
      () =>
        new Response(
          new ReadableStream({
            start(controller) {
              controller.enqueue(new Uint8Array(5 * 1024 * 1024 + 1));
              controller.close();
            },
          }),
          { headers: { "content-type": "image/png" } },
        ),
    ]) {
      vi.resetModules();
      engine = await import("../server/anime-theme");
      const fetch = vi.fn().mockImplementation(async () => create());
      vi.stubGlobal("fetch", fetch);
      expect((await engine.animeTheme(item)).status).toBe("fallback");
      expect(fetch).toHaveBeenCalledTimes(1);
      expect(fetch.mock.calls[0][0]).toBe(poster);
      expect(mocks.writeFile).not.toHaveBeenCalled();
    }
  });

  it("rejects corrupt, expired, mismatched and unreadable cached palettes", async () => {
    const image = await png({ r: 210, g: 50, b: 80 });
    vi.stubGlobal(
      "fetch",
      vi.fn().mockImplementation(async () => response(image)),
    );
    await engine.animeTheme(item);
    const [path, text] = [...mocks.files.entries()][0];
    const valid = JSON.parse(text);
    for (const invalid of [
      { ...valid, expiresAt: Date.now() - 1 },
      { ...valid, response: { ...valid.response, version: 0 } },
      {
        ...valid,
        response: {
          ...valid.response,
          poster: "https://media.kitsu.io/wrong.jpg",
        },
      },
      {
        ...valid,
        response: {
          ...valid.response,
          palette: {
            ...valid.response.palette,
            text: valid.response.palette.surface,
          },
        },
      },
      {
        ...valid,
        response: {
          ...valid.response,
          palette: { ...valid.response.palette, primary: "red; color: black" },
        },
      },
    ]) {
      mocks.files.set(path, JSON.stringify(invalid));
      vi.resetModules();
      engine = await import("../server/anime-theme");
      expect(await engine.readCachedAnimeTheme(item)).toBeNull();
    }
    mocks.files.set(path, "broken JSON");
    vi.resetModules();
    engine = await import("../server/anime-theme");
    expect(await engine.readCachedAnimeTheme(item)).toBeNull();
  });

  it("reads PostgreSQL themes when configured and writes new extracted palettes there", async () => {
    mocks.env.DATABASE_URL = "postgresql://TEST_FIXTURE";
    const generatedAt = new Date();
    mocks.findUnique.mockResolvedValue({
      posterUrl: poster,
      palette: defaultAnimeTheme,
      generatedAt,
      expiresAt: new Date(Date.now() + 10000),
    });
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    expect((await engine.readCachedAnimeTheme(item))?.palette).toEqual(
      defaultAnimeTheme,
    );
    expect(fetch).not.toHaveBeenCalled();
    const image = await png({ r: 210, g: 50, b: 80 });
    mocks.findUnique.mockResolvedValue(null);
    fetch.mockImplementation(async () => response(image));
    const changed = {
      ...item,
      poster: poster.replace("fixture.jpg", "fixture-2.jpg"),
    };
    expect((await engine.animeTheme(changed)).status).toBe("extracted");
    expect(mocks.upsert).toHaveBeenCalledTimes(1);
    expect(mocks.writeFile).not.toHaveBeenCalled();
    const saved = mocks.upsert.mock.calls[0][0];
    expect(saved.create.key).toBe(engine.animeThemeCacheKey(changed.poster));
    expect(
      saved.create.expiresAt.getTime() - saved.create.generatedAt.getTime(),
    ).toBeGreaterThanOrEqual(30 * 86400000);
  });

  it("falls back to disk when optional PostgreSQL fails and serves extraction when persistence fails", async () => {
    mocks.env.DATABASE_URL = "postgresql://TEST_FIXTURE";
    mocks.findUnique.mockRejectedValue(
      new Error("TEST FIXTURE offline database"),
    );
    const image = await png({ r: 210, g: 50, b: 80 });
    const fetch = vi.fn().mockImplementation(async () => response(image));
    vi.stubGlobal("fetch", fetch);
    const first = await engine.animeTheme(item);
    expect(first.status).toBe("extracted");
    expect(mocks.writeFile).toHaveBeenCalledTimes(1);
    vi.resetModules();
    engine = await import("../server/anime-theme");
    expect(await engine.readCachedAnimeTheme(item)).toEqual(first);
    expect(fetch).toHaveBeenCalledTimes(1);
    mocks.files.clear();
    mocks.writeFile.mockRejectedValueOnce(
      new Error("TEST FIXTURE read-only disk"),
    );
    const changed = {
      ...item,
      poster: poster.replace("fixture.jpg", "fixture-3.jpg"),
    };
    expect((await engine.animeTheme(changed)).status).toBe("extracted");
  });

  it("bounds an unresponsive optional database and avoids repeatedly waiting for it", async () => {
    vi.useFakeTimers();
    mocks.env.DATABASE_URL = "postgresql://TEST_FIXTURE";
    mocks.findUnique.mockImplementation(() => new Promise(() => undefined));
    const fetch = vi.fn();
    vi.stubGlobal("fetch", fetch);
    const pending = engine.readCachedAnimeTheme(item);
    await vi.advanceTimersByTimeAsync(1500);
    expect(await pending).toBeNull();
    expect(await engine.readCachedAnimeTheme(item)).toBeNull();
    expect(mocks.findUnique).toHaveBeenCalledTimes(1);
    expect(fetch).not.toHaveBeenCalled();
  });
});
