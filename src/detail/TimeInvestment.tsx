import type { AnimeEvaluation } from "../shared/evaluation";
import type { DecisionSignals } from "../shared/decision-signals";
import {
  calculateTimeInvestment,
  formatMinutes,
  ratingMaturity,
} from "../shared/time-investment";
import type { Anime } from "../shared/types";
import type { WorthScore } from "../shared/worth-score";
import { FilmEquivalent } from "./Infographics";

export function TimeInvestment({
  anime,
  evaluation,
  decision,
  worth,
}: {
  anime: Anime;
  evaluation: AnimeEvaluation;
  decision?: DecisionSignals;
  worth?: WorthScore;
}) {
  const investment = calculateTimeInvestment(anime);
  const pacing = evaluation.criteria.find(
    (criterion) => criterion.key === "pacingImmersion",
  )!;
  const maturity = ratingMaturity(anime, worth?.rating.votes ?? null);
  const endingLabel =
    decision && decision.ending.kind !== "UNVERIFIED"
      ? decision.ending.label
      : anime.status === "FINISHED"
        ? "Run completed"
        : anime.status === "RELEASING"
          ? "Still airing"
          : "Not verified";

  return (
    <section
      id="time-section"
      className="detail-section time-investment-section"
      aria-labelledby="time-title"
    >
      <div className="detail-section-heading">
        <div>
          <span className="detail-eyebrow">Your time, at a glance</span>
          <h2 id="time-title">The watch plan</h2>
        </div>
        <span className="detail-data-chip">
          {anime.episodes ? `${anime.episodes} episodes` : "Catalogue runtime"}
        </span>
      </div>
      <div className="time-visual-grid">
        <div className="time-total">
          <span className="detail-eyebrow">Total investment</span>
          <strong className="time-total-number">
            {investment
              ? formatMinutes(investment.totalMinutes)
              : "Runtime unavailable"}
          </strong>
          {investment && <FilmEquivalent films={investment.featureFilms} />}
        </div>
        <div className="time-checkpoint">
          {investment?.checkpointMinutes ? (
            <>
              <div className="chart-axis-label">
                <span>Try the first three</span>
                <strong>{formatMinutes(investment.checkpointMinutes)}</strong>
              </div>
              <div
                className="episode-checkpoints"
                aria-label={`Three episode checkpoint: ${formatMinutes(investment.checkpointMinutes)}`}
              >
                {[1, 2, 3].map((episode) => (
                  <div key={episode}>
                    <span>EP {String(episode).padStart(2, "0")}</span>
                    <strong>
                      {investment.episodeMinutes}
                      <small> min</small>
                    </strong>
                  </div>
                ))}
              </div>
              <div
                className="commitment-timeline"
                role="img"
                aria-label={`First three episodes: ${Number(((investment.checkpointMinutes / investment.totalMinutes) * 100).toFixed(1))}% of total runtime`}
              >
                <span
                  style={{
                    width: `${(investment.checkpointMinutes / investment.totalMinutes) * 100}%`,
                  }}
                />
              </div>
              <div className="timeline-labels">
                <span>3 episode trial</span>
                <span>Full run</span>
              </div>
            </>
          ) : (
            <div className="time-checkpoint-empty">
              <strong>
                {anime.format === "MOVIE"
                  ? "One movie night"
                  : "Plan at your pace"}
              </strong>
              <p>
                {investment
                  ? `${investment.episodeMinutes} minutes per ${anime.format === "MOVIE" ? "film" : "episode"}`
                  : "Episode duration not supplied."}
              </p>
            </div>
          )}
        </div>
      </div>
      <dl className="decision-strip">
        <div>
          <dt>Time to hook</dt>
          <dd>{decision?.hook.label || "Not verified"}</dd>
        </div>
        <div>
          <dt>Pacing</dt>
          <dd>
            {pacing.score === null
              ? "No data"
              : `${pacing.score.toFixed(1)}/10`}
          </dd>
        </div>
        <div>
          <dt>Ending</dt>
          <dd>{endingLabel}</dd>
        </div>
        <div>
          <dt>Filler</dt>
          <dd>No data</dd>
        </div>
        <div>
          <dt>Rating maturity</dt>
          <dd>{maturity.label}</dd>
        </div>
      </dl>
      <details className="detail-disclosure">
        <summary>Timing &amp; sources</summary>
        <p>
          Runtime uses catalogue episode count and duration. Each film
          represents two hours. The three episode trial is a time reference, not
          a prediction of when the story hooks you.
        </p>
        <p>
          Pacing uses {pacing.evidenceCount} relevant reviews. Canon and filler
          runtime are unavailable without episode classifications. A completed
          run does not guarantee a complete or satisfying ending.
        </p>
        <p>{maturity.explanation}</p>
        {decision &&
          [decision.hook, decision.ending]
            .filter((signal) => signal.kind !== "UNVERIFIED")
            .map((signal) => (
              <div key={signal.kind} className="decision-source">
                <strong>
                  {signal.label} · {signal.evidenceCount} reviews
                </strong>
                {signal.evidence.map((evidence) => (
                  <p key={evidence.reviewId}>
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
                  </p>
                ))}
              </div>
            ))}
      </details>
    </section>
  );
}
