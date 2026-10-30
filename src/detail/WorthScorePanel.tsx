import type { WorthScore } from "../shared/worth-score";
import { ScoreBar } from "./Infographics";

function AudienceSplit({ worth }: { worth: WorthScore }) {
  const polarization = worth.polarization;
  const bands = polarization
    ? [
        {
          label: "Low",
          range: "0 to 5",
          value: polarization.lowShare,
          tone: "low",
        },
        {
          label: "Middle",
          range: ">5 to <8",
          value: Number(
            Math.max(
              0,
              100 - polarization.highShare - polarization.lowShare,
            ).toFixed(1),
          ),
          tone: "middle",
        },
        {
          label: "High",
          range: "8 to 10",
          value: polarization.highShare,
          tone: "high",
        },
      ]
    : [];

  return (
    <figure className="audience-split">
      <figcaption>
        <span className="detail-eyebrow">Audience snapshot</span>
        <h3>{polarization?.label || "Rating split unavailable"}</h3>
      </figcaption>
      {polarization ? (
        <>
          <div
            className="audience-columns"
            role="img"
            aria-label={`Rating distribution. ${bands.map((band) => `${band.range}: ${band.value}%`).join(". ")}`}
          >
            {bands.map((band) => (
              <div
                className={`audience-column audience-${band.tone}`}
                key={band.tone}
                aria-hidden="true"
              >
                <strong>{band.value}%</strong>
                <div className="audience-column-track">
                  <span style={{ height: `${band.value}%` }} />
                </div>
                <span>{band.label}</span>
                <small>{band.range}</small>
              </div>
            ))}
          </div>
          <div className="polarization-caption">
            <span>Polarization</span>
            <strong>
              {polarization.index}
              <small>/100</small>
            </strong>
          </div>
          <ScoreBar value={polarization.index} label="Polarization" />
        </>
      ) : (
        <p className="detail-muted">No sourced vote distribution yet.</p>
      )}
    </figure>
  );
}

export function WorthScorePanel({ worth }: { worth: WorthScore }) {
  return (
    <section
      id="worth-score-section"
      className="detail-section worth-score-section"
      aria-labelledby="worth-score-title"
    >
      <div className="detail-section-heading">
        <div>
          <span className="detail-eyebrow">Worth It Score</span>
          <h2 id="worth-score-title">Behind the verdict</h2>
        </div>
        <span className="detail-data-chip">
          {worth.coverage}% data coverage
        </span>
      </div>
      <div className="worth-visual-grid">
        <div className="worth-signal-chart">
          <div className="chart-axis-label">
            <span>Five weighted signals</span>
            <span>Score /100</span>
          </div>
          <ul className="worth-signal-list">
            {worth.signals.map((signal) => (
              <li key={signal.key}>
                <div className="worth-signal-topline">
                  <strong>{signal.label}</strong>
                  <output>
                    {signal.score === null
                      ? "No data"
                      : signal.score.toFixed(1)}
                  </output>
                </div>
                <ScoreBar value={signal.score} label={signal.label} />
              </li>
            ))}
          </ul>
        </div>
        <AudienceSplit worth={worth} />
      </div>
      <details className="detail-disclosure">
        <summary>How this score works</summary>
        <p>{worth.verdict.explanation}</p>
        <dl className="detail-method-list">
          {worth.signals.map((signal) => (
            <div key={signal.key}>
              <dt>
                {signal.label} · {signal.weight}% weight
              </dt>
              <dd>{signal.basis}</dd>
            </div>
          ))}
        </dl>
        {worth.polarization && (
          <p>
            {worth.polarization.explanation} The bars show shares of the
            available vote distribution, not review sentiment.
          </p>
        )}
        {worth.rating.bayesian !== null ? (
          <p>
            Bayesian adjustment: {worth.rating.raw?.toFixed(1)} →{" "}
            {worth.rating.bayesian.toFixed(1)}/100. Catalogue mean:{" "}
            {worth.rating.globalMean?.toFixed(2)}/10.
          </p>
        ) : (
          <p>
            Bayesian adjustment pending: no documented catalogue mean is
            configured.
          </p>
        )}
        <p>{worth.methodology}</p>
      </details>
    </section>
  );
}
