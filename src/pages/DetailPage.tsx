import { ReviewActivityChart } from "../ReviewActivityChart";
import { AnimeIntroduction } from "../AnimeIntroduction";
import { AffinityPanel } from "../AffinityPanel";
import { tr, intlLocale, locale, useLocale } from "../i18n";
import { useState, useEffect, useRef } from "react";
import { Link, useParams } from "react-router-dom";
import { useMutation, useQueryClient } from "@tanstack/react-query";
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
import { api, useAPI } from "../api";
import type { Config } from "../api";
import type { Anime, Review } from "../shared/types";
import type { Analysis } from "../../server/ai";
import type { statistics } from "../shared/analytics";
import {
  AnimeGrid,
  Loading,
  Notice,
  Pager,
  SectionHeading,
} from "../components";
type Stats = ReturnType<typeof statistics> & {
  distribution: {
    score: number;
    count: number;
  }[];
  coverage: string;
  distributionSource?: string | null;
  classificationOrigins?: { source: number; ai: number };
  warnings?: string[];
};
type Summary = Analysis & {
  statistics: Stats;
  reviews: Review[];
};
const getSentimentNames = (sourceCategories = false) => ({
  positive: sourceCategories ? tr("Recommandés") : tr("Positifs"),
  mixed: sourceCategories ? tr("Avis partagés") : tr("Mitig\u00E9s"),
  negative: sourceCategories ? tr("Non recommandés") : tr("N\u00E9gatifs"),
  unclassified: tr("Non class\u00E9s"),
});
const sourceCategoryLabel = (label: string) => {
  if (label === "Recommended") return tr("Recommandé");
  if (label === "Mixed Feelings") return tr("Avis partagé");
  if (label === "Not Recommended") return tr("Non recommandé");
  return label;
};
function date(s: string | null) {
  return s ? new Date(s).toLocaleDateString(intlLocale()) : tr("Date inconnue");
}
function Report({ id }: { id: string }) {
  const [open, set] = useState(false);
  const dialogRef = useRef<HTMLDialogElement>(null);
  useEffect(() => {
    if (open) dialogRef.current?.showModal();
  }, [open]);
  const [reason, setReason] = useState("");
  const mutation = useMutation({
    mutationFn: () =>
      api("/community/reviews/" + id.replace("community:", "") + "/report", {
        method: "POST",
        body: JSON.stringify({ reason }),
      }),
    onSuccess: () => set(false),
  });
  return (
    <>
      <button className="text-link" onClick={() => set(true)}>
        {tr("Signaler") + " "}
      </button>
      {open && (
        <dialog
          ref={dialogRef}
          onCancel={() => set(false)}
          aria-label={tr("Signaler cet avis")}
          onKeyDown={(e) => {
            if (e.key === "Escape") set(false);
          }}
        >
          <form
            onSubmit={(e) => {
              e.preventDefault();
              mutation.mutate();
            }}
          >
            <h3>{tr("Signaler un avis")}</h3>
            <label>
              {tr("Motif") + " "}
              <textarea
                required
                minLength={10}
                maxLength={1000}
                value={reason}
                onChange={(e) => setReason(e.target.value)}
                autoFocus
              />
            </label>
            <div className="flex">
              <button type="button" onClick={() => set(false)}>
                {tr("Annuler") + " "}
              </button>
              <button className="button" disabled={mutation.isPending}>
                {tr("Envoyer") + " "}
              </button>
            </div>
            {mutation.isError && (
              <Notice error>{mutation.error.message}</Notice>
            )}
          </form>
        </dialog>
      )}
      {mutation.isSuccess && (
        <small role="status">{tr("Signalement enregistr\u00E9.")}</small>
      )}
    </>
  );
}
function ReviewEditor({ animeId }: { animeId: string }) {
  const client = useQueryClient();
  const [rating, setRating] = useState(7);
  const [text, setText] = useState("");
  const [viewingStatus, setStatus] = useState("watching");
  const mutation = useMutation({
    mutationFn: () =>
      api("/community/reviews", {
        method: "POST",
        body: JSON.stringify({ animeId, rating, text, viewingStatus }),
      }),
    onSuccess: () => {
      setText("");
      void client.invalidateQueries({
        queryKey: [
          `/anime/${animeId}/reviews?page=1&sentiment=all&sort=recent`,
        ],
      });
    },
  });
  return (
    <form
      className="panel review-editor"
      onSubmit={(e) => {
        e.preventDefault();
        mutation.mutate();
      }}
    >
      <h3>{tr("Votre perspective compte")}</h3>
      <p>
        {tr(
          "Votre statut de visionnage est une d\u00E9claration personnelle, sans v\u00E9rification ind\u00E9pendante.",
        ) + " "}
      </p>
      <div className="flex">
        <label>
          {tr("Votre note /10") + " "}
          <input
            type="number"
            value={rating}
            min={1}
            max={10}
            onChange={(e) => setRating(Number(e.target.value))}
            required
          />
        </label>
        <label>
          {tr("Votre statut") + " "}
          <select
            value={viewingStatus}
            onChange={(e) => setStatus(e.target.value)}
          >
            <option value="planned">{tr("\u00C0 voir")}</option>
            <option value="watching">{tr("En cours")}</option>
            <option value="completed">
              {tr("Termin\u00E9 (d\u00E9clar\u00E9)")}
            </option>
            <option value="dropped">{tr("Abandonn\u00E9")}</option>
          </select>
        </label>
      </div>
      <label>
        {tr("Votre avis") + " "}
        <textarea
          minLength={30}
          maxLength={8000}
          required
          value={text}
          onChange={(e) => setText(e.target.value)}
          placeholder={tr(
            "D\u00E9crivez votre exp\u00E9rience sans r\u00E9v\u00E9ler de spoilers\u2026",
          )}
        />
      </label>
      <button className="button" disabled={mutation.isPending}>
        {tr("Publier mon avis") + " "}
      </button>
      {mutation.isError && <Notice error>{mutation.error.message}</Notice>}
      {mutation.isSuccess && <Notice>{tr("Avis publi\u00E9.")}</Notice>}
    </form>
  );
}
export default function DetailPage() {
  const language = useLocale();
  const { id = "" } = useParams();
  const anime = useAPI<
    Anime & {
      warnings: string[];
    }
  >(`/anime/${id}`);
  const config = useAPI<Config>("/config");
  const me = useAPI<{
    id: string;
  }>("/auth/me", config.data?.authEnabled === true);
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState("all");
  const [sort, setSort] = useState("recent");
  const reviews = useAPI<{
    items: Review[];
    hasNextPage: boolean;
    coverage: string;
    warnings: string[];
  }>(
    `/anime/${id}/reviews?page=${page}&sentiment=all&sort=${sort}`,
    !!anime.data,
  );
  const stats = useAPI<Stats>(`/anime/${id}/statistics`, !!anime.data);
  const recommendations = useAPI<{
    items: {
      anime: Anime;
      reason: string;
    }[];
  }>(`/anime/${id}/recommendations`, !!anime.data);
  const summary = useMutation({
    mutationFn: () => api<Summary>(`/anime/${id}/summary?lang=${locale}`),
  });
  const save = useMutation({
    mutationFn: () => api(`/watchlist/${id}`, { method: "PUT" }),
  });
  useEffect(() => {
    setPage(1);
    summary.reset();
  }, [id, language]);
  useEffect(() => {
    if (anime.data)
      document.title = tr("{0} : notes et avis \u2014 AniWorth", [
        anime.data.title,
      ]);
  }, [anime.data, language]);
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
        <Link to="/discover">{tr("Explorer d\u2019autres titres")}</Link>
      </div>
    );
  const a = anime.data;
  const distributionName =
    stats.data?.distributionSource === "jikan"
      ? tr("MyAnimeList via Jikan")
      : stats.data?.distributionSource === "tenrai"
        ? tr("MyAnimeList via Tenrai")
        : stats.data?.distributionSource === "myanimelist"
          ? "MyAnimeList"
          : "AniList";
  const sentiment = summary.data?.statistics || stats.data;
  const origins = sentiment?.classificationOrigins;
  const sourceCount =
    origins?.source ??
    reviews.data?.items.filter(
      (review) =>
        review.sentimentOrigin === "source" &&
        review.sentiment !== "unclassified",
    ).length ??
    0;
  const aiCount =
    origins?.ai ??
    reviews.data?.items.filter(
      (review) =>
        review.sentiment !== "unclassified" &&
        (review.sentimentOrigin === "ai" ||
          (!!review.model && review.sentimentOrigin !== "source")),
    ).length ??
    0;
  const sourceCategories = sourceCount > 0 && aiCount === 0;
  const sentimentNames = getSentimentNames(sourceCategories);
  const rows = Object.entries(sentimentNames)
    .filter(([k]) => k !== "unclassified")
    .map(([key, name]) => ({
      name,
      value: sentiment?.counts[key as "positive"] || 0,
    }));
  let displayed = reviews.data?.items || [];
  if (summary.data) {
    displayed = displayed.map(
      (r) => summary.data!.reviews.find((x) => x.id === r.id) || r,
    );
  }
  if (filter !== "all")
    displayed = displayed.filter((r) => r.sentiment === filter);
  return (
    <article>
      <div className="detail-backdrop">
        {a.banner && <img src={a.banner} alt="" />}
      </div>
      <div className="container detail-content">
        <Link to="/discover" className="text-link">
          {tr("Explorer les anime") + " "}
        </Link>
        <div className="detail-hero">
          <div className="detail-poster">
            {a.poster ? (
              <img src={a.poster} alt={tr("Affiche de {0}", [a.title])} />
            ) : (
              <div className="poster-empty">{a.title.slice(0, 1)}</div>
            )}
          </div>
          <div>
            <div className="eyebrow">
              {tr(a.format)} <span>·</span>{" "}
              {a.year || tr("Ann\u00E9e inconnue")} <span>·</span>{" "}
              {tr(a.status)}
            </div>
            <h1 dir="auto">{a.title}</h1>
            <p className="alternate-titles" dir="auto">
              {a.titles
                .filter((t) => t !== a.title)
                .slice(0, 4)
                .join(" · ")}
            </p>
            <div className="tags">
              {a.genres.map((g) => (
                <Link key={g} to={"/discover?genre=" + encodeURIComponent(g)}>
                  {tr(g)}
                </Link>
              ))}
            </div>
            <AnimeIntroduction anime={a} />
            <div className="flex">
              <a
                className="button secondary"
                href={a.url}
                target="_blank"
                rel="noopener noreferrer"
              >
                {tr("Fiche originale") + " "}
              </a>
              {me.data ? (
                <button
                  className="button"
                  disabled={save.isPending}
                  onClick={() => save.mutate()}
                >
                  {save.isSuccess
                    ? tr("Ajout\u00E9 \u00E0 votre liste")
                    : tr("Ajouter \u00E0 ma liste")}
                </button>
              ) : (
                <Link className="button" to="/account">
                  {tr("Sauvegarder") + " "}
                </Link>
              )}
            </div>
            {save.isError && <Notice error>{save.error.message}</Notice>}
          </div>
        </div>
        {a.warnings?.map((w) => (
          <Notice key={w}>{w}</Notice>
        ))}
        <div className="scores-row">
          {a.scores.length ? (
            a.scores.map((s) => (
              <a
                href={s.url}
                target="_blank"
                rel="noopener noreferrer"
                className="score-panel"
                key={s.provider}
              >
                <div className="eyebrow">
                  {s.provider === "anilist"
                    ? "ANILIST"
                    : s.provider === "jikan"
                      ? tr("MyAnimeList via Jikan")
                      : s.provider === "tenrai"
                        ? tr("MyAnimeList via Tenrai")
                        : "MYANIMELIST"}{" "}
                </div>
                <div>
                  <strong>{s.value}</strong>
                  <span>/{s.scale}</span>
                </div>
                <small>
                  {s.votes !== null
                    ? tr("{0} notes", [s.votes.toLocaleString(intlLocale())])
                    : tr("Nombre de votes non fourni")}
                </small>
              </a>
            ))
          ) : (
            <Notice>{tr("Aucune note source disponible.")}</Notice>
          )}
          <div className="score-explanation">
            <h3>{tr("Chaque source, sa perspective.")}</h3>
            <p>
              {tr(
                "Les notes restent s\u00E9par\u00E9es : \u00E9chelles, populations et m\u00E9thodes peuvent diff\u00E9rer. Aucun score combin\u00E9 implicite.",
              ) + " "}
            </p>
            <small>
              {tr("M\u00E9tadonn\u00E9es consult\u00E9es le") + " "}
              {date(a.updatedAt)}
            </small>
          </div>
        </div>
        <SectionHeading
          eyebrow={tr("LES AVIS EN GRAPHIQUES")}
          title={tr("L’avis des gens sur {0}", [a.title])}
        />
        <div className="analysis-grid">
          <section className="panel">
            <div className="eyebrow">{tr("R\u00C9PARTITION DES NOTES")}</div>
            <h2>{tr("Les nuances derri\u00E8re la moyenne")}</h2>
            {stats.isLoading ? (
              <Loading />
            ) : stats.data?.distribution.length &&
              stats.data.distribution.reduce((s, x) => s + x.count, 0) >= 20 ? (
              <>
                <div
                  className="chart"
                  role="img"
                  aria-label={tr(
                    "Histogramme des notes {0}, source distincte des avis écrits",
                    [distributionName],
                  )}
                >
                  <ResponsiveContainer width="100%" height={230}>
                    <BarChart data={stats.data.distribution}>
                      <XAxis dataKey="score" stroke="#969ba7" />
                      <YAxis stroke="#969ba7" allowDecimals={false} />
                      <Tooltip
                        contentStyle={{
                          background: "#191c24",
                          border: "1px solid #343945",
                        }}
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
                <p className="muted">
                  {tr(
                    "{0} notes fournies par {1}, distinctes des avis écrits.",
                    [
                      stats.data.distribution.reduce(
                        (total, row) => total + row.count,
                        0,
                      ),
                      distributionName,
                    ],
                  )}
                </p>
                <details>
                  <summary>
                    {tr("Données du graphique ({0})", [distributionName])}
                  </summary>
                  <ul>
                    {stats.data.distribution.map((x) => (
                      <li key={x.score}>
                        {x.score}/10 : {x.count}
                        {tr("notes") + " "}
                      </li>
                    ))}
                  </ul>
                </details>
              </>
            ) : (
              <p className="muted">
                {tr(
                  "La source ne fournit pas une distribution exploitable d\u2019au moins 20 notes. Une moyenne seule ne permet pas de construire un histogramme.",
                ) + " "}
              </p>
            )}
            {stats.isError && <Notice error>{stats.error.message}</Notice>}
            {stats.data?.warnings?.map((warning) => (
              <Notice key={warning}>{warning}</Notice>
            ))}
          </section>
          <section className="panel">
            <div className="eyebrow">{tr("RÉPARTITION DES AVIS")}</div>
            <h2>
              {sourceCategories
                ? tr("Les recommandations des auteurs")
                : tr("Ce que dit l\u2019\u00E9chantillon")}
            </h2>
            {sentiment?.classified ? (
              <>
                <div
                  className="chart sentiment-chart"
                  role="img"
                  aria-label={
                    sourceCategories
                      ? tr(
                          "Répartition des catégories de recommandation publiées à la source",
                        )
                      : tr(
                          "Répartition des avis positifs, mitigés et négatifs parmi les avis classés",
                        )
                  }
                >
                  <ResponsiveContainer width="100%" height={180}>
                    <PieChart>
                      <Pie
                        isAnimationActive={false}
                        data={rows}
                        dataKey="value"
                        innerRadius={50}
                        outerRadius={75}
                      >
                        {rows.map((_, i) => (
                          <Cell
                            key={i}
                            fill={["#ff6b35", "#e6c36c", "#ee8c88"][i]}
                          />
                        ))}
                      </Pie>
                      <Tooltip contentStyle={{ background: "#191c24" }} />
                    </PieChart>
                  </ResponsiveContainer>
                </div>
                <div className="sentiment-legend">
                  {rows.map((r) => (
                    <span key={r.name}>
                      <i
                        aria-hidden="true"
                        style={{
                          background: ["#ff6b35", "#e6c36c", "#ee8c88"][
                            rows.indexOf(r)
                          ],
                        }}
                      />
                      {r.name} : {r.value} (
                      {((r.value / sentiment.classified) * 100).toFixed(0)} %)
                    </span>
                  ))}
                </div>
                <p className="small muted">
                  {sourceCategories
                    ? tr(
                        "Catégories publiées par les auteurs à la source, sans analyse IA ni déduction à partir de la note.",
                      )
                    : sourceCount > 0 && aiCount > 0
                      ? tr(
                          "Cet échantillon réunit des catégories de la source et des classifications IA. L’origine est indiquée sur chaque avis.",
                        )
                      : summary.data || aiCount > 0
                        ? tr(
                            "Classifications produites par l’IA sur les textes des avis, distinctes des notes du public.",
                          )
                        : tr(
                            "L’origine des catégories est indiquée sur les avis disponibles.",
                          )}
                </p>
              </>
            ) : (
              <p className="muted">
                {tr(
                  "Aucune catégorie d’avis disponible dans cet échantillon. Les catégories de la source ou une analyse IA peuvent alimenter ce graphique ; une note seule ne suffit pas.",
                ) + " "}
              </p>
            )}
            {!!sentiment?.sampleSize && (
              <div className="review-coverage">
                <label htmlFor="review-coverage">
                  {tr("Couverture : {0} avis classés sur {1}", [
                    sentiment.classified,
                    sentiment.sampleSize,
                  ])}
                </label>
                <progress
                  id="review-coverage"
                  max={sentiment.sampleSize}
                  value={sentiment.classified}
                />
                <span>
                  {tr("{0} avis non encore classés", [
                    sentiment.counts.unclassified,
                  ])}
                </span>
              </div>
            )}
            <small>
              {sentiment?.classified || 0} {tr("avis class\u00E9s sur")}{" "}
              {sentiment?.sampleSize || 0}{" "}
              {tr(
                "avis accessibles dans la page analys\u00E9e. R\u00E9sultats limit\u00E9s \u00E0 cet \u00E9chantillon.",
              ) + " "}
            </small>
            {sentiment?.controversy !== null &&
              sentiment?.controversy !== undefined && (
                <p>
                  {tr("Dispersion des avis not\u00E9s :") + " "}
                  {sentiment.controversy.toFixed(0)}
                  /100 ({sentiment.ratedSample}
                  {tr("avis).") + " "}
                </p>
              )}
          </section>
        </div>
        <ReviewActivityChart
          reviews={reviews.data?.items || []}
          loading={reviews.isLoading}
          error={reviews.isError ? reviews.error.message : undefined}
        />
        <AffinityPanel
          key={`${id}:${language}`}
          id={id!}
          enabled={!!config.data?.aiEnabled}
          local={config.data?.aiProvider === "local"}
        />
        <section className="panel ai-panel">
          <div className="ai-heading">
            <div>
              <div className="eyebrow">
                {tr("LECTURE ASSIST\u00C9E PAR IA") + " "}
              </div>
              <h2>{tr("Les avis, mis en perspective.")}</h2>
            </div>
            <button
              className="button"
              disabled={summary.isPending || !config.data?.aiEnabled}
              onClick={() => summary.mutate()}
            >
              {summary.isPending
                ? tr("Analyse en cours\u2026")
                : tr("Analyser les avis")}
            </button>
          </div>
          {!config.data?.aiEnabled && (
            <p className="muted">
              {tr(
                "L\u2019analyse est indisponible sans fournisseur IA configur\u00E9. Les notes, avis et recommandations restent consultables.",
              ) + " "}
            </p>
          )}
          {summary.isError && <Notice error>{summary.error.message}</Notice>}
          {summary.data && (
            <>
              <p className="ai-summary">{summary.data.summary}</p>
              <div className="themes-grid">
                {[
                  { key: "positive", label: tr("Souvent appr\u00E9ci\u00E9") },
                  { key: "negative", label: tr("Souvent critiqu\u00E9") },
                  { key: "themes", label: tr("Th\u00E8mes r\u00E9currents") },
                  {
                    key: "disagreements",
                    label: tr("Points de d\u00E9saccord"),
                  },
                ].map(({ key, label }) => (
                  <div key={key}>
                    <h3>{label}</h3>
                    <ul>
                      {summary.data![key as "positive"].map((finding, i) => (
                        <li key={i}>
                          {finding.text}
                          <div className="evidence">
                            {finding.reviewIds.map((rid) => {
                              const r = summary.data!.reviews.find(
                                (r) => r.id === rid,
                              );
                              return (
                                <a key={rid} href={r?.url || "#review-" + rid}>
                                  [{rid}]
                                </a>
                              );
                            })}
                          </div>
                        </li>
                      ))}
                    </ul>
                  </div>
                ))}
              </div>
              <small>
                {tr("Texte g\u00E9n\u00E9r\u00E9 \u00B7") + " "}
                {summary.data.sampleSize}
                {tr("avis \u00B7")} {summary.data.sources.join(", ")} ·{" "}
                {summary.data.model} · {date(summary.data.analyzedAt)}
              </small>
            </>
          )}
        </section>
        <section className="content-section">
          <SectionHeading
            eyebrow={tr("DES PERSPECTIVES HUMAINES")}
            title={tr("Les avis du public")}
          />
          <div className="section-toolbar">
            <label>
              {tr("Sentiment") + " "}
              <select
                aria-label={tr("Filtrer les avis par sentiment")}
                value={filter}
                onChange={(e) => {
                  setFilter(e.target.value);
                  setPage(1);
                }}
              >
                <option value="all">{tr("Tous les avis")}</option>
                {Object.entries(sentimentNames).map(([k, v]) => (
                  <option key={k} value={k}>
                    {v}
                  </option>
                ))}
              </select>
            </label>
            <label>
              {tr("Trier") + " "}
              <select value={sort} onChange={(e) => setSort(e.target.value)}>
                <option value="recent">{tr("Les plus r\u00E9cents")}</option>
                <option value="highest">{tr("Les mieux not\u00E9s")}</option>
                <option value="lowest">
                  {tr("Les moins bien not\u00E9s")}
                </option>
              </select>
            </label>
          </div>
          {reviews.isLoading ? (
            <Loading />
          ) : reviews.isError ? (
            <Notice error>{reviews.error.message}</Notice>
          ) : displayed.length ? (
            displayed.map((r) => (
              <section
                className="panel review"
                id={"review-" + r.id}
                key={r.id}
              >
                <div className="review-head">
                  <div>
                    <b>{r.author || tr("Auteur non fourni")}</b>
                    <small>
                      {r.provider === "community"
                        ? tr("Communaut\u00E9 AniWorth")
                        : r.provider}{" "}
                      · {date(r.publishedAt)}
                    </small>
                  </div>
                  <span className="review-rating">
                    {r.rating !== null
                      ? `${r.rating}/${r.scale}`
                      : tr("Sans note")}
                  </span>
                </div>
                {r.viewingStatus && (
                  <small>
                    {tr("Visionnage d\u00E9clar\u00E9 :") + " "}
                    {tr(r.viewingStatus)}
                    {tr("\u00B7 non v\u00E9rifi\u00E9") + " "}
                  </small>
                )}
                <p className="review-text" dir="auto">
                  {r.text ||
                    tr(
                      "Texte non disponible avec les autorisations actuelles.",
                    )}
                </p>
                <div className="review-footer">
                  <span>
                    {r.sentimentOrigin === "source"
                      ? tr("Catégorie à la source : {0}", [
                          sourceCategoryLabel(r.sourceLabel || "") ||
                            sentimentNames[r.sentiment],
                        ])
                      : sentimentNames[r.sentiment]}
                    {(r.sentimentOrigin === "ai" ||
                      (!!r.model && r.sentimentOrigin !== "source")) && (
                      <> · {tr("Analyse IA")}</>
                    )}
                    {r.sentimentOrigin !== "source" &&
                    r.confidence !== undefined
                      ? tr(" \u00B7 confiance {0} % \u00B7 {1}", [
                          (r.confidence * 100).toFixed(0),
                          r.model,
                        ])
                      : ""}
                    {r.sentimentOrigin === "ai" && r.sourceLabel && (
                      <>
                        {" "}
                        ·{" "}
                        {tr("Catégorie d’origine : {0}", [
                          sourceCategoryLabel(r.sourceLabel),
                        ])}
                      </>
                    )}
                  </span>
                  {r.url && (
                    <a
                      className="text-link"
                      href={r.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      {tr("Lire \u00E0 la source") + " "}
                    </a>
                  )}
                  {r.provider === "community" && me.data && (
                    <Report id={r.id} />
                  )}
                </div>
                <small>
                  {tr("Collect\u00E9 le") + " "}
                  {date(r.collectedAt)}
                </small>
              </section>
            ))
          ) : (
            <Notice>
              {tr(
                "Aucun avis accessible pour cette s\u00E9lection. Aucun texte n\u2019est collect\u00E9 depuis les pages web des fournisseurs.",
              ) + " "}
            </Notice>
          )}
          <p className="small muted">
            {tr(reviews.data?.coverage || "")}
            {tr(
              "Filtres et tri sur la page reçue. Les catégories de la source et les analyses IA sont identifiées séparément sur chaque avis.",
            ) + " "}
          </p>
          {reviews.data?.warnings.map((w) => (
            <Notice key={w}>{w}</Notice>
          ))}
          <Pager
            page={page}
            next={reviews.data?.hasNextPage || false}
            onChange={setPage}
          />
          {me.data && <ReviewEditor animeId={id} />}
        </section>
        <section className="content-section">
          <SectionHeading
            eyebrow={tr("PROLONGEZ L\u2019EXPLORATION")}
            title={tr("Dans le m\u00EAme esprit")}
          />
          {recommendations.isLoading ? (
            <Loading cards />
          ) : recommendations.isError ? (
            <Notice error>{recommendations.error.message}</Notice>
          ) : recommendations.data?.items.length ? (
            <>
              <p className="small muted">
                {tr(recommendations.data.items[0].reason)}
              </p>
              <AnimeGrid
                items={recommendations.data.items.map((x) => x.anime)}
              />
            </>
          ) : (
            <Notice>
              {tr(
                "Aucune recommandation fournie par la source pour ce titre.",
              ) + " "}
            </Notice>
          )}
        </section>
      </div>
    </article>
  );
}
