import type { AnimeEvaluation } from "../shared/evaluation";
import type { Anime } from "../shared/types";
import { DetailArtwork, ScoreBar } from "./Infographics";

export function EvaluationCriteria({
  evaluation,
  anime,
}: {
  evaluation: AnimeEvaluation;
  anime: Anime;
}) {
  const supported = evaluation.criteria.filter(
    (criterion) => criterion.score !== null,
  );
  const strongest = supported.slice().sort((a, b) => b.score! - a.score!)[0];

  return (
    <section
      id="criteria-section"
      className="detail-section criteria-section"
      aria-labelledby="criteria-title"
    >
      <div className="detail-section-heading">
        <div>
          <span className="detail-eyebrow">The review scorecard</span>
          <h2 id="criteria-title">Seven criteria. One glance.</h2>
        </div>
        <span className="detail-data-chip">{supported.length}/7 supported</span>
      </div>
      <div className="criteria-layout">
        <figure className="criteria-spotlight">
          <div className="criteria-artwork">
            <DetailArtwork
              src={anime.banner || anime.poster}
              title={anime.title}
            />
          </div>
          <figcaption>
            <span className="detail-eyebrow">
              {strongest ? "Highest rated criterion" : "Review evidence"}
            </span>
            <strong>{strongest?.label || "Not enough data yet"}</strong>
            {strongest && (
              <span className="spotlight-score">
                {strongest.score?.toFixed(1)}
                <small>/10</small>
              </span>
            )}
          </figcaption>
        </figure>
        <div className="criteria-chart">
          <div className="chart-axis-label">
            <span>Review derived scores</span>
            <span>Score /10</span>
          </div>
          <ol className="criteria-list">
            {evaluation.criteria.map((criterion) => (
              <li key={criterion.key} className="criterion-row">
                <div className="criterion-heading">
                  <h3>{criterion.shortLabel}</h3>
                  <strong>
                    {criterion.score === null ? (
                      <span>Not scored</span>
                    ) : (
                      criterion.score.toFixed(1)
                    )}
                  </strong>
                </div>
                <ScoreBar
                  value={criterion.score}
                  scale={10}
                  label={criterion.label}
                />
              </li>
            ))}
          </ol>
        </div>
      </div>
      <details className="detail-disclosure">
        <summary>See criterion evidence</summary>
        <p>
          Each score needs at least three distinct usable reviews. Missing
          evidence is never a zero.
        </p>
        <dl className="detail-method-list">
          {evaluation.criteria.map((criterion) => (
            <div key={criterion.key}>
              <dt>
                {criterion.label} · {criterion.evidenceCount} relevant reviews
              </dt>
              <dd>
                {criterion.description}{" "}
                {criterion.confidence === "insufficient"
                  ? "Insufficient evidence."
                  : `${criterion.confidence} confidence.`}
              </dd>
              {criterion.evidence.map((evidence) => (
                <dd key={evidence.reviewId} className="criterion-source">
                  <q>{evidence.excerpt}</q>{" "}
                  {evidence.url && (
                    <a
                      href={evidence.url}
                      target="_blank"
                      rel="noopener noreferrer"
                    >
                      Read source
                    </a>
                  )}
                </dd>
              ))}
            </div>
          ))}
        </dl>
      </details>
    </section>
  );
}
