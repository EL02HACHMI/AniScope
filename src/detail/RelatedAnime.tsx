import { Link } from "react-router-dom";
import { normalizeScore } from "../shared/analytics";
import { animeHref } from "../shared/slug";
import type { Anime } from "../shared/types";
import { DetailArtwork } from "./Infographics";

const sourceNames: Record<string, string> = {
  anilist: "AniList",
  myanimelist: "MyAnimeList",
  jikan: "MyAnimeList",
  kitsu: "Kitsu",
  tenrai: "MyAnimeList",
  community: "Community",
};

function ratings(anime: Anime) {
  return anime.scores
    .filter((row) => Number.isFinite(row.value) && row.scale > 0)
    .slice(0, 2)
    .flatMap((row) => {
      try {
        return [
          {
            id: row.provider,
            label: sourceNames[row.provider] || row.provider,
            value: normalizeScore(row.value, row.scale).toFixed(1),
          },
        ];
      } catch {
        return [];
      }
    });
}

export function RelatedAnime({
  items,
  loading,
  verdict,
  currentSlug,
}: {
  items: Array<{ anime: Anime; reason: string }>;
  loading: boolean;
  verdict?: "WATCH" | "MAYBE" | "SKIP" | "NOT_ENOUGH_DATA";
  currentSlug?: string | null;
}) {
  if (!loading && !items.length) return null;
  const pivot = verdict === "MAYBE" || verdict === "SKIP";
  return (
    <section
      id="related-section"
      className="detail-section related-section"
      aria-labelledby="related-title"
    >
      <div className="detail-section-heading">
        <div>
          <span className="detail-eyebrow">
            {pivot ? "Smart pivot" : "Continue exploring"}
          </span>
          <h2 id="related-title">
            {pivot ? "Compare before you commit" : "More anime like this"}
          </h2>
        </div>
      </div>
      <div className="related-grid">
        {loading
          ? Array.from({ length: 4 }, (_, index) => (
              <div
                className="related-skeleton"
                key={index}
                aria-hidden="true"
              />
            ))
          : items.slice(0, 4).map(({ anime, reason }, index) => {
              const scores = ratings(anime);
              const relSlug = anime.publicPath
                ? anime.publicPath.replace(/^\/anime\//, "")
                : anime.id;
              return (
                <div className="related-card" key={anime.id} title={reason}>
                  <Link
                    className="related-poster-link"
                    to={animeHref(anime)}
                    aria-label={`Open ${anime.title}`}
                  >
                    <div className="related-poster">
                      <DetailArtwork
                        src={anime.posterSmall || anime.poster}
                        title={anime.title}
                      />
                    </div>
                  </Link>
                  <div className="related-copy">
                    {pivot && index === 0 && (
                      <span className="related-pivot-badge">Compare next</span>
                    )}
                    <h3>
                      <Link to={animeHref(anime)}>{anime.title}</Link>
                    </h3>
                    <p className="related-meta">
                      {[anime.year, anime.format]
                        .filter(
                          (value) =>
                            value !== null &&
                            value !== undefined &&
                            value !== "UNKNOWN",
                        )
                        .join(" · ")}
                    </p>
                    {anime.genres.length > 0 && (
                      <ul className="related-tags" aria-label="Genres">
                        {anime.genres.slice(0, 3).map((genre) => (
                          <li key={genre}>{genre}</li>
                        ))}
                      </ul>
                    )}
                    {scores.length > 0 && (
                      <div
                        className="related-ratings"
                        aria-label="Community scores"
                      >
                        {scores.map((score) => (
                          <span key={score.id} className="related-score">
                            <strong>{score.value}</strong>
                            <small>{score.label}</small>
                          </span>
                        ))}
                      </div>
                    )}
                    {currentSlug && (
                      <Link
                        className="related-compare"
                        to={`/compare/${encodeURIComponent(currentSlug)}-vs-${encodeURIComponent(relSlug)}`}
                      >
                        Compare vs this
                      </Link>
                    )}
                    <span className="sr-only">{reason}</span>
                  </div>
                </div>
              );
            })}
      </div>
    </section>
  );
}
