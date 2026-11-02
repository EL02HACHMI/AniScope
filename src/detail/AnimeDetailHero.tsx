import type { CSSProperties } from "react";
import { ArrowLeft, ExternalLink, Play } from "lucide-react";
import { Link } from "react-router-dom";
import { PassportActions } from "../passport/PassportActions";
import { normalizeScore } from "../shared/analytics";
import type { AnimeEvaluation } from "../shared/evaluation";
import type { Anime } from "../shared/types";
import type { WorthScore } from "../shared/worth-score";
import { DetailArtwork, ScoreRing } from "./Infographics";
import { DetailLoader } from "./DetailLoader";
import { EditorialTake } from "./EditorialTake";

function displayFormat(format: string) {
  return (
    (
      {
        TV: "TV series",
        TV_SHORT: "Short series",
        MOVIE: "Movie",
        OVA: "OVA",
        ONA: "ONA",
        SPECIAL: "Special",
        MUSIC: "Music",
      } as Record<string, string>
    )[format] || (format === "UNKNOWN" ? null : format)
  );
}

function displayStatus(status: string) {
  return (
    (
      {
        FINISHED: "Finished",
        RELEASING: "Currently airing",
        NOT_YET_RELEASED: "Upcoming",
        CANCELLED: "Cancelled",
        HIATUS: "On hiatus",
      } as Record<string, string>
    )[status] || (status === "UNKNOWN" ? null : status.replaceAll("_", " "))
  );
}

function originalTitle(anime: Anime) {
  return (
    anime.nativeTitle ||
    anime.japaneseTitle ||
    anime.titles.find((title) => title !== anime.title) ||
    null
  );
}

const sourceNames: Record<string, string> = {
  anilist: "AniList",
  myanimelist: "MyAnimeList",
  jikan: "MyAnimeList",
  kitsu: "Kitsu",
  tenrai: "MyAnimeList",
  community: "AniWorth community",
};

function publicRating(anime: Anime) {
  const score = anime.scores
    .filter((row) => Number.isFinite(row.value) && row.scale > 0)
    .slice()
    .sort((a, b) => (b.votes || 0) - (a.votes || 0))[0];
  if (!score) return null;
  try {
    return {
      ...score,
      source: sourceNames[score.provider] || score.provider,
      normalized: normalizeScore(score.value, score.scale),
    };
  } catch {
    return null;
  }
}

