export const PROVIDER_ANIME_ID =
  /^(anilist|myanimelist|jikan|tenrai|kitsu):([1-9]\d{0,8})$/;

export type AnimePathInput = {
  id: string;
  title: string;
  malId?: number;
  publicPath?: string;
};

export function isProviderAnimeId(value: string) {
  return PROVIDER_ANIME_ID.test(value);
}

export function parseProviderAnimeId(value: string) {
  const match = PROVIDER_ANIME_ID.exec(value);
  if (!match) return null;
  return { provider: match[1]!, numericId: Number(match[2]) };
}

export function slugifyTitle(title: string) {
  const slug = title
    .normalize("NFKD")
    .replace(/\p{M}/gu, "")
    .trim()
    .toLocaleLowerCase("en-US")
    .replace(/[^\p{L}\p{N}]+/gu, "-")
    .replace(/-+/g, "-")
    .replace(/^-|-$/g, "")
    .slice(0, 80)
    .replace(/-$/g, "");
  return slug;
}

export function animeIdentity(anime: AnimePathInput) {
  return anime.malId ? `mal:${anime.malId}` : anime.id;
}

export function stablePublicKey(anime: AnimePathInput) {
  if (anime.malId) return String(anime.malId);
  const parsed = parseProviderAnimeId(anime.id);
  if (!parsed) throw new Error("A stable anime identity is required");
  if (["tenrai", "jikan", "myanimelist"].includes(parsed.provider))
    return String(parsed.numericId);
  return `${parsed.provider === "kitsu" ? "k" : "a"}${parsed.numericId}`;
}

export function baseSlug(anime: AnimePathInput) {
  return slugifyTitle(anime.title) || `anime-${stablePublicKey(anime)}`;
}

export function publicAnimePath(
  anime: AnimePathInput,
  _claimed?: ReadonlyMap<string, string>,
) {
  if (anime.publicPath) return anime.publicPath;
  const slug = baseSlug(anime);
  // Stable keys keep links resolvable when a deployment has an empty SEO index.
  return "/anime/" + slug + "-" + stablePublicKey(anime);
}

export function animeHref(anime: AnimePathInput) {
  return publicAnimePath(anime);
}

export function parsePublicAnimeParam(value: string) {
  const decoded = decodeURIComponent(value);
  if (isProviderAnimeId(decoded))
    return { kind: "provider" as const, id: decoded, slug: null, key: null };
  const suffixed = /^(.*)-([ak]?)([1-9]\d{0,8})$/.exec(decoded);
  if (suffixed)
    return {
      kind: "slug-key" as const,
      id: decoded,
      slug: suffixed[1]!,
      key: Number(suffixed[3]),
      providerId: suffixed[2]
        ? `${suffixed[2] === "k" ? "kitsu" : "anilist"}:${suffixed[3]}`
        : null,
    };
  return { kind: "slug" as const, id: decoded, slug: decoded, key: null };
}
