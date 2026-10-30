import { ExternalLink } from "lucide-react";
import {
  evaluationCriterionLabel,
  type AnimeEvaluation,
  type CriterionKey,
} from "../shared/evaluation";

function criterion(evaluation: AnimeEvaluation, key: CriterionKey) {
  return evaluation.criteria.find((row) => row.key === key)!;
}

function ThemeList({
  title,
  keys,
  evaluation,
  tone,
}: {
  title: string;
  keys: CriterionKey[];
  evaluation: AnimeEvaluation;
  tone: "positive" | "negative" | "mixed";
}) {
  return (
    <section className={`evidence-theme evidence-theme-${tone}`}>
      <h3>{title}</h3>
      {keys.length ? (
        <ul>
          {keys.slice(0, 3).map((key) => {
            const row = criterion(evaluation, key);
            const copy =
              tone === "positive"
                ? `${row.positive}/${row.evidenceCount} positive`
                : tone === "negative"
                  ? `${row.negative}/${row.evidenceCount} critical`
                  : `${row.positive} positive · ${row.negative} critical`;
            const total = row.positive + row.mixed + row.negative;
            return (
              <li key={key}>
                <strong>{row.shortLabel}</strong>
                <span>{copy}</span>
                {total > 0 && (
                  <div
                    className="review-sentiment-bar"
                    role="img"
                    aria-label={`${row.label}: ${row.positive} positive, ${row.mixed} mixed, ${row.negative} critical reviews`}
                  >
                    <span
                      className="sentiment-positive"
                      style={{ width: `${(row.positive / total) * 100}%` }}
                    />
                    <span
                      className="sentiment-mixed"
                      style={{ width: `${(row.mixed / total) * 100}%` }}
                    />
                    <span
                      className="sentiment-negative"
                      style={{ width: `${(row.negative / total) * 100}%` }}
                    />
                  </div>
                )}
              </li>
            );
          })}
        </ul>
      ) : (
        <p>No supported theme yet.</p>
      )}
    </section>
  );
}

export function ReviewEvidence({
  evaluation,
}: {
  evaluation: AnimeEvaluation;
}) {
  const priority = [
    ...evaluation.strengths,
    ...evaluation.criticisms,
    ...evaluation.disagreements,
  ];
  const seen = new Set<string>();
  const excerpts = priority
    .flatMap((key) =>
      criterion(evaluation, key).evidence.map((evidence) => ({
        ...evidence,
        criterion: evaluationCriterionLabel(key),
      })),
    )
    .filter((evidence) => {
      if (seen.has(evidence.reviewId)) return false;
      seen.add(evidence.reviewId);
      return true;
    })
    .slice(0, 4);

  return (
    <section
      id="evidence-section"
      className="detail-section evidence-section"
      aria-labelledby="evidence-title"
    >
      <div className="detail-section-heading">
        <div>
          <span className="detail-eyebrow">The short version</span>
          <h2 id="evidence-title">Watch it for. Think twice for.</h2>
        </div>
        <span className="detail-data-chip">
          {evaluation.usableReviews} usable reviews
        </span>
      </div>

      {evaluation.availability === "unavailable" ? (
        <div className="detail-empty-state" role="status">
          <strong>Review evidence is temporarily unavailable</strong>
        </div>
      ) : (
        <>
          <div className="evidence-themes">
            <ThemeList
              title="Why watch"
              keys={evaluation.strengths}
              evaluation={evaluation}
              tone="positive"
            />
            <ThemeList
              title="Why skip"
              keys={evaluation.criticisms}
              evaluation={evaluation}
              tone="negative"
            />
            <ThemeList
              title="Where taste divides"
              keys={evaluation.disagreements}
              evaluation={evaluation}
              tone="mixed"
            />
          </div>
          <ul className="review-chart-legend" aria-label="Review chart legend">
            <li>
              <span className="sentiment-positive" aria-hidden="true" />
              Positive
            </li>
            <li>
              <span className="sentiment-mixed" aria-hidden="true" />
              Mixed
            </li>
            <li>
              <span className="sentiment-negative" aria-hidden="true" />
              Critical
            </li>
          </ul>

          {excerpts.length > 0 && (
            <details className="detail-disclosure evidence-excerpts">
              <summary>See the reviews ({excerpts.length})</summary>
              <div className="evidence-excerpt-grid">
                {excerpts.map((evidence) => (
                  <figure key={`${evidence.reviewId}:${evidence.criterion}`}>
                    <blockquote>“{evidence.excerpt}”</blockquote>
                    <figcaption>
                      <span>
                        {evidence.criterion} · {evidence.polarity}
                      </span>
                      {evidence.url && (
                        <a
                          href={evidence.url}
                          target="_blank"
                          rel="noopener noreferrer"
                        >
                          Read source
                          <ExternalLink size={14} aria-hidden="true" />
                        </a>
                      )}
                    </figcaption>
                  </figure>
                ))}
              </div>
            </details>
          )}
        </>
      )}

      <details className="detail-disclosure evaluation-method">
        <summary>How AniWorth calculates these scores</summary>
        <p>{evaluation.methodology}</p>
        <p>
          Bars count positive, mixed and critical mentions in this review
          sample, not the whole audience.
        </p>
        <p>
          {evaluation.usableReviews} usable review
          {evaluation.usableReviews === 1 ? "" : "s"} analyzed.{" "}
          {evaluation.excludedReviews} duplicate, short or spoiler marked review
          {evaluation.excludedReviews === 1 ? " was" : "s were"} excluded.
        </p>
      </details>
    </section>
  );
}
