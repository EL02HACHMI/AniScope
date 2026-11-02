import { useEffect, useMemo } from "react";
import { useQuery } from "@tanstack/react-query";
import { Link, useNavigate, useParams } from "react-router-dom";
import { ApiError, api, useAPI } from "../api";
import { Notice } from "../components";
import { AnimeDetailHero } from "../detail/AnimeDetailHero";
import { EvaluationCriteria } from "../detail/EvaluationCriteria";
import { EvaluationStatement } from "../detail/EvaluationStatement";
import { RelatedAnime } from "../detail/RelatedAnime";
import { ReviewEvidence } from "../detail/ReviewEvidence";
import { WatchInformation } from "../detail/WatchInformation";
import { WorthScorePanel } from "../detail/WorthScorePanel";
import { TimeInvestment } from "../detail/TimeInvestment";
import { QuickAnswers } from "../detail/QuickAnswers";
import { DetailLoader } from "../detail/DetailLoader";
import { DetailRail } from "../detail/DetailRail";
import { PersonalFitPrompt } from "../detail/PersonalFitPrompt";
import { usePassport } from "../passport/passport-store";
import { loadStoredProfile } from "../personal/connect";
import {
  analyzeAnimeEvaluation,
  type AnimeEvaluation,
} from "../shared/evaluation";
import type { Anime } from "../shared/types";
import type { DecisionSignals } from "../shared/decision-signals";
import {
  calculateWorthScore,
  personalFitFromPassport,
  personalizeWorthScore,
  type WorthScore,
} from "../shared/worth-score";
import "../detail/detail.css";

type PublicAnime = Anime & { warnings?: string[] };
type Recommendations = {
  items: Array<{ anime: Anime; reason: string }>;
  warnings?: string[];
};
type EvaluationResponse = AnimeEvaluation & {
  worth?: WorthScore;
  decision?: DecisionSignals;
  episodeBreakdown?: Anime["episodeBreakdown"];
};

const unavailableEvaluation = analyzeAnimeEvaluation([], {
  sourceFailed: true,
});

function setMeta(attribute: "name" | "property", key: string, content: string) {
  const selector = `meta[${attribute}="${key}"]`;
  let node = document.querySelector<HTMLMetaElement>(selector);
  if (!node) {
    node = document.createElement("meta");
    node.setAttribute(attribute, key);
    document.head.append(node);
  }
  node.setAttribute("content", content);
}

function DetailLoading() {
  return (
    <div className="anime-detail-page detail-loading">
      <DetailLoader phase="catalogue" />
    </div>
  );
}

