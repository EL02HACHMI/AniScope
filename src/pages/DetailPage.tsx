import { useEffect, useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ChevronDown, MessageSquare, SlidersHorizontal } from "lucide-react";
import { api, useAPI, type Config } from "../api";
import { tr, useLocale } from "../i18n";
import { AnimeCard, Loading, Notice, Pager, ReviewSkeleton } from "../components";
import { EditorialAnalysis } from "../EditorialAnalysis";
import { CommunityAnalysis } from "../CommunityAnalysis";
import { DynamicThemeProvider } from "../DynamicThemeProvider";
import type { CommunityAnalysisResponse } from "../shared/community-analysis";
import { AnimeHero } from "../detail/AnimeHero";
import { AudienceCharts, type AudienceStats } from "../detail/AudienceCharts";
import { ReviewCard } from "../detail/ReviewCard";
import { WatchOptions } from "../detail/WatchOptions";
import { PassportActions } from "../passport/PassportActions";
import { number, source as sourceLabel } from "../detail/format";
import type { Anime, Review, ProviderStatus } from "../shared/types";
import type { LocalizedContent } from "../shared/localization";
import { balancedReviews } from "../shared/review-filter";
import "../detail/detail.css";

type ReviewPage = { items: Review[]; hasNextPage: boolean; warnings: string[] };

const detailSections = [
  ["overview", "Verdict"],
  ["watch", "Où regarder"],
  ["community-consensus", "Community consensus"],
  ["editorial", "Analyse"],
  ["charts", "Chiffres du public"],
  ["opinions", "Avis"],
  ["similar", "Anime similaires"],
] as const;

