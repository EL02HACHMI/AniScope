import { AppError } from "./lib.js";
import { detail, parseId, providers } from "./catalog.js";
import { seoEntries } from "./seo-index.js";
import type { Anime } from "../src/shared/types.js";
import {
  isProviderAnimeId,
  parsePublicAnimeParam,
  publicAnimePath,
  type AnimePathInput,
} from "../src/shared/slug.js";

export async function canonicalPathFor(anime: AnimePathInput) {
  return publicAnimePath({ ...anime, publicPath: undefined });
}
export async function withPublicPath<T extends Anime>(anime: T) {
  return { ...anime, publicPath: await canonicalPathFor(anime) };
}
export async function resolveAnimeKey(param: string) {
  if (param.includes(":")) {
    parseId(param);
    return param;
  }
  const parsed = parsePublicAnimeParam(param);
  if (parsed.kind === "slug-key" && parsed.key) {
    if (parsed.providerId) return parsed.providerId;
    const candidates = providers.filter(
      (p) =>
        ["tenrai", "jikan", "myanimelist"].includes(p.name) &&
        p.status().enabled,
    );
    for (const provider of candidates) {
      try {
        return (await detail(`${provider.name}:${parsed.key}`)).id;
      } catch (error) {
        if (error instanceof AppError && error.statusCode === 404) continue;
        throw error;
      }
    }
    throw new AppError(
      candidates.length ? 404 : 503,
      "Anime unavailable.",
      candidates.length ? "NOT_FOUND" : "NO_PROVIDER",
    );
  }
  // Old indexed bare slugs still resolve; identity is never guessed by title.
  const indexed = (await seoEntries()).find((row) => row.slug === parsed.id);
  if (indexed) return indexed.id;
  throw new AppError(404, "Anime not found.", "NOT_FOUND");
}
export async function catalogKey(param: string) {
  return isProviderAnimeId(param) ? param : resolveAnimeKey(param);
}
