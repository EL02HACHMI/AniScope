import { mkdir, readFile, writeFile, rename } from "node:fs/promises";
import { resolve } from "node:path";
import { z } from "zod";
import type { Anime } from "../src/shared/types.js";
import type { ContentLanguage } from "../src/shared/localization.js";
import { env } from "./config.js";
import {
  animeIdentity,
  baseSlug,
  publicAnimePath,
} from "../src/shared/slug.js";
const indexPath = resolve(".local", "seo", "index.json");
const entry = z.object({
  id: z.string().regex(/^(tenrai|jikan|anilist|myanimelist|kitsu):[1-9]\d{0,8}$/),
  title: z.string(),
  slug: z.string().min(1).optional(),
  baseSlug: z.string().min(1).optional(),
  identity: z.string().min(1).optional(),
  malId: z.number().int().positive().optional(),
  updatedAt: z.string().datetime(),
  languages: z.array(z.enum(["fr", "en", "ar"])),
  languageExpiresAt: z.record(z.number()).optional(),
});
let queue: Promise<unknown> = Promise.resolve();
export async function seoEntries() {
  // The index is a production artefact. Reading the developer's local file in
  // tests made fixtures collide with real anime that shared a MAL id.
  if (env.NODE_ENV === "test") return [];
  try {
    return z
      .array(entry)
      .max(2000)
      .parse(JSON.parse(await readFile(indexPath, "utf8")))
      .filter((row) => Date.now() - Date.parse(row.updatedAt) < 30 * 86400000)
      .map((row) => ({
        ...row,
        languages: row.languages.filter(
          (language) =>
            language === "en" ||
            (row.languageExpiresAt?.[language] || 0) > Date.now(),
        ),
      }));
  } catch {
    return [];
  }
}
export async function rememberAnime(
  anime: Anime,
  languages: ContentLanguage[] = ["en"],
  translatedAt?: string,
) {
  if (env.NODE_ENV === "test") return;
  if (anime.synopsis.trim().length < 100 || !anime.poster) return;
  const operation = queue
    .catch(() => undefined)
    .then(async () => {
      const rows = await seoEntries();
      const identity = animeIdentity(anime);
      // One anime, one row. The same MAL identity can arrive from two different
      // providers with two different titles; keeping both made the sitemap and
      // the canonical disagree and produced a redirect on every crawl.
      const existing = rows.find(
        (row) => row.identity === identity || row.id === anime.id,
      );
      const previous = rows.find((row) => row.id === anime.id);
      const expiries = { ...(existing ?? previous)?.languageExpiresAt };
      for (const language of languages)
        expiries[language] =
          language === "en"
            ? Date.now() + 30 * 86400000
            : (translatedAt ? Date.parse(translatedAt) : Date.now()) +
              7 * 86400000;
      const base = baseSlug(anime);
      // The first slug recorded for an identity is kept for good: an already
      // indexed URL must not move because a provider renamed the series.
      const slug =
        existing?.slug ??
        publicAnimePath({ ...anime, publicPath: undefined }).slice(
          "/anime/".length,
        );
      const value = {
        id: anime.id,
        title: anime.title,
        slug,
        baseSlug: base,
        identity,
        malId: anime.malId,
        updatedAt: new Date().toISOString(),
        languages: [
          ...new Set([...(existing ?? previous)?.languages || [], ...languages]),
        ],
        languageExpiresAt: expiries,
      };
      const kept = rows.filter(
        (row) => row.id !== anime.id && row.identity !== identity,
      );
      await mkdir(resolve(".local", "seo"), { recursive: true });
      await writeFile(
        indexPath + ".tmp",
        JSON.stringify([...kept, value].slice(-2000)),
      );
      await rename(indexPath + ".tmp", indexPath);
    });
  queue = operation;
  await operation;
}
