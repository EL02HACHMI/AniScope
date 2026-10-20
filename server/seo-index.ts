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
      const rows = await seoEntries(),
        previous = rows.find((row) => row.id === anime.id);
      const expiries = { ...previous?.languageExpiresAt };
      for (const language of languages)
        expiries[language] =
          language === "en"
            ? Date.now() + 30 * 86400000
            : (translatedAt ? Date.parse(translatedAt) : Date.now()) +
              7 * 86400000;
      const identity = animeIdentity(anime);
      const base = baseSlug(anime);
      const slug = publicAnimePath({ ...anime, publicPath: undefined }).slice("/anime/".length);
      const value = {
        id: anime.id,
        title: anime.title,
        slug,
        baseSlug: base,
        identity,
        malId: anime.malId,
        updatedAt: new Date().toISOString(),
        languages: [...new Set([...(previous?.languages || []), ...languages])],
        languageExpiresAt: expiries,
      };
      await mkdir(resolve(".local", "seo"), { recursive: true });
      await writeFile(
        indexPath + ".tmp",
        JSON.stringify(
          [...rows.filter((row) => row.id !== anime.id), value].slice(-2000),
        ),
      );
      await rename(indexPath + ".tmp", indexPath);
    });
  queue = operation;
  await operation;
}
