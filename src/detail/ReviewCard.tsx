import { useState } from "react";
import { ChevronDown, ArrowUpRight } from "lucide-react";
import { tr } from "../i18n";
import { category, date, number, source } from "./format";
import type { Review } from "../shared/types";
export function ReviewCard({
  review,
  translation,
}: {
  review: Review;
  translation?: string;
}) {
  const [expanded, setExpanded] = useState(false);
  const text = translation || review.text;
  const long = !!text && text.length > 360;
  const preview =
    long && !expanded ? text.slice(0, 360).replace(/\s+\S*$/, "") + "…" : text;
  const excerpt = review.textTruncated ?? /…$/.test(review.text || "");
  return (
    <article className="review panel" id={"review-" + review.id}>
      <div className="review-head">
        <div className="review-author">
          <span className="review-monogram" aria-hidden="true">
            {review.author?.slice(0, 1) || "—"}
          </span>
          <div>
            <b dir="auto">{review.author || tr("Auteur non fourni")}</b>
            <small>
              <bdi>{source(review.provider)}</bdi> · {date(review.publishedAt)}
            </small>
          </div>
        </div>
        <span className="review-rating">
          {review.rating != null ? (
            <>
              <strong>{number(review.rating)}</strong>
              <span>/{number(review.scale, 0)}</span>
            </>
          ) : (
            tr("Sans note")
          )}
        </span>
      </div>
      <div className="review-category">
        <span className={`sentiment-label ${review.sentiment}`}>
          <i aria-hidden="true" />
          {category(review.sentiment)}
        </span>
        <small>
          {review.sentimentOrigin === "source"
            ? tr("Recommandation de l’auteur")
            : review.sentimentOrigin === "ai"
              ? tr("Interprétation IA")
              : tr("Catégorie non fournie")}
        </small>
      </div>
      <div className="review-reading">
        <p className="review-text" dir="auto">
          {preview ||
            tr("Texte non disponible avec les autorisations actuelles.")}
        </p>
      </div>
      {long && (
        <button
          className="review-expand"
          type="button"
          aria-expanded={expanded}
          onClick={() => setExpanded(!expanded)}
        >
          {tr(expanded ? "Réduire l’avis" : "Développer l’extrait")}
          <ChevronDown size={14} aria-hidden="true" />
        </button>
      )}
      {translation && (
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
        <small>
          {tr(
            excerpt
              ? "Extrait fourni par la source · texte intégral sur le site d’origine"
              : "Texte reçu de la source",
          )}
        </small>
        {review.url && (
          <a href={review.url} target="_blank" rel="noreferrer">
            {tr("Lire à la source")}
            <ArrowUpRight size={13} aria-hidden="true" />
          </a>
        )}
      </div>
    </article>
  );
}
