import { createHash, randomUUID } from "node:crypto";
import { mkdir, readFile, rename, unlink, writeFile } from "node:fs/promises";
import { resolve } from "node:path";
import sharp from "sharp";
import { z } from "zod";
import {
  animeThemeResponseSchema,
  animeThemeSchema,
  contrastRatio,
  defaultAnimeTheme,
  type AnimeTheme,
  type AnimeThemeResponse,
} from "../src/shared/anime-theme.js";
import type { Anime } from "../src/shared/types.js";
import { db } from "./db.js";
import { env } from "./config.js";
import { Cache } from "./lib.js";

const VERSION = 1;
const RETENTION = 30 * 86400000;
const FALLBACK_RETENTION = 5 * 60000;
const MAX_BYTES = 5 * 1024 * 1024;
const folder = resolve(".local", "anime-themes");
const posterHosts = new Set([
  "cdn.myanimelist.net",
  "s4.anilist.co",
  "media.kitsu.io",
]);
const imageTypes = new Set([
  "image/jpeg",
  "image/png",
  "image/webp",
  "image/avif",
  "image/gif",
]);
const storedSchema = z
  .object({
    expiresAt: z.number().finite().positive(),
    response: animeThemeResponseSchema.refine(
      (response) => response.status === "extracted",
    ),
  })
  .strict();
type StoredTheme = z.infer<typeof storedSchema>;
const memory = new Cache<StoredTheme>(RETENTION, 200);
const fallbacks = new Cache<AnimeThemeResponse>(FALLBACK_RETENTION, 200);
const flights = new Map<string, Promise<AnimeThemeResponse>>();
const writes = new Map<string, Promise<void>>();
let databaseCooldown = 0;

/** Only image CDNs used by our catalogue adapters may be fetched. */
export function safeAnimePosterUrl(
  value: string | null | undefined,
): string | null {
  if (!value || value.length > 2048) return null;
  try {
    const url = new URL(value);
    if (
      url.protocol !== "https:" ||
      url.username ||
      url.password ||
      (url.port && url.port !== "443") ||
      !posterHosts.has(url.hostname)
    )
      return null;
    if (!/\.(?:jpg|jpeg|png|webp|avif|gif)$/i.test(url.pathname)) return null;
    url.hash = "";
    return url.href;
  } catch {
    return null;
  }
}

/** Bind a cached palette to its exact image URL and extraction version. */
export function animeThemeCacheKey(poster: string): string {
  return createHash("sha256")
    .update(JSON.stringify({ version: VERSION, poster }))
    .digest("hex");
}

type RGB = [number, number, number];
const rgb = (hex: string): RGB =>
  [1, 3, 5].map((index) => parseInt(hex.slice(index, index + 2), 16)) as RGB;
const hex = (color: RGB): string =>
  "#" +
  color
    .map((channel) =>
      Math.max(0, Math.min(255, Math.round(channel)))
        .toString(16)
        .padStart(2, "0"),
    )
    .join("");
const mix = (first: RGB, second: RGB, amount: number): RGB =>
  first.map(
    (channel, index) => channel * (1 - amount) + second[index] * amount,
  ) as RGB;
const saturation = (color: RGB) =>
  (Math.max(...color) - Math.min(...color)) / Math.max(1, Math.max(...color));
const distance = (first: RGB, second: RGB) =>
  Math.sqrt(
    first.reduce(
      (total, channel, index) => total + (channel - second[index]) ** 2,
      0,
    ),
  );

/** Brighten a sampled color until it remains readable on every target surface. */
function readable(color: RGB, backgrounds: string[]): string {
  for (let step = 0; step <= 100; step++) {
    const candidate = hex(mix(color, [255, 255, 255], step / 100));
    if (
      backgrounds.every(
        (background) => contrastRatio(candidate, background) >= 4.5,
      )
    )
      return candidate;
  }
  return "#ffffff";
}

