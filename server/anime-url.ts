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
    // Prefer sources that are still maintained. Jikan's public API was
    // discontinued in October 2026, so it must never block a valid mirror.
    const candidates = ["myanimelist", "tenrai", "jikan"].flatMap((name) => {
      const provider = providers.find((p) => p.name === name);
      return provider?.status().enabled ? [provider] : [];
    });
    let lastError: unknown;
    for (const provider of candidates) {
      try {
        return (await detail(`${provider.name}:${parsed.key}`)).id;
      } catch (error) {
        if (error instanceof AppError && error.statusCode === 404) continue;
        lastError = error;
      }
    }
    if (lastError) throw lastError;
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
