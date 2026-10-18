import { useState } from "react";
import { useQuery } from "@tanstack/react-query";
import { ChevronDown } from "lucide-react";
import { api } from "../api";
import { tr } from "../i18n";
import { number, source } from "./format";
import type {
  WatchGuideArgument,
  WatchGuideResult,
} from "../shared/watch-guide";
import type { AnimeVerdict } from "../shared/verdict";

export function WatchGuide({
  id,
  language,
  verdict,
}: {
  id: string;
  language: string;
  verdict: AnimeVerdict;
}) {
  const [expanded, setExpanded] = useState(false);
  const guide = useQuery({
    queryKey: ["watch-guide", id, language],
    queryFn: async ({ signal }) => {
      const value = await api<WatchGuideResult>(`/anime/${id}/watch-guide`, {
        method: "POST",
        body: JSON.stringify({ language, hideSpoilers: true }),
        signal,
      });
      if (
        !value.verdict ||
        !Array.isArray(value.watch) ||
        !Array.isArray(value.cautions) ||
        !Array.isArray(value.sources)
      )
        throw new Error("Invalid audience explanation");
      return value;
    },
    staleTime: 30 * 60000,
    retry: false,
    refetchOnWindowFocus: false,
    refetchOnReconnect: false,
    enabled: expanded,
  });
  const result = guide.data;
  const current = result?.verdict || verdict;
  function argument(point: WatchGuideArgument) {
    const links = point.reviewIds
      .map((id) => result?.sources.find((r) => r.id === id))
      .filter((r) => r?.url);
    return (
      <li key={point.text}>
        <p>{tr(point.text)}</p>
        {links.length > 0 && (
          <details className="watch-guide-evidence">
            <summary>{tr("Sources")}</summary>
            <div>
              {links.map((r, index) => (
                <a key={r!.id} href={r!.url!} target="_blank" rel="noreferrer">
                  {source(r!.provider)} · {index + 1}
                </a>
              ))}
            </div>
            <small>
              {tr(
                "Original reviews may contain spoilers. Links open the source website.",
              )}
            </small>
          </details>
        )}
      </li>
    );
  }
  return (
    <section
      id="verdict"
      className={`verdict-card verdict-${current.kind}${expanded ? " verdict-expanded" : ""}`}
      aria-labelledby="verdict-title"
      aria-busy={expanded && guide.isPending}
    >
      <div className="verdict-card-heading">
        <div>
          <div className="eyebrow">{tr("Verdict AniWorth")} · {tr("Sans spoiler")}</div>
          <h2 id="verdict-title">
            {current.icon} {tr(current.title)}
          </h2>
        </div>
        <button
          type="button"
          className="verdict-toggle"
          aria-expanded={expanded}
          aria-controls="verdict-details"
          onClick={() => setExpanded((open) => !open)}
        >
          {expanded ? tr("Masquer les détails") : tr("Voir les détails")}
          <ChevronDown
            size={16}
            aria-hidden="true"
            className={expanded ? "verdict-toggle-icon open" : "verdict-toggle-icon"}
          />
        </button>
      </div>
      <div className="verdict-facts">
        {current.score !== null && <span>{number(current.score)}/10</span>}
        {current.votes !== null && (
          <span>
            {number(current.votes, 0)} {tr("votes")}
          </span>
        )}
        {current.confidence !== null && (
          <span>
            {number(current.confidence * 100, 0)}% {tr("d’avis positifs")}
          </span>
        )}
      </div>
      <div
        id="verdict-details"
        className={`collapsible${expanded ? " open" : ""}`}
        aria-hidden={!expanded}
      >
        <div className="collapsible-inner">
          {guide.isPending ? (
            <p role="status">{tr("Lecture des avis du public…")}</p>
          ) : result?.summary ? (
            <p className="watch-guide-summary">{tr(result.summary.text)}</p>
          ) : (
            <p>
              {guide.isError
                ? tr(
                    "L’explication du public est temporairement indisponible.",
                  )
                : tr(
                    "Les extraits disponibles ne fournissent pas encore de raisons assez précises.",
                  )}
            </p>
          )}
          {result && (
            <>
              {(result.watch.length > 0 || result.cautions.length > 0) && (
                <div className="watch-guide-reasons">
                  {result.watch.length > 0 && (
                    <div>
                      <h3>{tr("Points forts")}</h3>
                      <ul>{result.watch.map(argument)}</ul>
                    </div>
                  )}
                  {result.cautions.length > 0 && (
                    <div>
                      <h3>{tr("Points faibles")}</h3>
                      <ul>{result.cautions.map(argument)}</ul>
                    </div>
                  )}
                </div>
              )}
              {result.fit && (
                <p className="watch-guide-fit">
                  <strong>{tr("À regarder si…")}</strong> {tr(result.fit.text)}
                </p>
              )}
              <p className="watch-guide-scope small muted">
                {tr("Basé sur un échantillon de {0} avis.", [
                  number(result.sampleSize, 0),
                ])}
              </p>
              <details className="watch-guide-method">
                <summary>{tr("Méthodologie")}</summary>
                <p>
                  {result.mode === "generated"
                    ? tr(
                        "Synthèse IA des textes d’avis cités. Les opinions sont attribuées à cet échantillon.",
                      )
                    : result.mode === "insufficient"
                      ? tr(
                          "Trop peu d’avis exploitables pour une recommandation fiable. Seuls les thèmes confirmés sont affichés.",
                        )
                      : tr(
                          "Analyse automatique des thèmes d’avis, sans IA générative.",
                        )}
                </p>
                {result.aiUnavailable && (
                  <p>
                    {tr(
                      "La rédaction IA est temporairement indisponible ; l’explication ci-dessus s’appuie sur les thèmes des avis.",
                    )}
                  </p>
                )}
                <small>
                  {result.model} ·{" "}
                  {new Date(result.analyzedAt).toLocaleString("en-GB")}
                </small>
              </details>
            </>
          )}
          {current.warning && (
            <p className="verdict-warning">{tr(current.warning)}</p>
          )}
        </div>
      </div>
    </section>
  );
}