/** Quantize a tiny sRGB image instead of retaining a full-size poster. */
export async function extractAnimeTheme(
  image: Uint8Array,
): Promise<AnimeTheme> {
  if (!image.byteLength || image.byteLength > MAX_BYTES)
    throw new Error("Invalid poster image size.");
  const decoder = sharp(image, {
    limitInputPixels: 20000000,
    animated: false,
  }).timeout({ seconds: 3 });
  const metadata = await decoder.metadata();
  if (
    !metadata.format ||
    !["jpeg", "png", "webp", "gif", "heif"].includes(metadata.format)
  )
    throw new Error("Only raster poster images are supported.");
  const { data, info } = await decoder
    .rotate()
    .resize(48, 48, { fit: "inside", withoutEnlargement: true })
    .flatten({ background: "#181818" })
    .toColourspace("srgb")
    .removeAlpha()
    .raw()
    .toBuffer({ resolveWithObject: true });
  if (info.channels !== 3 || data.length < 3)
    throw new Error("Unsupported poster color channels.");
  const bins = new Map<number, { count: number; sums: RGB }>();
  for (let index = 0; index < data.length; index += 3) {
    const color: RGB = [data[index], data[index + 1], data[index + 2]];
    const key = (color[0] >> 4) * 256 + (color[1] >> 4) * 16 + (color[2] >> 4);
    const bin = bins.get(key) || { count: 0, sums: [0, 0, 0] as RGB };
    bin.count++;
    bin.sums = bin.sums.map((sum, channel) => sum + color[channel]) as RGB;
    bins.set(key, bin);
  }
  const colors = [...bins.entries()]
    .map(([key, bin]) => ({
      key,
      count: bin.count,
      color: bin.sums.map((sum) => sum / bin.count) as RGB,
    }))
    .sort(
      (first, second) => second.count - first.count || first.key - second.key,
    );
  const vivid = colors.filter(
    ({ color }) => saturation(color) >= 0.12 && Math.max(...color) >= 40,
  );
  const dominant = (vivid[0] || colors[0]).color;
  const candidates = vivid
    .filter(({ color }) => distance(dominant, color) >= 70)
    .sort(
      (first, second) =>
        distance(dominant, second.color) *
          saturation(second.color) *
          Math.sqrt(second.count) -
          distance(dominant, first.color) *
            saturation(first.color) *
            Math.sqrt(first.count) || first.key - second.key,
    );
  const secondary = candidates[0]?.color || rgb(defaultAnimeTheme.accent);
  const background = hex(mix([0, 0, 0], dominant, 0.065));
  const surface = hex(mix([24, 24, 24], dominant, 0.075));
  const backgrounds = [background, surface];
  const accent = readable(secondary, backgrounds);
  return animeThemeSchema.parse({
    primary: readable(dominant, backgrounds),
    accent,
    background,
    surface,
    text: "#f9fafb",
    muted: readable(mix(dominant, [176, 176, 187], 0.8), backgrounds),
    accentText: contrastRatio("#181818", accent) >= 4.5 ? "#181818" : "#ffffff",
  });
}

/** Download a raster image within the CDN, size and timeout boundaries. */
async function posterImage(poster: string): Promise<Uint8Array> {
  const response = await fetch(poster, {
    redirect: "manual",
    signal: AbortSignal.timeout(5000),
    headers: { Accept: [...imageTypes].join(", ") },
  });
  if (
    !response.ok ||
    response.redirected ||
    (response.url && safeAnimePosterUrl(response.url) !== poster)
  ) {
    await response.body?.cancel().catch(() => undefined);
    throw new Error("Poster image could not be fetched safely.");
  }
  const type = (response.headers.get("content-type") || "")
    .split(";")[0]
    .toLowerCase()
    .trim();
  const length = Number(response.headers.get("content-length") || 0);
  if (
    !imageTypes.has(type) ||
    !Number.isFinite(length) ||
    length < 0 ||
    length > MAX_BYTES ||
    !response.body
  ) {
    await response.body?.cancel().catch(() => undefined);
    throw new Error("Unsupported poster response.");
  }
  const reader = response.body.getReader();
  const chunks: Uint8Array[] = [];
  let total = 0;
  try {
    while (true) {
      const chunk = await reader.read();
      if (chunk.done) break;
      total += chunk.value.byteLength;
      if (total > MAX_BYTES) throw new Error("Poster exceeds the size limit.");
      chunks.push(chunk.value);
    }
  } catch (error) {
    await reader.cancel().catch(() => undefined);
    throw error;
  } finally {
    reader.releaseLock();
  }
  return Buffer.concat(chunks, total);
}

/** Bound optional database work so a cache outage cannot delay the catalogue. */
async function databaseCall<T>(operation: () => Promise<T>): Promise<T> {
  let timer: ReturnType<typeof setTimeout> | undefined;
  try {
    return await Promise.race([
      operation(),
      new Promise<never>((_, reject) => {
        timer = setTimeout(
          () => reject(new Error("Optional theme cache timeout.")),
          1500,
        );
      }),
    ]);
  } catch (error) {
    databaseCooldown = Date.now() + FALLBACK_RETENTION;
    throw error;
  } finally {
    if (timer) clearTimeout(timer);
  }
}

