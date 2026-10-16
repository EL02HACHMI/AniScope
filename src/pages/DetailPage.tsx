import { useEffect, useState } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation } from "@tanstack/react-query";
import {
  BarChart,
  Bar,
  XAxis,
  YAxis,
  Tooltip,
  ResponsiveContainer,
  PieChart,
  Pie,
  Cell,
} from "recharts";
import { api, useAPI, type Config } from "../api";
import { tr, intlLocale, useLocale } from "../i18n";
import { AnimeGrid, Loading, Notice, Pager } from "../components";
import { AnimeIntroduction } from "../AnimeIntroduction";
import { AffinityPanel } from "../AffinityPanel";
import type { Anime, Review } from "../shared/types";
import type { LocalizedContent } from "../shared/localization";
import type { Analysis } from "../../server/ai";

interface Stats {
  sampleSize: number;
  classified: number;
  counts: Record<string, number>;
  classificationOrigins?: { source: number; ai: number };
  distribution: { score: number; count: number }[];
  distributionSource?: string;
  warnings?: string[];
}
type ReviewPage = { items: Review[]; hasNextPage: boolean; warnings: string[] };
const number = (value: number) => value.toLocaleString(intlLocale());
const date = (value: string | null) =>
  value
    ? new Date(value).toLocaleDateString(intlLocale())
    : tr("Date inconnue");
const source = (value: string) =>
  value === "anilist"
    ? "AniList"
    : value === "community"
      ? "AniWorth"
      : value === "myanimelist"
        ? "MyAnimeList"
        : value === "tenrai"
          ? tr("MyAnimeList via Tenrai")
          : tr("MyAnimeList via Jikan");
const category = (value: string) =>
  ({
    positive: tr("Recommandé"),
    mixed: tr("Avis partagé"),
    negative: tr("Non recommandé"),
    unclassified: tr("Non classés"),
  })[value] || value;

