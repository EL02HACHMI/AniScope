import type { Score } from "../shared/types";
import { tr, intlLocale } from "../i18n";
import { source as sourceLabel } from "./format";

const independentSource = (provider: Score["provider"]) =>
  ["jikan", "tenrai", "myanimelist"].includes(provider)
    ? "myanimelist"
    : provider;

export function SourceComparison({ scores }: { scores: Score[] }) {
  const selected = new Map<string, Score>();
  for (const score of scores) {
    const key = independentSource(score.provider);
    const current = selected.get(key);
    const rank = (value: Score) =>
      value.provider === "myanimelist" ? 3 : value.provider === "tenrai" ? 2 : 1;
    if (!current || rank(score) > rank(current)) selected.set(key, score);
  }
  const rows = [...selected.values()]
    .map((score) => ({
      score,
      normalized: (score.value / score.scale) * 10,
    }))
    .sort((a, b) => b.normalized - a.normalized);
  const range = rows.length > 1
    ? rows[0].normalized - rows[rows.length - 1].normalized
    : null;
  const formatScore = (value: number) =>
    value.toLocaleString(intlLocale(), { maximumFractionDigits: 1 });

  return (
    <section
      className="detail-section source-comparison"
      id="source-scores"
      aria-labelledby="source-scores-title"
    >
      <div className="section-heading">
        <div>
          <div className="eyebrow">{tr("SOURCED RATINGS")}</div>
          <h2 id="source-scores-title">{tr("Compare audience scores by source")}</h2>
          <p className="muted">{tr("Each score keeps its original scale and vote count.")}</p>
        </div>
      </div>
      {rows.length ? (
        <>
          {range !== null && (
            <p className="source-score-difference">
              <strong>{tr("Difference between sources")}</strong>
              <span>{tr("{0} points on a 10-point scale", [formatScore(range)])}</span>
            </p>
          )}
          <div
            className="source-score-chart"
            role="img"
            aria-label={tr("Audience score comparison across {0} independent sources", [String(rows.length)])}
          >
            {rows.map(({ score, normalized }) => (
              <div className="source-score-row" key={independentSource(score.provider)}>
                <div className="source-score-label">
                  <strong>{sourceLabel(score.provider)}</strong>
                  <span>
                    {formatScore(score.value)}/{formatScore(score.scale)}
                    {score.votes !== null && (
                      <> · {tr("{0} votes", [score.votes.toLocaleString(intlLocale())])}</>
                    )}
                  </span>
                </div>
                <div
                  className="source-score-track"
                  aria-hidden="true"
                >
                  <span style={{ width: `${Math.max(0, Math.min(100, normalized * 10))}%` }} />
                </div>
              </div>
            ))}
          </div>
          <p className="source-score-note">
            {tr("Scores are normalized to 10 only for comparison; the original score is shown for each source.")}
          </p>
        </>
      ) : (
        <p className="muted">{tr("No sourced audience scores are available for this anime.")}</p>
      )}
    </section>
  );
}