export function AnimeDetailHero({
  anime,
  evaluation,
  worth,
  evaluationLoading,
}: {
  anime: Anime;
  evaluation?: AnimeEvaluation;
  worth?: WorthScore;
  evaluationLoading: boolean;
}) {
  const artwork = anime.banner || anime.poster;
  const rating = publicRating(anime);
  const ratingVotes = rating?.votes ?? null;
  const alternateTitle = originalTitle(anime);
  const format = displayFormat(anime.format);
  const status = displayStatus(anime.status);
  const metadata = [
    anime.year ? String(anime.year) : null,
    format,
    anime.episodes ? `${anime.episodes} episodes` : null,
    status,
  ].filter((value): value is string => !!value);
  const heroStyle = artwork
    ? ({
        "--detail-artwork": `url("${artwork.replaceAll('"', "%22")}")`,
      } as CSSProperties)
    : undefined;
  const verdict = evaluation?.verdict;
  const primaryVerdict = worth?.verdict;
  const supported = evaluation
    ? evaluation.criteria.filter((criterion) => criterion.score !== null).length
    : 0;

  return (
    <header className="detail-hero" style={heroStyle}>
      <div className="detail-hero-art" aria-hidden="true" />
      <div className="detail-hero-shade" aria-hidden="true" />
      <div className="detail-container detail-hero-inner">
        <Link className="detail-back" to="/discover">
          <ArrowLeft size={18} aria-hidden="true" />
          Back to Discover
        </Link>
        <div className="detail-hero-grid">
          <div className="detail-poster-frame">
            <DetailArtwork src={anime.poster} title={anime.title} eager />
          </div>
          <div className="detail-hero-copy">
            <div className="detail-kicker">AniWorth evaluation</div>
            <h1 id="anime-title">{anime.title}</h1>
            {alternateTitle && (
              <p className="detail-original-title" lang="ja">
                {alternateTitle}
              </p>
            )}
            {metadata.length > 0 && (
              <ul className="detail-meta" aria-label="Anime information">
                {metadata.map((item) => (
                  <li key={item}>{item}</li>
                ))}
              </ul>
            )}
            {anime.genres.length > 0 && (
              <ul className="detail-genres" aria-label="Genres">
                {anime.genres.slice(0, 5).map((genre) => (
                  <li key={genre}>{genre}</li>
                ))}
              </ul>
            )}

            <section
              className={`hero-verdict${evaluation?.editorialTake ? " hero-verdict--editorial" : ""}`}
              aria-labelledby="hero-verdict-title"
            >
              {evaluationLoading && !verdict ? (
                <DetailLoader
                  phase="evaluation"
                  layout="inline"
                  titleId="hero-verdict-title"
                />
              ) : (
                <>
                  <ScoreRing
                    score={worth ? worth.score : (verdict?.score ?? null)}
                    scale={worth ? 100 : 10}
                    label={worth ? "Worth It Score" : "Review evidence score"}
                  />
                  <div className="hero-verdict-copy">
                    <span className="hero-verdict-label">
                      Is it worth watching?
                    </span>
                    <h2 id="hero-verdict-title">
                      {primaryVerdict?.label ||
                        verdict?.label ||
                        "Not enough evidence"}
                    </h2>
                    {evaluation && (
                      <p className="hero-verdict-meta">
                        {evaluation.usableReviews} reviews · {supported}/7
                        criteria
                      </p>
                    )}
                    {worth && (
                      <span className="hero-coverage">
                        {worth.coverage}% signal coverage
                      </span>
                    )}
                    <a
                      className="hero-evidence-link"
                      href="#worth-score-section"
                    >
                      Explore the score ↓
                    </a>
                    {(worth?.polarization ||
                      ratingVotes !== null ||
                      rating) && (
                      <div className="hero-audience">
                        {worth?.polarization && (
                          <div
                            className="hero-audience-bars"
                            role="img"
                            aria-label={`Rating split: ${worth.polarization.lowShare}% low, ${Math.max(0, 100 - worth.polarization.highShare - worth.polarization.lowShare)}% middle, ${worth.polarization.highShare}% high`}
                          >
                            <span
                              className="aud-low"
                              style={{ width: `${worth.polarization.lowShare}%` }}
                            />
                            <span
                              className="aud-mid"
                              style={{
                                width: `${Math.max(0, 100 - worth.polarization.highShare - worth.polarization.lowShare)}%`,
                              }}
                            />
                            <span
                              className="aud-high"
                              style={{ width: `${worth.polarization.highShare}%` }}
                            />
                          </div>
                        )}
                        {worth?.polarization && (
                          <span className="hero-audience-label">
                            {worth.polarization.label}
                          </span>
                        )}
                        {ratingVotes !== null && (
                          <span className="hero-sample">
                            {ratingVotes.toLocaleString("en-US")} ratings
                          </span>
                        )}
                        {rating && (
                          <span className="hero-source">
                            {rating.source}
                            {anime.provenance?.collectedAt
                              ? ` · ${new Date(anime.provenance.collectedAt).getFullYear()}`
                              : ""}
                          </span>
                        )}
                      </div>
                    )}
                  </div>
                  {evaluation?.editorialTake && (
                    <EditorialTake take={evaluation.editorialTake} />
                  )}
                </>
              )}
            </section>

            <div className="detail-actions">
              <a className="detail-watch-cta" href="#watch-section">
                <Play size={16} aria-hidden="true" />
                Find where to watch
              </a>
              <PassportActions anime={anime} />
            </div>

            {anime.synopsis.trim() && (
              <details className="detail-synopsis detail-disclosure">
                <summary>Story overview</summary>
                <p>{anime.synopsis}</p>
                {anime.url && (
                  <a href={anime.url} target="_blank" rel="noopener noreferrer">
                    Verify details <ExternalLink size={14} aria-hidden="true" />
                  </a>
                )}
              </details>
            )}

            {rating && (
              <div className="detail-community-rating">
                <span>Community rating</span>
                <strong>{rating.normalized.toFixed(1)}/10</strong>
                <small>{rating.source}</small>
                {rating.votes !== null && (
                  <small>{rating.votes.toLocaleString("en-US")} ratings</small>
                )}
                <a href={rating.url} target="_blank" rel="noopener noreferrer">
                  View source
                </a>
              </div>
            )}
          </div>
        </div>
      </div>
    </header>
  );
}