export default function DetailPage() {
  const language = useLocale();
  const { id = "" } = useParams();
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState("all");
  const [sort, setSort] = useState("recent");
  const [reviewLimit, setReviewLimit] = useState(6);
  useEffect(() => {
    setReviewLimit(6);
  }, [id, page, filter]);
  const anime = useAPI<Anime & { warnings: string[] }>(`/anime/${id}`);
  const config = useAPI<Config>("/config");
  const reviews = useAPI<ReviewPage>(
    `/anime/${id}/reviews?page=${page}&sentiment=all&sort=${sort}`,
    !!anime.data,
  );
  const stats = useAPI<Stats>(`/anime/${id}/statistics`, !!anime.data);
  const recommendations = useAPI<{ items: { anime: Anime; reason: string }[] }>(
    `/anime/${id}/recommendations`,
    !!anime.data,
  );
  const translated = useAPI<LocalizedContent>(
    `/anime/${id}/localization?lang=${language}&page=${page}`,
    !!anime.data &&
      !!reviews.data &&
      (language !== "en" || !!config.data?.translationEnabled),
  );
  const summary = useMutation({
    mutationFn: () =>
      api<Analysis & { reviews: Review[] }>(
        `/anime/${id}/summary?lang=${language}`,
      ),
  });
  useEffect(() => {
    setPage(1);
    setFilter("all");
    summary.reset();
  }, [id]);
  useEffect(() => {
    summary.reset();
  }, [language]);
  useEffect(() => {
    if (!anime.data) return;
    const title = tr("{0} : avis, notes et anime similaires — AniWorth", [
      translated.data?.status === "translated"
        ? translated.data.title
        : anime.data.title,
    ]);
    document.title = title;
    const description = tr(
      "Faut-il regarder {0} ? Découvrez son histoire, les notes du public, des avis sourcés et des anime similaires sur AniWorth.",
      [anime.data.title],
    );
    document
      .querySelector('meta[name="description"]')
      ?.setAttribute("content", description);
    document
      .querySelector('meta[property="og:title"]')
      ?.setAttribute("content", title);
    document
      .querySelector('meta[property="og:description"]')
      ?.setAttribute("content", description);
  }, [anime.data, translated.data, language]);
  if (anime.isLoading)
    return (
      <div className="container page">
        <Loading />
      </div>
    );
  if (!anime.data)
    return (
      <div className="container page">
        <Notice error>
          {anime.error?.message || tr("Anime introuvable.")}
        </Notice>
        <Link to="/discover">{tr("Explorer d’autres titres")}</Link>
      </div>
    );
  const a = anime.data;
  const localized = translated.data?.status === "translated";
  const displayedAnime = localized
    ? {
        ...a,
        title: translated.data!.title,
        synopsis: translated.data!.synopsis,
      }
    : a;
  const score = a.scores[0];
  const distribution = stats.data?.distribution || [];
  const voteCount = distribution.reduce((total, row) => total + row.count, 0);
  const distributionSource = source(
    stats.data?.distributionSource || score?.provider || "tenrai",
  );
  const sourceCategories =
    (stats.data?.classificationOrigins?.source || 0) > 0 &&
    !(stats.data?.classificationOrigins?.ai || 0);
  const names = {
    positive: tr("Recommandés"),
    mixed: tr("Avis partagés"),
    negative: tr("Non recommandés"),
  };
  const rows = Object.entries(names).map(([key, name]) => ({
    name,
    value: stats.data?.counts[key] || 0,
  }));
  const classified = sourceCategories
    ? rows.reduce((total, row) => total + row.value, 0)
    : 0;
  const displayed = (reviews.data?.items || []).filter(
    (r) => filter === "all" || r.sentiment === filter,
  );
  const format =
    (
      {
        TV: tr("Série TV"),
        MOVIE: tr("Film"),
        TV_SHORT: tr("Série courte"),
      } as Record<string, string>
    )[a.format] || a.format;
  const status =
    (
      {
        FINISHED: tr("Terminé"),
        RELEASING: tr("En cours"),
        NOT_YET_RELEASED: tr("À venir"),
      } as Record<string, string>
    )[a.status] || tr(a.status);
  return (
    <article className="anime-page">
      <div className="detail-backdrop">
        {a.banner && <img src={a.banner} alt="" />}
      </div>
      <div className="container detail-content">
        <Link to="/discover" className="detail-back-link">
          {tr("Explorer les anime")}
        </Link>
        <section className="detail-hero" id="overview">
          <div className="detail-poster">
            {a.poster ? (
              <img
                src={a.poster}
                alt={tr("Affiche de {0}", [a.title])}
                width="240"
                height="350"
                fetchPriority="high"
              />
            ) : (
              <div className="poster-empty">{a.title[0]}</div>
            )}
          </div>
          <div className="detail-story">
            <div className="eyebrow">
              {format} · {a.year || tr("Année inconnue")} · {status}
            </div>
            <h1 dir="auto">{displayedAnime.title}</h1>
            <p className="alternate-titles" dir="auto">
              {a.titles
                .filter((t) => t !== displayedAnime.title)
                .slice(0, 3)
                .join(" · ")}
            </p>
            <div className="tags">
              {a.genres.map((genre) => (
                <Link
                  key={genre}
                  to={"/discover?genre=" + encodeURIComponent(genre)}
                >
                  {localized
                    ? translated.data?.genres?.find((row) => row.name === genre)
                        ?.label || tr(genre)
                    : tr(genre)}
                </Link>
              ))}
            </div>
            <AnimeIntroduction anime={displayedAnime} />
            <div className="translation-status" role="status">
              {localized
                ? tr(
                    "Traduction automatique · texte original accessible ci-dessous",
                  )
                : translated.isFetching
                  ? tr("Traduction en cours…")
                  : language !== "en"
                    ? tr(
                        "Texte original · traduction indisponible pour le moment",
                      )
                    : tr("Texte original de la source")}
            </div>
            {localized && (
              <details className="original-copy">
                <summary>{tr("Voir le synopsis original")}</summary>
                <p dir="auto">{a.synopsis}</p>
              </details>
            )}
            <a
              href={a.url}
              target="_blank"
              rel="noreferrer"
              className="text-link"
            >
              {tr("Fiche originale")}
            </a>
          </div>
        </section>
        {a.warnings?.map((w) => (
          <Notice key={w}>{w}</Notice>
        ))}
        {translated.isError && <Notice>{translated.error.message}</Notice>}
        <div className="detail-facts">
          {a.scores.map((s) => (
            <a
              key={s.provider}
              href={s.url}
              target="_blank"
              rel="noreferrer"
              className="score-panel"
            >
              <div className="eyebrow">{source(s.provider)}</div>
              <div>
                <strong>{s.value}</strong>
                <span>/{s.scale}</span>
              </div>
              <small>
                {s.votes != null
                  ? tr("{0} notes", [number(s.votes)])
                  : tr("Nombre de votes non fourni")}
              </small>
            </a>
          ))}
          <div className="fact-panel">
            <strong>{number(stats.data?.sampleSize || 0)}</strong>
            <span>{tr("avis dans l’échantillon")}</span>
            <small>{tr("Première page disponible")}</small>
          </div>
          <div className="fact-panel fact-context">
            <span>{tr("Faut-il regarder cet anime ?")}</span>
            <p>
              {tr(
                "Lisez les avis, comparez les notes et estimez votre affinité selon vos goûts.",
              )}
            </p>
          </div>
        </div>
        <nav className="detail-nav" aria-label={tr("Sur cette fiche")}>
          <a href="#opinions">{tr("Avis")}</a>
          <a href="#charts">{tr("Notes et graphiques")}</a>
          <a href="#for-you">{tr("Pour vous")}</a>
          <a href="#similar">{tr("Anime similaires")}</a>
        </nav>
        <section id="charts" className="detail-section">
          <div className="section-heading">
            <div>
              <div className="eyebrow">{tr("LES AVIS EN GRAPHIQUES")}</div>
              <h2>{tr("L’avis des gens sur {0}", [a.title])}</h2>
            </div>
          </div>
          <div className="graph-grid">
            <section className="panel">
              <div className="eyebrow">{tr("RÉPARTITION DES NOTES")}</div>
              <h2>{tr("Les nuances derrière la moyenne")}</h2>
              {voteCount >= 20 ? (
                <>
                  <div
                    className="chart"
                    role="img"
                    aria-label={tr(
                      "Histogramme des notes {0}, source distincte des avis écrits",
                      [distributionSource],
                    )}
                  >
                    <ResponsiveContainer width="100%" height={230}>
                      <BarChart data={distribution}>
                        <XAxis dataKey="score" stroke="#9296a4" />
                        <YAxis
                          width={60}
                          stroke="#9296a4"
                          tickFormatter={(value) =>
                            Intl.NumberFormat(intlLocale(), {
                              notation: "compact",
                            }).format(value)
                          }
                        />
                        <Tooltip
                          contentStyle={{
                            background: "#191c24",
                            border: "1px solid #343945",
                          }}
                          formatter={(value) => number(Number(value))}
                        />
                        <Bar
                          isAnimationActive={false}
                          dataKey="count"
                          name={tr("Nombre de notes")}
                          fill="#ff6b35"
                          radius={[4, 4, 0, 0]}
                        />
                      </BarChart>
                    </ResponsiveContainer>
                  </div>
                  <p className="small muted">
                    {tr(
                      "{0} notes fournies par {1}, distinctes des avis écrits.",
                      [number(voteCount), distributionSource],
                    )}
                  </p>
                  <details>
                    <summary>
                      {tr("Données du graphique ({0})", [distributionSource])}
                    </summary>
                    <table>
                      <thead>
                        <tr>
                          <th>{tr("Note")}</th>
                          <th>{tr("Nombre de notes")}</th>
                        </tr>
                      </thead>
                      <tbody>
                        {distribution.map((row) => (
                          <tr key={row.score}>
                            <td>{row.score}/10</td>
                            <td>{number(row.count)}</td>
                          </tr>
                        ))}
                      </tbody>
                    </table>
                  </details>
                </>
              ) : (
                <p className="muted">
                  {tr(
                    "Pas assez de données source pour afficher une distribution fiable.",
                  )}
                </p>
              )}
            </section>
            <section className="panel">
              <div className="eyebrow">{tr("RÉPARTITION DES AVIS")}</div>
              <h2>{tr("Les recommandations des auteurs")}</h2>
              {classified > 0 ? (
                <>
                  <div
                    className="chart sentiment-chart"
                    role="img"
                    aria-label={tr(
                      "Répartition des catégories de recommandation publiées à la source",
                    )}
                  >
                    <ResponsiveContainer width="100%" height={195}>
                      <PieChart>
                        <Pie
                          data={rows}
                          dataKey="value"
                          innerRadius={55}
                          outerRadius={82}
                          isAnimationActive={false}
                        >
                          {rows.map((row, index) => (
                            <Cell
                              key={row.name}
                              fill={["#ff6b35", "#e6c36c", "#ee8c88"][index]}
                            />
                          ))}
                        </Pie>
                        <Tooltip contentStyle={{ background: "#191c24" }} />
                      </PieChart>
                    </ResponsiveContainer>
                  </div>
                  <div className="sentiment-legend">
                    {rows.map((row, index) => (
                      <span key={row.name}>
                        <i
                          aria-hidden="true"
                          style={{
                            background: ["#ff6b35", "#e6c36c", "#ee8c88"][
                              index
                            ],
                          }}
                        />
                        {row.name} : {number(row.value)} (
                        {Math.round((row.value / classified) * 100)} %)
                      </span>
                    ))}
                  </div>
                  <p className="small muted">
                    {tr(
                      "Catégories publiées par les auteurs à la source, sans analyse IA ni déduction à partir de la note.",
                    )}
                  </p>
                  <p className="small muted">
                    {tr("Couverture : {0} avis classés sur {1}", [
                      classified,
                      stats.data?.sampleSize || 0,
                    ])}
                  </p>
                </>
              ) : (
                <p className="muted">
                  {tr(
                    "Aucune catégorie d’avis disponible dans cet échantillon. Les catégories de la source ou une analyse IA peuvent alimenter ce graphique ; une note seule ne suffit pas.",
                  )}
                </p>
              )}
              <small>
                {tr(
                  "Les statistiques d’avis portent sur la première page, pas sur tous les spectateurs.",
                )}
              </small>
            </section>
          </div>
          {stats.isError && <Notice error>{stats.error.message}</Notice>}
          {stats.data?.warnings?.map((w) => (
            <Notice key={w}>{w}</Notice>
          ))}
        </section>
        <section id="opinions" className="detail-section">
          <div className="section-heading">
            <div>
              <div className="eyebrow">{tr("DES PERSPECTIVES HUMAINES")}</div>
              <h2>{tr("Les avis du public")}</h2>
            </div>
          </div>
          <div className="section-toolbar">
            <label>
              {tr("Sentiment")}
              <select
                aria-label={tr("Filtrer les avis par sentiment")}
                value={filter}
                onChange={(event) => setFilter(event.target.value)}
              >
                <option value="all">{tr("Tous les avis")}</option>
                {Object.entries(names).map(([value, name]) => (
                  <option value={value} key={value}>
                    {name}
                  </option>
                ))}
                <option value="unclassified">{tr("Non classés")}</option>
              </select>
            </label>
            <label>
              {tr("Trier")}
              <select
                value={sort}
                onChange={(event) => setSort(event.target.value)}
              >
                <option value="recent">{tr("Les plus récents")}</option>
                <option value="highest">{tr("Les mieux notés")}</option>
                <option value="lowest">{tr("Les moins bien notés")}</option>
              </select>
            </label>
          </div>
          <p className="small muted">
            {tr("Filtres et tri appliqués à la page d’avis affichée.")}
          </p>
          {reviews.isLoading ? (
            <Loading />
          ) : reviews.isError ? (
            <Notice error>{reviews.error.message}</Notice>
          ) : displayed.length ? (
            <div className="reviews-grid">
              {displayed.slice(0, reviewLimit).map((review) => {
                const translatedReview =
                  localized &&
                  translated.data?.reviews.find((row) => row.id === review.id);
                const text = translatedReview
                  ? translatedReview.text
                  : review.text;
                return (
                  <section
                    className="panel review"
                    id={"review-" + review.id}
                    key={review.id}
                  >
                    <div className="review-head">
                      <div>
                        <b>{review.author || tr("Auteur non fourni")}</b>
                        <small>
                          {source(review.provider)} · {date(review.publishedAt)}
                        </small>
                      </div>
                      <span className="review-rating">
                        {review.rating != null
                          ? `${review.rating}/${review.scale}`
                          : tr("Sans note")}
                      </span>
                    </div>
                    <div className="review-reading">
                      <p className="review-text" dir="auto">
                        {text ||
                          tr(
                            "Texte non disponible avec les autorisations actuelles.",
                          )}
                      </p>
                    </div>
                    {translatedReview && (
                      <>
                        <small className="translation-label">
                          {tr("Traduction automatique")}
                        </small>
                        <details className="original-copy">
                          <summary>{tr("Voir l’avis original")}</summary>
                          <p dir="auto" className="review-text">
                            {review.text}
                          </p>
                        </details>
                      </>
                    )}
                    <div className="review-footer">
                      <span>
                        {review.sentimentOrigin === "source"
                          ? tr("Catégorie à la source : {0}", [
                              category(review.sentiment),
                            ])
                          : category(review.sentiment)}
                      </span>
                      {review.url && (
                        <a href={review.url} target="_blank" rel="noreferrer">
                          {tr("Lire à la source")}
                        </a>
                      )}
                    </div>
                  </section>
                );
              })}
            </div>
          ) : (
            <Notice>{tr("Aucun avis pour ce filtre sur cette page.")}</Notice>
          )}
          {displayed.length > reviewLimit && (
            <button
              className="button secondary"
              onClick={() => setReviewLimit(displayed.length)}
            >
              {tr("Afficher les autres avis")}
            </button>
          )}
          <Pager
            page={page}
            next={reviews.data?.hasNextPage || false}
            onChange={setPage}
          />
          {reviews.data?.warnings?.map((w) => (
            <Notice key={w}>{w}</Notice>
          ))}
        </section>
        <section id="for-you" className="detail-section">
          <AffinityPanel
            key={`${id}:${language}`}
            id={id}
            enabled={!!config.data?.aiEnabled}
            local={config.data?.aiProvider === "local"}
          />
        </section>
        <section className="panel ai-panel">
          <div className="ai-heading">
            <div>
              <div className="eyebrow">{tr("LECTURE ASSISTÉE PAR IA")}</div>
              <h2>{tr("Les avis, mis en perspective.")}</h2>
            </div>
            <button
              className="button"
              disabled={summary.isPending || !config.data?.aiEnabled}
              onClick={() => summary.mutate()}
            >
              {summary.isPending
                ? tr("Analyse en cours…")
                : tr("Analyser les avis")}
            </button>
          </div>
          {summary.isError && <Notice error>{summary.error.message}</Notice>}
          {summary.data && (
            <>
              <p className="ai-summary">{summary.data.summary}</p>
              <div className="themes-grid">
                {(
                  [
                    { key: "positive", label: tr("Souvent apprécié") },
                    { key: "negative", label: tr("Souvent critiqué") },
                    { key: "themes", label: tr("Thèmes récurrents") },
                    { key: "disagreements", label: tr("Points de désaccord") },
                  ] as const
                )
                  .filter((row) => summary.data![row.key].length)
                  .map((row) => (
                    <div key={row.key}>
                      <h3>{row.label}</h3>
                      <ul>
                        {summary.data![row.key].map((finding, index) => (
                          <li key={index}>
                            {finding.text}
                            <div className="evidence">
                              {finding.reviewIds.map((reviewId) => (
                                <a
                                  key={reviewId}
                                  href={
                                    summary.data!.reviews.find(
                                      (r) => r.id === reviewId,
                                    )?.url || "#review-" + reviewId
                                  }
                                >
                                  {tr("Avis source")}
                                </a>
                              ))}
                            </div>
                          </li>
                        ))}
                      </ul>
                    </div>
                  ))}
              </div>
              <small>
                {summary.data.sampleSize} {tr("avis ·")}{" "}
                {date(summary.data.analyzedAt)}
              </small>
            </>
          )}
        </section>
        <section id="similar" className="detail-section">
          <div className="section-heading">
            <h2>{tr("Anime similaires")}</h2>
          </div>
          {recommendations.isLoading ? (
            <Loading cards />
          ) : recommendations.isError ? (
            <Notice error>{recommendations.error.message}</Notice>
          ) : recommendations.data?.items.length ? (
            <>
              <AnimeGrid
                items={recommendations.data.items.map((row) => row.anime)}
              />
              <p className="small muted">
                {tr(
                  "Suggestions de la source ou rapprochements par genres communs. Aucun historique personnel n’est utilisé.",
                )}
              </p>
            </>
          ) : (
            <Notice>
              {tr("Aucune recommandation disponible pour le moment.")}
            </Notice>
          )}
        </section>
      </div>
    </article>
  );
}
