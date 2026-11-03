import { malAnimeSchema, validateRemote } from "../validation.js";
import type { Anime, Provider, SearchInput } from "../../shared/types.js";
import { env } from "../../../server/config.js";
import { AppError, cached, plain, Remote } from "../../../server/lib.js";
const remote = new Remote(env.MAL_MIN_INTERVAL_MS);
const fields =
  "id,title,main_picture,alternative_titles,start_date,synopsis,mean,num_scoring_users,num_list_users,media_type,status,num_episodes,average_episode_duration,genres,recommendations";
export function mapMAL(m: any): Anime {
  m = validateRemote(malAnimeSchema, m);
  return {
    id: `myanimelist:${m.id}`,
    malId: m.id,
    // Keep the public title aligned with the other providers (AniList, Tenrai,
    // Kitsu), which all prefer the English title. A romaji title here produced
    // a different canonical slug than the sitemap and forced a 301 on every
    // crawl of an English-slug URL.
    title: m.alternative_titles?.en || m.title,
    japaneseTitle: m.alternative_titles?.ja || null,
    titles: [
      m.title,
      m.alternative_titles?.en,
      m.alternative_titles?.ja,
      ...(m.alternative_titles?.synonyms || []),
    ].filter(Boolean),
    poster: m.main_picture?.large || m.main_picture?.medium || null,
    posterSmall: m.main_picture?.medium || m.main_picture?.large || null,
    banner: null,
    synopsis: plain(m.synopsis),
    genres: (m.genres || []).map((g: any) => g.name),
    year: m.start_date ? Number(m.start_date.slice(0, 4)) : null,
    format: (m.media_type || "unknown").toUpperCase(),
    status:
      (
        {
          finished_airing: "FINISHED",
          currently_airing: "RELEASING",
          not_yet_aired: "NOT_YET_RELEASED",
        } as Record<string, string>
      )[m.status || ""] || "UNKNOWN",
    episodes: m.num_episodes ?? null,
    episodeMinutes:
      typeof m.average_episode_duration === "number" &&
      Number.isFinite(m.average_episode_duration) &&
      m.average_episode_duration > 0
        ? Math.round(m.average_episode_duration / 60)
        : null,
    scores:
      m.mean == null
        ? []
        : [
            {
              provider: "myanimelist",
              value: m.mean,
              scale: 10,
              votes: m.num_scoring_users ?? null,
              url: `https://myanimelist.net/anime/${m.id}`,
            },
          ],
    popularity: m.num_list_users ?? null,
    url: `https://myanimelist.net/anime/${m.id}`,
    updatedAt: new Date().toISOString(),
    provenance: {
      provider: "myanimelist",
      collectedAt: new Date().toISOString(),
      sourceUpdatedAt: null,
      sourceUpdatedAtAvailable: false,
    },
    distribution: [],
  };
}
async function request(path: string, params: Record<string, string> = {}) {
  if (!env.MAL_ENABLED || !env.MAL_CLIENT_ID)
    throw new AppError(
      503,
      "MyAnimeList nécessite MAL_CLIENT_ID.",
      "PROVIDER_DISABLED",
    );
  const url = new URL(`https://api.myanimelist.net/v2/${path}`);
  url.search = new URLSearchParams({
    ...params,
    fields,
    nsfw: "false",
  }).toString();
  return cached(`mal:${url}`, () =>
    remote.json(url.toString(), {
      headers: { "X-MAL-CLIENT-ID": env.MAL_CLIENT_ID },
    }),
  );
}
export const myanimelist: Provider = {
  name: "myanimelist",
  status() {
    const enabled = env.MAL_ENABLED && !!env.MAL_CLIENT_ID;
    return {
      name: "myanimelist",
      enabled,
      available: enabled && !remote.lastError,
      reason: enabled
        ? "Identifiant configuré ; état réseau indiqué après les requêtes."
        : "Identifiant développeur MAL_CLIENT_ID absent ou fournisseur désactivé.",
      capabilities: ["search", "metadata", "scores", "recommendations"],
      lastSuccess: remote.lastSuccess,
      lastError: remote.lastError,
    };
  },
  async search(i: SearchInput) {
    const d = await request(i.q ? "anime" : "anime/ranking", {
      ...(i.q
        ? { q: i.q }
        : { ranking_type: i.sort === "score" ? "all" : "bypopularity" }),
      limit: String(i.limit),
      offset: String((i.page - 1) * i.limit),
    });
    let items: Anime[] = (d.data || []).map((x: any) => mapMAL(x.node));
    if (i.genre) items = items.filter((x) => x.genres.includes(i.genre!));
    if (i.year) items = items.filter((x) => x.year === i.year);
    if (i.format) items = items.filter((x) => x.format === i.format);
    if (i.sort === "title")
      items.sort((a, b) => a.title.localeCompare(b.title));
    if (i.sort === "score" && i.q)
      items.sort(
        (a, b) => (b.scores[0]?.value || 0) - (a.scores[0]?.value || 0),
      );
    return {
      items,
      page: i.page,
      hasNextPage: !!d.paging?.next,
      warnings: [
        ...(i.genre || i.year || i.format
          ? [
              "MyAnimeList : les filtres sont appliqués à la page reçue ; poursuivez la pagination.",
            ]
          : []),
        ...(i.q && i.sort !== "popular"
          ? ["MyAnimeList : tri local de la page de recherche."]
          : []),
      ],
    };
  },
  async detail(id) {
    return mapMAL(await request(`anime/${id}`));
  },
  async reviews() {
    return { items: [], hasNextPage: false };
  },
  async recommendations(id) {
    const d = await request(`anime/${id}`);
    return (d.recommendations || [])
      .slice(0, 12)
      .map((x: any) => mapMAL(x.node));
  },
};