/** Reject expired or malformed palettes, including inadequate text contrast. */
function usableTheme(value: unknown, poster: string): StoredTheme | null {
  const parsed = storedSchema.safeParse(value);
  if (
    !parsed.success ||
    parsed.data.expiresAt <= Date.now() ||
    Date.parse(parsed.data.response.generatedAt) >= parsed.data.expiresAt ||
    parsed.data.response.poster !== poster
  )
    return null;
  return parsed.data;
}

/** SSR may read an existing theme, but a cache miss never fetches an image. */
export async function readCachedAnimeTheme(
  anime: Anime,
): Promise<AnimeThemeResponse | null> {
  const poster = safeAnimePosterUrl(anime.poster);
  if (!poster) return null;
  const key = animeThemeCacheKey(poster);
  const hit = usableTheme(memory.get(key), poster);
  if (hit) return hit.response;
  if (env.DATABASE_URL && databaseCooldown <= Date.now()) {
    try {
      const row = await databaseCall(() =>
        db.animeThemeCache.findUnique({ where: { key } }),
      );
      if (row?.posterUrl === poster) {
        const value = usableTheme(
          {
            expiresAt: row.expiresAt.getTime(),
            response: {
              status: "extracted",
              palette: row.palette,
              poster: row.posterUrl,
              version: VERSION,
              generatedAt: row.generatedAt.toISOString(),
            },
          },
          poster,
        );
        if (value) {
          memory.set(key, value);
          return value.response;
        }
      }
    } catch {
      /* Catalogue pages stay available if PostgreSQL is unavailable. */
    }
  }
  try {
    const value = usableTheme(
      JSON.parse(await readFile(resolve(folder, key + ".json"), "utf8")),
      poster,
    );
    if (value) {
      memory.set(key, value);
      return value.response;
    }
  } catch {
    /* Missing, expired or malformed files are ordinary cache misses. */
  }
  return null;
}

/** Save a validated palette in PostgreSQL or an atomic local cache file. */
async function persistTheme(response: AnimeThemeResponse): Promise<void> {
  const poster = response.poster!;
  const key = animeThemeCacheKey(poster);
  const value: StoredTheme = { expiresAt: Date.now() + RETENTION, response };
  memory.set(key, value);
  if (env.DATABASE_URL && databaseCooldown <= Date.now()) {
    try {
      const record = {
        posterUrl: poster,
        palette: response.palette,
        generatedAt: new Date(response.generatedAt),
        expiresAt: new Date(value.expiresAt),
      };
      await databaseCall(() =>
        db.animeThemeCache.upsert({
          where: { key },
          create: { key, ...record },
          update: record,
        }),
      );
      return;
    } catch {
      /* The file cache supports catalogue-only deployments and outages. */
    }
  }
  const path = resolve(folder, key + ".json");
  const task = (writes.get(path) || Promise.resolve())
    .catch(() => undefined)
    .then(async () => {
      const temporary = path + "." + randomUUID() + ".tmp";
      await mkdir(folder, { recursive: true });
      try {
        await writeFile(temporary, JSON.stringify(value), {
          encoding: "utf8",
          flag: "wx",
        });
        await rename(temporary, path);
      } finally {
        await unlink(temporary).catch(() => undefined);
      }
    });
  writes.set(path, task);
  try {
    await task;
  } finally {
    if (writes.get(path) === task) writes.delete(path);
  }
}

/** Reuse an image palette or extract it once, returning a safe fallback on error. */
export async function animeTheme(anime: Anime): Promise<AnimeThemeResponse> {
  const poster = safeAnimePosterUrl(anime.poster);
  const fallback = (): AnimeThemeResponse => ({
    status: "fallback",
    palette: defaultAnimeTheme,
    poster,
    version: VERSION,
    generatedAt: new Date().toISOString(),
  });
  if (!poster) return fallback();
  const key = animeThemeCacheKey(poster);
  const failure = fallbacks.get(key);
  if (failure) return failure;
  const pending = flights.get(key);
  if (pending) return pending;
  const task = (async (): Promise<AnimeThemeResponse> => {
    const cached = await readCachedAnimeTheme(anime);
    if (cached) return cached;
    try {
      const palette = await extractAnimeTheme(await posterImage(poster));
      const response: AnimeThemeResponse = {
        status: "extracted",
        palette,
        poster,
        version: VERSION,
        generatedAt: new Date().toISOString(),
      };
      await persistTheme(response).catch(() => undefined);
      return response;
    } catch {
      const response = fallback();
      fallbacks.set(key, response);
      return response;
    }
  })().finally(() => flights.delete(key));
  flights.set(key, task);
  return task;
}
