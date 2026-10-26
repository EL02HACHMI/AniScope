import { crunchyrollSearchUrl } from "./affiliate.js";

/**
 * Official streaming catalogue searches shown on anime pages.
 *
 * AniWorth never claims a title is available on a platform: every card opens
 * the platform's own catalogue search for the title, so the statement stays
 * truthful regardless of region or licensing changes. None of these
 * destinations are affiliate links, and no circumvention advice is offered.
 */

export const watchPlatformIds = [
  "crunchyroll",
  "netflix",
  "prime-video",
  "hidive",
  "adn",
] as const;

export type WatchPlatformId = (typeof watchPlatformIds)[number];

export interface WatchPlatform {
  id: WatchPlatformId;
  /** Public platform name shown on the card. */
  name: string;
  /** Decorative accent tint for the icon chip; text colours stay neutral. */
  brandColor: string;
  /** Builds the platform's official catalogue search URL for a title. */
  searchUrl: (title: string) => string;
}

function netflixSearchUrl(title: string) {
  const url = new URL("https://www.netflix.com/search");
  url.searchParams.set("q", title.trim());
  return url.toString();
}

function primeVideoSearchUrl(title: string) {
  const url = new URL("https://www.primevideo.com/search");
  url.searchParams.set("phrase", title.trim());
  return url.toString();
}

function hidiveSearchUrl(title: string) {
  const url = new URL("https://www.hidive.com/search");
  url.searchParams.set("q", title.trim());
  return url.toString();
}

function adnSearchUrl(title: string) {
  const url = new URL("https://animationdigitalnetwork.com/video");
  url.searchParams.set("search", title.trim());
  return url.toString();
}

export const watchPlatforms: readonly WatchPlatform[] = [
  {
    id: "crunchyroll",
    name: "Crunchyroll",
    brandColor: "#f47521",
    searchUrl: crunchyrollSearchUrl,
  },
  {
    id: "netflix",
    name: "Netflix",
    brandColor: "#e50914",
    searchUrl: netflixSearchUrl,
  },
  {
    id: "prime-video",
    name: "Prime Video",
    brandColor: "#00a8e1",
    searchUrl: primeVideoSearchUrl,
  },
  {
    id: "hidive",
    name: "HIDIVE",
    brandColor: "#00b0ca",
    searchUrl: hidiveSearchUrl,
  },
  {
    id: "adn",
    name: "ADN",
    brandColor: "#5b6cff",
    searchUrl: adnSearchUrl,
  },
];

const platformIndex = new Map(watchPlatforms.map((platform) => [platform.id, platform]));

/** Builds the official search URL for a supported platform and title. */
export function watchPlatformSearchUrl(id: WatchPlatformId, title: string) {
  const platform = platformIndex.get(id);
  if (!platform) throw new Error(`Unknown watch platform: ${id}`);
  return platform.searchUrl(title);
}
