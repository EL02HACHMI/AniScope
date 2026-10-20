import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, ArrowLeft } from "lucide-react";
import { tr, intlLocale } from "../i18n";
import { AnimeIntroduction } from "../AnimeIntroduction";
import { compact, number, source } from "./format";
import type { Anime } from "../shared/types";
import type { Review } from "../shared/types";
import { generateVerdict } from "../shared/verdict";
import { WatchGuide } from "./WatchGuide";
import type { LocalizedContent } from "../shared/localization";

export function AnimeHero({
  anime: a,
  localized,
  translating,
  language,
  reviews = [],
}: {
  anime: Anime;
  localized?: LocalizedContent;
  translating: boolean;
  language: string;
  reviews?: Review[];
}) {
  const [backdropFailed, setBackdropFailed] = useState(false);
  const [posterFailed, setPosterFailed] = useState(false);
  const translated = localized?.status === "translated";
  const title = translated ? localized.title : a.title;
  const japanese = a.japaneseTitle || a.nativeTitle;
  const alternatives = [...new Set(a.titles)].filter(
    (value) => value !== title && value !== japanese,
  );
  const art = backdropFailed ? a.poster : a.banner || a.poster;
  const format =
    (
      {
        TV: tr("Série TV"),
        MOVIE: tr("Film"),
        TV_SHORT: tr("Série courte"),
      } as Record<string, string>
    )[a.format] || (a.format === "UNKNOWN" ? null : tr(a.format));
  const status = (
    {
      FINISHED: tr("Terminé"),
      RELEASING: tr("En cours"),
      NOT_YET_RELEASED: tr("À venir"),
    } as Record<string, string>
  )[a.status];
  const verdict = generateVerdict(a, reviews);
  return (
    <section
      className="cinema-hero"
      id="overview"
      aria-labelledby="anime-title"
    >
      <div className="detail-backdrop" aria-hidden="true">
        {art && !posterFailed && (
          <img
            className={!a.banner || backdropFailed ? "cover-art" : ""}
            src={art}
            alt=""
            width="1672"
            height="941"
            fetchPriority="low"
            decoding="async"
            onError={() => setBackdropFailed(true)}
          />
        )}
      </div>
      <div className="container cinema-hero-inner">
        <Link to="/discover" className="detail-back-link">
          <ArrowLeft size={14} aria-hidden="true" />
          {tr("Explorer les anime")}
        </Link>
        <div className="detail-hero">
          <div className="detail-poster">
            {a.poster && !posterFailed ? (
              <img
                src={a.poster}
                alt={tr("Affiche de {0}", [a.title])}
                width="240"
                height="350"
                fetchPriority="high"
                onError={() => setPosterFailed(true)}
              />
            ) : (
              <div className="poster-empty">{a.title[0]}</div>
            )}
          </div>
          <div className="detail-story">
            <div className="eyebrow hero-metadata">
              {[
                format,
                a.year ? (
                  <Link
                    key="year"
                    to={`/discover?year=${a.year}`}
                    onClick={(event) => event.stopPropagation()}
                  >
                    {a.year.toLocaleString(intlLocale(), { useGrouping: false })}
                    {a.year > new Date().getFullYear() && (
                      <span className="upcoming-badge">{tr("Upcoming")}</span>
                    )}
                  </Link>
                ) : null,
                status,
              ]
                .filter(Boolean)
                .map((item, index) => (
                  <span key={index}>{item}</span>
                ))}
            </div>
            <h1 id="anime-title" dir="auto">
              {title}
            </h1>
            {japanese && (
              <p
                className="native-title"
                lang={a.japaneseTitle ? "ja" : undefined}
                dir="auto"
              >
                {japanese}
              </p>
            )}
            <div className="tags">
              {a.genres.map((genre) => (
                <Link
                  key={genre}
                  to={"/discover?genre=" + encodeURIComponent(genre)}
                >
                  {translated
                    ? localized.genres?.find((row) => row.name === genre)
                        ?.label || tr(genre)
                    : tr(genre)}
                </Link>
              ))}
            </div>
            <div className="hero-signals">
              {a.scores.length > 0 && (
                <div
                  className="hero-scores"
                  role="group"
                  aria-label={tr("Sourced scores")}
                >
                  {a.scores.map((score) => {
                    const ratio =
                      score.scale > 0
                        ? Math.max(0, Math.min(1, score.value / score.scale))
                        : 0;
                    return (
                      <a
                        className="hero-score"
                        key={score.provider}
                        href={score.url}
                        target="_blank"
                        rel="noreferrer"
                      >
                        <span className="hero-score-top">
                          <span className="hero-score-source">
                            {source(score.provider)}
                          </span>
                          <span className="hero-score-value">
                            {number(score.value)}
                            <em>/{number(score.scale, 0)}</em>
                          </span>
                        </span>
                        <span className="hero-score-track" aria-hidden="true">
                          <i style={{ width: `${Math.round(ratio * 100)}%` }} />
                        </span>
                        <small>
                          {score.votes != null
                            ? tr("{0} ratings", [compact(score.votes)])
                            : tr("Ratings count unavailable")}
                        </small>
                      </a>
                    );
                  })}
                </div>
              )}
              {!!a.episodes && (
                <span className="hero-episodes">
                  {tr("{0} épisodes", [number(a.episodes, 0)])}
                  {a.episodeMinutes ? (
                    <> · {tr("{0} min", [number(a.episodeMinutes)])}</>
                  ) : null}
                </span>
              )}
            </div>
            {a.liveActivity && (
              <div className="live-activity" role="status">
                <span className="live-activity-dot" aria-hidden="true" />
                <strong>{tr("Live AniList")}</strong>
                {a.liveActivity.nextEpisode != null
                  ? tr("Épisode {0} prévu le {1}", [
                      number(a.liveActivity.nextEpisode, 0),
                      new Date(a.liveActivity.airingAt || "").toLocaleString(
                        intlLocale(),
                        { dateStyle: "medium", timeStyle: "short" },
                      ),
                    ])
                  : tr("Diffusion en cours")}
                <small>
                  {tr("Activité de diffusion · mise à jour {0}", [
                    new Date(a.liveActivity.collectedAt).toLocaleTimeString(
                      intlLocale(),
                      { hour: "2-digit", minute: "2-digit" },
                    ),
                  ])}
                </small>
              </div>
            )}
            <WatchGuide key={a.id+language} id={a.id} language={language} verdict={verdict} />
            <AnimeIntroduction
              anime={
                translated ? { ...a, title, synopsis: localized.synopsis } : a
              }
              compact
            />
            <div className="hero-source-row">
              <span className="translation-status" role="status">
                {translated
                  ? tr("Traduction automatique")
                  : translating
                    ? tr("Traduction en cours…")
                    : language === "en"
                      ? tr("Texte original de la source")
                      : tr(
                          "Texte original · traduction indisponible pour le moment",
                        )}
              </span>
              <a href={a.url} target="_blank" rel="noreferrer">
                {tr("Fiche originale")}
                <ArrowUpRight size={13} aria-hidden="true" />
              </a>
            </div>
            {(alternatives.length > 0 || translated) && (
              <details className="hero-alternatives">
                <summary>{tr("Also known as")}</summary>
                {alternatives.length > 0 && (
                  <p dir="auto">{alternatives.join(" · ")}</p>
                )}
                {translated && <p dir="auto">{a.synopsis}</p>}
              </details>
            )}
          </div>
        </div>
      </div>
    </section>
  );
}