export default function DetailPage() {
  const { id = "" } = useParams();
  const navigate = useNavigate();
  const passport = usePassport();
  const encodedId = encodeURIComponent(id);
  const anime = useAPI<PublicAnime>(`/anime/${encodedId}`, !!id);
  const evaluationPath = `/anime/${encodedId}/evaluation`;
  const evaluation = useQuery({
    queryKey: [evaluationPath],
    queryFn: ({ signal }) =>
      api<EvaluationResponse>(evaluationPath, { signal }),
    enabled: !!anime.data,
    staleTime: 30 * 60000,
    retry: (count, error) =>
      error instanceof ApiError && error.status >= 500 && count < 1,
  });
  const recommendations = useAPI<Recommendations>(
    `/anime/${encodedId}/recommendations`,
    !!anime.data,
  );
  const displayedEvaluation = evaluation.data || unavailableEvaluation;
  const displayedAnime = useMemo(
    () =>
      anime.data
        ? {
            ...anime.data,
            episodeBreakdown:
              anime.data.episodeBreakdown ??
              evaluation.data?.episodeBreakdown ??
              null,
          }
        : null,
    [anime.data, evaluation.data?.episodeBreakdown],
  );
  const personalFit = useMemo(() => {
    if (!anime.data) return null;
    const imported = loadStoredProfile()?.entries.map((entry) => ({
      genres: entry.genres,
      rating: entry.score,
    }));
    return personalFitFromPassport(anime.data, passport, undefined, undefined, imported);
  }, [anime.data, passport]);
  const worth = useMemo(() => {
    if (!anime.data) return null;
    const serverWorth = evaluation.data?.worth;
    if (serverWorth) return personalizeWorthScore(serverWorth, personalFit);
    return calculateWorthScore(anime.data, displayedEvaluation, {
      personalFit,
    });
  }, [anime.data, displayedEvaluation, evaluation.data?.worth, personalFit]);

  useEffect(() => {
    if (!anime.data?.publicPath) return;
    try {
      const current = decodeURIComponent(`/anime/${id}`);
      if (decodeURIComponent(anime.data.publicPath) !== current)
        navigate(anime.data.publicPath, { replace: true });
    } catch {
      navigate(anime.data.publicPath, { replace: true });
    }
  }, [anime.data?.publicPath, id, navigate]);

  useEffect(() => {
    if (!anime.data) return;
    const canonicalPath = anime.data.publicPath || `/anime/${id}`;
    const title =
      worth?.score != null
        ? `Is ${anime.data.title} worth watching? ${worth.verdict.label} (${Math.round(worth.score)}/100) | AniWorth`
        : `Is ${anime.data.title} worth watching? | AniWorth`;
    const verdict = worth?.verdict || evaluation.data?.verdict;
    const description = verdict
      ? `${verdict.label}. ${verdict.explanation}`.slice(0, 155)
      : `Is ${anime.data.title} worth watching? Explore its verified information and review-grounded AniWorth evaluation.`.slice(
          0,
          155,
        );
    document.title = title;
    setMeta("name", "description", description);
    setMeta("property", "og:title", title);
    setMeta("property", "og:description", description);
    setMeta("property", "og:type", "article");
    setMeta(
      "property",
      "og:url",
      new URL(canonicalPath, window.location.origin).href,
    );
    setMeta("name", "twitter:title", title);
    setMeta("name", "twitter:description", description);
    if (anime.data.poster) {
      setMeta("property", "og:image", anime.data.poster);
      setMeta("name", "twitter:image", anime.data.poster);
    }
    let canonical = document.querySelector<HTMLLinkElement>(
      'link[rel="canonical"]',
    );
    if (!canonical) {
      canonical = document.createElement("link");
      canonical.rel = "canonical";
      document.head.append(canonical);
    }
    canonical.href = new URL(canonicalPath, window.location.origin).href;
  }, [anime.data, evaluation.data, id, worth]);

  const recommendationItems = useMemo(
    () => recommendations.data?.items || [],
    [recommendations.data?.items],
  );

  if (anime.isLoading) return <DetailLoading />;
  if (!anime.data || !displayedAnime)
    return (
      <div className="anime-detail-page detail-error-page">
        <div className="detail-container">
          <Notice error>
            <strong>Anime unavailable</strong>
            <p>
              {anime.error instanceof Error
                ? anime.error.message
                : "AniWorth could not retrieve verified information for this title."}
            </p>
          </Notice>
          <Link className="button" to="/discover">
            Explore other anime
          </Link>
        </div>
      </div>
    );

  return (
    <article className="anime-detail-page">
      <AnimeDetailHero
        anime={anime.data}
        evaluation={evaluation.data}
        worth={worth || undefined}
        evaluationLoading={evaluation.isLoading}
      />
      <div className="detail-container detail-main">
        {evaluation.isError && (
          <div className="detail-inline-warning" role="status">
            Review analysis is temporarily unavailable. Unsupported scores
            remain blank.
          </div>
        )}
        <div className="detail-body">
          <aside className="detail-rail">
            <DetailRail
              hasRelated={recommendations.isLoading || recommendationItems.length > 0}
            />
          </aside>
          <div className="detail-sections">
            <PersonalFitPrompt />
            {evaluation.isLoading ? (
              <div
                id="worth-score-section"
                className="detail-chart-loading"
                aria-busy="true"
              >
                <div
                  className="detail-chart-loading-preview"
                  aria-hidden="true"
                >
                  <div>
                    {Array.from({ length: 5 }, (_, index) => (
                      <span key={index} />
                    ))}
                  </div>
                  <div>
                    {Array.from({ length: 3 }, (_, index) => (
                      <span key={index} />
                    ))}
                  </div>
                </div>
                <DetailLoader
                  phase="evaluation"
                  layout="panel"
                  announce={false}
                />
              </div>
            ) : (
              worth && <WorthScorePanel worth={worth} />
            )}
            <TimeInvestment
              anime={displayedAnime}
              evaluation={displayedEvaluation}
              decision={evaluation.data?.decision}
              worth={worth || undefined}
            />
            <QuickAnswers
              anime={anime.data}
              evaluation={displayedEvaluation}
              decision={evaluation.data?.decision}
              worth={worth || undefined}
            />
            {!evaluation.isLoading && (
              <>
                <ReviewEvidence evaluation={displayedEvaluation} />
                <EvaluationCriteria
                  evaluation={displayedEvaluation}
                  anime={anime.data}
                />
              </>
            )}
            <EvaluationStatement />
            <WatchInformation anime={anime.data} />
            <RelatedAnime
              items={recommendationItems}
              loading={recommendations.isLoading}
              verdict={worth?.verdict.kind}
              currentSlug={
                anime.data?.publicPath?.replace(/^\/anime\//, "") || null
              }
            />
          </div>
        </div>
      </div>
    </article>
  );
}
