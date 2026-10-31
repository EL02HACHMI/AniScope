import type { AnimeEvaluation } from "../shared/evaluation";
import type { DecisionSignals } from "../shared/decision-signals";
import {
  calculateTimeInvestment,
  formatLabel,
  formatMinutes,
  ratingMaturity,
  typicalEpisodeMinutes,
} from "../shared/time-investment";
import type { Anime } from "../shared/types";
import type { WorthScore } from "../shared/worth-score";
import { FilmEquivalent, MissingData } from "./Infographics";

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
  const typical = typicalEpisodeMinutes(investment.format);
  const runtimeReason =
    investment.episodesAvailable && investment.episodeMinutes === null
      ? typical !== null
        ? `Source runtime missing. Estimated from typical ${formatLabel(investment.format)} length ≈ ${typical} min per episode.`
        : "Per-episode runtime not provided by the source."
      : !investment.episodesAvailable && typical !== null
        ? `Episode count not supplied. A ${formatLabel(investment.format)} is typically ≈ ${typical} min per episode.`
        : "Episode count and runtime not supplied by the source.";
  const timelinePercent =
    investment.checkpointMinutes !== null && investment.totalMinutes !== null
      ? Number(((investment.checkpointMinutes / investment.totalMinutes) * 100).toFixed(1))
      : null;
  const movieRuntime =
    investment.episodeMinutes !== null
      ? `${investment.episodeMinutes} minutes`
      : "Runtime not supplied by the source.";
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
          {investment.totalMinutes !== null ? (
            <>
              <strong className="time-total-number">
                {formatMinutes(investment.totalMinutes)}
              </strong>
              {investment.minutesEstimate && (
                <span className="estimate-badge">
                  Estimated from typical {formatLabel(investment.format)} runtime
                </span>
              )}
              {investment.featureFilms !== null && (
                <FilmEquivalent films={investment.featureFilms} />
              )}
            </>
          ) : (
            <div className="time-total-empty">
              {investment.episodesAvailable ? (
                <strong className="time-total-number">
                  {investment.episodes} episodes
                </strong>
              ) : (
                <MissingData
                  large
                  label="Runtime unavailable"
                  hint="Episode count and runtime were not supplied by the source."
                />
              )}
              <p>{runtimeReason}</p>
            </div>
          )}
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
                aria-label={`First three episodes: ${timelinePercent}% of total runtime`}
              >
                <span
                  style={{
                    width: `${timelinePercent}%`,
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
              {anime.format === "MOVIE" ? (
                <>
                  <strong>One movie night</strong>
                  <p>{movieRuntime}</p>
                </>
              ) : (
                <>
                  <strong>Plan at your pace</strong>
                  <p>
                    {investment.episodesAvailable && investment.episodeMinutes === null
                      ? `A three-episode trial would be ≈ ${(typical ?? 24) * 3} min, using typical ${formatLabel(investment.format)} length.`
                      : investment.episodesAvailable && investment.episodes! < 3
                        ? "A three episode trial exceeds this series length."
                        : typical !== null
                          ? `Episode count not supplied. A ${formatLabel(investment.format)} is typically ≈ ${typical} min per episode.`
                          : "Episode duration not supplied."}
                  </p>
                </>
              )}
            </div>
          )}
        </div>
      </div>
      <dl className="decision-strip">
        <div>
          <dt>Time to hook</dt>
          <dd>
            {decision && decision.hook.kind !== "UNVERIFIED"
              ? decision.hook.label
              : <MissingData label="Not verified" hint="Three matching reviews are needed to verify the hook." />}
          </dd>
        </div>
        <div>
          <dt>Pacing</dt>
          <dd>
            {pacing.score === null
              ? <MissingData label="No data" hint="Fewer than three usable reviews discuss pacing." />
              : `${pacing.score.toFixed(1)}/10`}
          </dd>
        </div>
        <div>
          <dt>Ending</dt>
          <dd>
            {endingLabel === "Not verified"
              ? <MissingData label="Not verified" hint="Ending status is not verified by enough sourced reviews." />
              : endingLabel}
          </dd>
        </div>
        <div>
          <dt>Filler</dt>
          <dd>
            <MissingData label="No data" hint="Filler classification needs a maintained episode source." />
          </dd>
        </div>
        <div>
          <dt>Rating maturity</dt>
          <dd>
            {maturity.kind === "UNVERIFIED"
              ? <MissingData label={maturity.label} hint={maturity.explanation} />
              : maturity.label}
          </dd>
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