export default function DetailPage() {
  const language = useLocale();
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const [page, setPage] = useState(1);
  const [filter, setFilter] = useState("all");
  const [sourceFilter, setSourceFilter] = useState("all");
  const [sort, setSort] = useState("recent");
  const [reviewLimit, setReviewLimit] = useState(6);
  const [showReviews, setShowReviews] = useState(true);
  const [activeSection, setActiveSection] = useState("overview");
  const anime = useAPI<Anime & { warnings: string[] }>(`/anime/${id}`);
  useEffect(() => {
    if (anime.data?.publicPath && decodeURIComponent(anime.data.publicPath) !== `/anime/${id}`)
      navigate(anime.data.publicPath, { replace: true });
  }, [anime.data?.publicPath, id, navigate]);
  useEffect(() => {
    setReviewLimit(6);
  }, [id, page, filter, sourceFilter]);
  useEffect(() => {
    setPage(1);
    setFilter("all");
    setSourceFilter("all");
    setSort("recent");
  }, [id]);
  // Highlight the section currently in view inside the sticky navigation.
  useEffect(() => {
    if (!anime.data) return;
    const targets = detailSections
      .map(([anchor]) => document.getElementById(anchor))
      .filter((node): node is HTMLElement => !!node);
    if (!targets.length) return;
    const observer = new IntersectionObserver(
      (entries) => {
        const visible = entries
          .filter((entry) => entry.isIntersecting)
          .sort(
            (left, right) => left.boundingClientRect.top - right.boundingClientRect.top,
          );
        if (visible[0]) setActiveSection(visible[0].target.id);
      },
      { rootMargin: "-25% 0px -60% 0px", threshold: 0 },
    );
    targets.forEach((target) => observer.observe(target));
    return () => observer.disconnect();
  }, [anime.data, showReviews]);
  const config = useAPI<Config>("/config");
  const providerStatus = useAPI<{
    providers: ProviderStatus[];
    community: { enabled: boolean };
  }>("/providers/status");
  const reviews = useAPI<ReviewPage>(
    `/anime/${id}/reviews?page=${page}&sentiment=all&sort=${sort}&source=${sourceFilter}`,
    !!anime.data && showReviews,
  );
  // The headline verdict always describes page one, independently of reader filters.
  const verdictReviews = useAPI<ReviewPage>(
    `/anime/${id}/reviews?page=1&sentiment=all&sort=recent`,
    !!anime.data,
  );
  const stats = useAPI<AudienceStats>(`/anime/${id}/statistics`, !!anime.data);
  const communityPath = `/anime/${id}/community-analysis`;
  const community = useQuery({
    queryKey: [communityPath],
    queryFn: ({ signal }) => api<CommunityAnalysisResponse>(communityPath, { signal }),
    enabled: !!anime.data,
    staleTime: 5 * 60000,
    retry: false,
  });
  const communityReport = community.data?.status === "ready" ? community.data.report : null;
  const recommendations = useAPI<{
    items: { anime: Anime; reason: string }[];
    warnings?: string[];
  }>(`/anime/${id}/recommendations`, !!anime.data);
  const translated = useAPI<LocalizedContent>(
    `/anime/${id}/localization?page=${page}`,
    showReviews &&
      !!anime.data &&
      !!reviews.data &&
      (language !== "en" || !!config.data?.translationEnabled),
  );
  useEffect(() => {
    if (!anime.data) return;
    const title = communityReport?.seo.title || tr("{0} : avis, notes et anime similaires — AniWorth", [
      translated.data?.status === "translated"
        ? translated.data.title
        : anime.data.title,
    ]);
    document.title = title;
    const description = communityReport?.seo.description || tr(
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
    document
      .querySelector('meta[property="og:type"]')
      ?.setAttribute("content", "article");
    if (anime.data.poster)
      document
        .querySelector('meta[property="og:image"]')
        ?.setAttribute("content", anime.data.poster);
    document
      .querySelector('meta[name="twitter:title"]')
      ?.setAttribute("content", title);
    document
      .querySelector('meta[name="twitter:description"]')
      ?.setAttribute("content", description);
    if (anime.data.poster)
      document
        .querySelector('meta[name="twitter:image"]')
        ?.setAttribute("content", anime.data.poster);
  }, [anime.data, translated.data, language, communityReport]);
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
  const names = {
    positive: tr("Recommandés"),
    mixed: tr("Avis partagés"),
    negative: tr("Non recommandés"),
  };
  const reviewSources = [
    ...new Set([
      ...(providerStatus.data?.providers || [])
        .filter((provider) => provider.enabled && provider.capabilities.includes("reviews"))
        .map((provider) => provider.name),
      ...(verdictReviews.data?.items || []).map((review) => review.provider),
      ...(providerStatus.data?.community.enabled ? ["community"] : []),
    ]),
  ];
  const displayed = (reviews.data?.items || []).filter(
    (review) => filter === "all" || review.sentiment === filter,
  );
  const audience = (
    <AudienceCharts
      stats={stats.data}
      scores={a.scores}
      loading={stats.isLoading}
      error={stats.error?.message}
    />
  );
  return (
    <DynamicThemeProvider anime={a}>
      {({ themeStyle }) => <article className="anime-page cinema-page" style={themeStyle}>
      <AnimeHero
        key={id}
        anime={a}
        localized={translated.data}
        translating={translated.isFetching}
        language={language}
        reviews={
          verdictReviews.data
            ? balancedReviews(verdictReviews.data.items)
            : undefined
        }
      />
      <div className="container detail-content">
        <nav className="detail-nav" aria-label={tr("Sur cette fiche")}>
          {detailSections.map(([anchor, label]) => (
            <a
              key={anchor}
              href={`#${anchor}`}
              className={activeSection === anchor ? "active" : undefined}
              aria-current={activeSection === anchor ? "true" : undefined}
            >
              {tr(label)}
            </a>
          ))}
        </nav>
        {a.warnings?.map((warning) => (
          <Notice key={warning}>{warning}</Notice>
        ))}
        {translated.isError && (
          <Notice>
            {tr(
              "La traduction est momentanément indisponible. Le texte original reste accessible.",
            )}
          </Notice>
        )}
        <WatchOptions
          anime={a}
          title={
            translated.data?.status === "translated"
              ? translated.data.title
              : a.title
          }
        />
        <PassportActions anime={a} />
        <CommunityAnalysis
          report={communityReport}
          loading={community.isLoading}
          error={community.isError}
          onRetry={() => { void community.refetch(); }}
        />
        <EditorialAnalysis
          key={`editorial:${id}:${language}`}
          id={id}
          enabled={!!config.data?.aiEnabled}
          local={config.data?.aiProvider === "local"}
          audience={audience}
        />
        <section
          id="opinions"
          className="detail-section human-reviews"
          aria-labelledby="reviews-title"
        >
          <div className="section-heading">
            <div>
              <div className="eyebrow">{tr("DES PERSPECTIVES HUMAINES")}</div>
              <h2 id="reviews-title">{tr("Les avis du public")}</h2>
            </div>
          </div>
          {!showReviews ? (
            <button
              type="button"
              className="button secondary reviews-toggle"
              onClick={() => setShowReviews(true)}
            >
              <MessageSquare size={16} aria-hidden="true" />
              {tr("Lire les avis du public")}
            </button>
          ) : (
            <>
          <div className="review-tools">
            <div className="review-count">
              <MessageSquare size={17} aria-hidden="true" />
              <span>
                {reviews.isLoading
                  ? tr("Chargement")
                  : tr("{0} avis sur cette page", [
                      number(reviews.data?.items.length || 0, 0),
                    ])}
              </span>
            </div>
            <div className="section-toolbar">
              <SlidersHorizontal size={15} aria-hidden="true" />
              <label>
                {tr("Review source")}
                <select
                  aria-label={tr("Filter reviews by source")}
                  value={sourceFilter}
                  onChange={(event) => {
                    setPage(1);
                    setSourceFilter(event.target.value);
                  }}
                >
                  <option value="all">{tr("All sources")}</option>
                  {reviewSources.map((provider) => (
                    <option value={provider} key={provider}>
                      {sourceLabel(provider)}
                    </option>
                  ))}
                </select>
              </label>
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
                  aria-label={tr("Trier les avis")}
                  value={sort}
                  onChange={(event) => setSort(event.target.value)}
                >
                  <option value="recent">{tr("Les plus récents")}</option>
                  <option value="highest">{tr("Les mieux notés")}</option>
                  <option value="lowest">{tr("Les moins bien notés")}</option>
                </select>
              </label>
              <button
                type="button"
                className="button ghost reviews-collapse"
                onClick={() => setShowReviews(false)}
              >
                <ChevronDown size={15} aria-hidden="true" className="rotate-180" />
                {tr("Masquer les avis")}
              </button>
            </div>
          </div>
          {reviews.isLoading ? (
            <ReviewSkeleton />
          ) : reviews.isError ? (
            <Notice error>{reviews.error.message}</Notice>
          ) : displayed.length ? (
            <div className="reviews-grid">
              {displayed.slice(0, reviewLimit).map((review) => (
                <ReviewCard
                  key={`${review.id}:${language}`}
                  review={review}
                  translation={
                    localized
                      ? translated.data?.reviews.find(
                          (row) => row.id === review.id,
                        )?.text
                      : undefined
                  }
                />
              ))}
            </div>
          ) : (
            <Notice>{tr("Aucun avis pour ce filtre sur cette page.")}</Notice>
          )}
          {displayed.length > reviewLimit && (
            <button
              className="button secondary more-reviews"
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
          {reviews.data?.warnings?.map((warning) => (
            <Notice key={warning}>{warning}</Notice>
          ))}
            </>
          )}
        </section>
        <section id="similar" className="detail-section similar-section">
          <div className="section-heading">
            <div>
              <div className="eyebrow">{tr("POUR PROLONGER L’EXPÉRIENCE")}</div>
              <h2>{tr("Anime similaires")}</h2>
            </div>
          </div>
          {recommendations.isLoading ? (
            <Loading cards />
          ) : recommendations.isError ? (
            <Notice error>{recommendations.error.message}</Notice>
          ) : recommendations.data?.items.length ? (
            <>
              <div className="similar-grid">
                {recommendations.data.items.map((row) => (
                  <div className="similar-pick" key={row.anime.id}>
                    <AnimeCard anime={row.anime} />
                    {row.reason && (
                      <p className="similar-reason">{tr(row.reason)}</p>
                    )}
                  </div>
                ))}
              </div>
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
          {recommendations.data?.warnings?.map((warning) => (
            <Notice key={warning}>{warning}</Notice>
          ))}
        </section>
      </div>
      </article>}
    </DynamicThemeProvider>
  );
}
