import { useState } from "react";
import { Link } from "react-router-dom";
import { ArrowUpRight, ArrowLeft, Star } from "lucide-react";
import { tr, intlLocale } from "../i18n";
import { AnimeIntroduction } from "../AnimeIntroduction";
import { number, source } from "./format";
import type { Anime } from "../shared/types";
import type { Review } from "../shared/types";
import { generateVerdict } from "../shared/verdict";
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
            <div className="hero-rating-row">
              {a.scores.map((score) => (
                <a
                  className="score-panel"
                  key={score.provider}
                  href={score.url}
                  target="_blank"
                  rel="noreferrer"
                >
                  <Star size={17} aria-hidden="true" />
                  <strong>{number(score.value)}</strong>
                  <span>/{number(score.scale, 0)}</span>
                  <small>
                    {score.votes != null
                      ? tr("{0} notes", [number(score.votes, 0)])
                      : tr("Nombre de votes non fourni")}
                    <span>{source(score.provider)}</span>
                  </small>
                </a>
              ))}
              {!!a.episodes && (
                <span className="hero-episodes">
                  {tr("{0} épisodes", [number(a.episodes, 0)])}
                  {a.episodeMinutes ? (
                    <>
                      {" "}
                      · {tr("{0} min par épisode", [number(a.episodeMinutes)])}
                    </>
                  ) : null}
                </span>
              )}
            </div>
            <section className={`verdict-card verdict-${verdict.kind}`} aria-labelledby="verdict-title">
              <div className="verdict-card-heading">
                <span className="verdict-icon" aria-hidden="true">{verdict.icon}</span>
                <div>
                  <div className="eyebrow">{tr("THE ANIWORTH VERDICT")}</div>
                  <h2 id="verdict-title">{tr(verdict.title)}</h2>
                </div>
              </div>
              <p>{tr(verdict.reason)}</p>
              {verdict.warning && <p className="verdict-warning">⚠️ {tr(verdict.warning)}</p>}
              <div className="verdict-facts">
                {verdict.score !== null && <span>{number(verdict.score)}/10</span>}
                {verdict.votes !== null && <span>{number(verdict.votes, 0)} {tr("votes")}</span>}
                {verdict.confidence !== null && (
                  <span>{number(verdict.confidence * 100, 0)}% {tr("review consensus")}</span>
                )}
              </div>
            </section>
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
                <summary>{tr("Titres et texte originaux")}</summary>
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
