import { useEffect, useRef, type ReactNode } from "react";
import { Link } from "react-router-dom";
import { DetailArtwork, FilmEquivalent, ScoreRing } from "../detail/Infographics";
import type { Anime } from "../shared/types";
import type { AnimeEvaluation, CriterionResult } from "../shared/evaluation";
import type { WorthScore } from "../shared/worth-score";
import type { DecisionSignals } from "../shared/decision-signals";
import { calculateTimeInvestment, formatMinutes } from "../shared/time-investment";

export type EvaluationResponse = AnimeEvaluation & {
  worth?: WorthScore;
  decision?: DecisionSignals;
};
export interface ComparisonMetric {
  key: string;
  name: string;
  group: "signal" | "criterion";
  a: number | null;
  b: number | null;
  scale: number;
  basisA: string;
  basisB: string;
  evidenceA: CriterionResult["evidence"];
  evidenceB: CriterionResult["evidence"];
}

export function comparisonMetrics(a?: EvaluationResponse, b?: EvaluationResponse): ComparisonMetric[] {
  if (!a || !b) return [];
  const signalDefinitions = new Map([...(a.worth?.signals || []), ...(b.worth?.signals || [])].map((signal) => [signal.key, signal]));
  const signals: ComparisonMetric[] = [...signalDefinitions.values()].map((signal) => {
    const first = a.worth?.signals.find((row) => row.key === signal.key);
    const other = b.worth?.signals.find((row) => row.key === signal.key);
    return {
      key: `signal-${signal.key}`, name: signal.label, group: "signal",
      a: first?.score ?? null, b: other?.score ?? null, scale: 100,
      basisA: first?.basis || "Signal unavailable.", basisB: other?.basis || "Signal unavailable.",
      evidenceA: [], evidenceB: [],
    };
  });
  return [...signals, ...a.criteria.map((criterion): ComparisonMetric => {
    const other = b.criteria.find((row) => row.key === criterion.key);
    const basis = (row?: CriterionResult) => row
      ? `${row.description} ${row.evidenceCount} supporting reviews. Confidence: ${row.confidence}.`
      : "Criterion unavailable.";
    return {
      key: `criterion-${criterion.key}`, name: criterion.shortLabel, group: "criterion",
      a: criterion.score, b: other?.score ?? null, scale: 10,
      basisA: basis(criterion), basisB: basis(other),
      evidenceA: criterion.evidence, evidenceB: other?.evidence || [],
    };
  })];
}

export function winnerOf(a: number | null, b: number | null) {
  if (a === null || b === null) return "none";
  return a === b ? "draw" : a > b ? "a" : "b";
}

const scoreText = (value: number | null, scale: number) =>
  value === null ? "Not scored" : `${Number(value.toFixed(1))}/${scale}`;

/** Content stays visible when JavaScript, IntersectionObserver or motion is unavailable. */
export function Reveal({ children, className = "" }: { children: ReactNode; className?: string }) {
  const ref = useRef<HTMLDivElement>(null);
  useEffect(() => {
    const node = ref.current;
    if (!node || typeof IntersectionObserver === "undefined" ||
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches) return;
    node.classList.add("will-reveal");
    const observer = new IntersectionObserver((entries) => {
      if (entries.some((entry) => entry.isIntersecting)) {
        node.classList.add("is-revealed");
        observer.disconnect();
      }
    }, { rootMargin: "0px 0px 64px 0px", threshold: 0.08 });
    observer.observe(node);
    return () => { observer.disconnect(); node.classList.remove("will-reveal"); };
  }, []);
  return <div ref={ref} className={`arena-reveal ${className}`}>{children}</div>;
}

export function FighterCard({ anime, evaluation, side }: {
  anime: Anime; evaluation?: EvaluationResponse; side: "a" | "b";
}) {
  const worth = evaluation?.worth;
  return (
    <article className={`fighter-card side-${side}`}>
      <div className="fighter-art">
        {anime.banner && <div className="fighter-backdrop" aria-hidden="true">
          <DetailArtwork src={anime.banner} title={anime.title} />
        </div>}
        <span className="contender-tag">Contender {side.toUpperCase()}</span>
        <Link className="fighter-poster" to={anime.publicPath || `/anime/${encodeURIComponent(anime.id)}`}>
          <DetailArtwork src={anime.poster} title={anime.title} eager />
        </Link>
      </div>
      <div className="fighter-copy">
        <p className="fighter-meta">{[anime.year, anime.format].filter(Boolean).join(" · ")}</p>
        <h2><Link to={anime.publicPath || `/anime/${encodeURIComponent(anime.id)}`}>{anime.title}</Link></h2>
        <div className="fighter-score">
          <ScoreRing score={worth?.score ?? null} label={`${anime.title} Worth It score`} />
          <div>
            <span className="arena-kicker">Worth It score</span>
            <strong>{worth?.verdict.label || "Not enough data"}</strong>
            <small>{worth ? `${worth.coverage}% signal coverage` : "Evaluation unavailable"}</small>
            {worth?.provisional && <small>Provisional score</small>}
          </div>
        </div>
      </div>
    </article>
  );
}

export function BattleScoreboard({ metrics }: { metrics: ComparisonMetric[] }) {
  const results = metrics.map((metric) => winnerOf(metric.a, metric.b));
  const counts = { a: 0, b: 0, draw: 0, none: 0 };
  for (const result of results) counts[result]++;
  const label = `Rounds: contender A ${counts.a}, contender B ${counts.b}, ${counts.draw} ties, ${counts.none} unavailable.`;
  const segment = results.length ? 100 / results.length : 0;
  return (
    <section className="battle-scoreboard" aria-label="Round results">
      <span className="arena-kicker">The matchup</span>
      <div className="battle-wheel" role="img" aria-label={label}>
        <svg viewBox="0 0 200 200" aria-hidden="true">
          <circle className="battle-wheel-track" cx="100" cy="100" r="80" />
          {results.map((result, i) => <circle key={metrics[i]!.key}
            className={`battle-segment result-${result}`} cx="100" cy="100" r="80"
            pathLength="100" strokeDasharray={`${Math.max(0, segment - 1.5)} 100`}
            strokeDashoffset={-segment * i} transform="rotate(-90 100 100)" />)}
        </svg>
        <span className="battle-wheel-center" aria-hidden="true"><strong>VS</strong><small>{metrics.length} rounds</small></span>
      </div>
      <div className="battle-counts" aria-hidden="true">
        <div className="side-a"><span>A</span><strong>{counts.a}</strong><small>rounds won</small></div>
        <span className="battle-count-separator">:</span>
        <div className="side-b"><span>B</span><strong>{counts.b}</strong><small>rounds won</small></div>
      </div>
      <p className="battle-caption">{counts.draw} tied · {counts.none} unavailable</p>
      <p className="battle-note">Each arc is one round. Gold = tied; thin grey = unavailable.<br />Only comparable scores earn a point.</p>
      <a className="arena-text-link" href="#comparison-rounds">Explore the rounds ↓</a>
    </section>
  );
}

export function ContenderLegend({ a, b }: { a: Anime; b: Anime }) {
  return <div className="contender-legend">
    {[a, b].map((anime, i) => <span key={i} className={`side-${i ? "b" : "a"}`}>
      <span className="legend-shape" aria-hidden="true" />
      <strong>{i ? "B" : "A"}</strong> {anime.title}
    </span>)}
  </div>;
}

export function ProfileRadar({ metrics, a, b }: { metrics: ComparisonMetric[]; a: Anime; b: Anime }) {
  const criteria = metrics.filter((metric) => metric.group === "criterion");
  const center = { x: 210, y: 170 };
  const point = (index: number, distance: number) => {
    const angle = (index / criteria.length) * Math.PI * 2 - Math.PI / 2;
    return { x: center.x + Math.cos(angle) * distance, y: center.y + Math.sin(angle) * distance };
  };
  const polygon = (distance: number) => criteria.map((_, i) => {
    const p = point(i, distance); return `${p.x},${p.y}`;
  }).join(" ");
  return <section className="arena-graphic radar-card" aria-labelledby="radar-title">
    <header><span className="arena-kicker">The personality of each anime</span><h2 id="radar-title">Their strengths, mapped.</h2></header>
    <ContenderLegend a={a} b={b} />
    <svg className="comparison-radar" viewBox="0 0 420 340" role="img"
      aria-label={`Review criteria profile of ${a.title} and ${b.title}. Scores out of 10; exact values below.`}>
      {[0.2, 0.4, 0.6, 0.8, 1].map((level) => <polygon key={level} className="radar-grid" points={polygon(108 * level)} />)}
      {criteria.map((metric, i) => {
        const end = point(i, 108), label = point(i, 138);
        return <g key={metric.key}>
          <line className="radar-axis" x1={center.x} y1={center.y} x2={end.x} y2={end.y} />
          <text x={label.x} y={label.y} textAnchor={Math.abs(label.x - center.x) < 10 ? "middle" : label.x > center.x ? "start" : "end"} dominantBaseline="middle">{metric.name}</text>
        </g>;
      })}
      <text className="radar-scale" x={center.x + 8} y={center.y - 110}>10</text>
      <text className="radar-scale" x={center.x + 8} y={center.y - 4}>0</text>
      {(["a", "b"] as const).map((side) => {
        // A missing axis is a gap, never a point at the origin or a closed area.
        const points = criteria.map((metric, i) => metric[side] === null ? null : point(i, 108 * metric[side] / metric.scale));
        const complete = points.length >= 3 && points.every((p) => p !== null);
        return <g key={side} className={`radar-series side-${side}`}>
          {complete && <polygon className="radar-area" points={points.map((p) => `${p!.x},${p!.y}`).join(" ")} />}
          {!complete && points.map((p, i) => {
            const next = points[(i + 1) % points.length];
            return p && next ? <line key={i} x1={p.x} y1={p.y} x2={next.x} y2={next.y} /> : null;
          })}
          {points.map((p, i) => p && (side === "a"
            ? <circle key={i} className="radar-point" cx={p.x} cy={p.y} r="4" />
            : <rect key={i} className="radar-point" x={p.x - 4} y={p.y - 4} width="8" height="8" />))}
        </g>;
      })}
    </svg>
    <p className="graphic-note">Farther out = a higher review score. Gaps mean not enough evidence.</p>
    <details className="arena-values"><summary>Read the exact values</summary>
      <div className="arena-table-wrap"><table><caption>Review criteria · scores out of 10</caption>
        <thead><tr><th scope="col">Criterion</th><th scope="col">A · {a.title}</th><th scope="col">B · {b.title}</th></tr></thead>
        <tbody>{criteria.map((metric) => <tr key={metric.key}><th scope="row">{metric.name}</th><td>{scoreText(metric.a, metric.scale)}</td><td>{scoreText(metric.b, metric.scale)}</td></tr>)}</tbody>
      </table></div>
    </details>
  </section>;
}

export function WatchTime({ a, b }: { a: Anime; b: Anime }) {
  const times = [calculateTimeInvestment(a), calculateTimeInvestment(b)];
  const max = Math.max(...times.map((time) => time.totalMinutes ?? 0));
  return <section className="arena-graphic watch-time-card" aria-labelledby="watch-time-title">
    <header><span className="arena-kicker">Your time is part of the decision</span><h2 id="watch-time-title">How big is the commitment?</h2></header>
    <p className="graphic-note">Both timelines use the same scale.</p>
    {[a, b].map((anime, i) => {
      const time = times[i]!;
      const width = time.totalMinutes !== null && max > 0 ? time.totalMinutes / max * 280 : null;
      return <div key={i} className={`watch-time-row side-${i ? "b" : "a"}`}>
        <div className="watch-time-heading">
          <span className="mini-poster" aria-hidden="true"><DetailArtwork src={anime.posterSmall || anime.poster} title={anime.title} /></span>
          <div><span className="arena-kicker">Contender {i ? "B" : "A"}</span><strong>{anime.title}</strong></div>
          <span className="watch-time-total">{time.totalMinutes === null ? (time.episodeMinutes !== null ? `${time.episodeMinutes} min / ep` : "Open") : formatMinutes(time.totalMinutes)}</span>
        </div>
        <svg className="watch-timeline" viewBox="0 0 280 24" role="img" aria-label={time.totalMinutes === null ? `${anime.title}: ${time.episodeMinutes !== null ? `${time.episodeMinutes} minutes per episode, total open` : "total runtime open"}` : `${anime.title}: ${formatMinutes(time.totalMinutes)}${time.minutesEstimate ? ', estimated' : ''}`}>
          <rect className="timeline-track" x="0" y="4" width="280" height="16" rx="4" />
          {width !== null && <rect className="timeline-value" x="0" y="4" width={width} height="16" rx="4" />}
          {Array.from({ length: 15 }, (_, tick) => <line key={tick} className="timeline-tick" x1={tick * 20} x2={tick * 20} y1="4" y2="20" />)}
        </svg>
        <p className="watch-time-meta">{time.format === "MOVIE" && time.episodes === null ? "Movie" : time.episodes !== null ? `${time.episodes} episode${time.episodes === 1 ? "" : "s"}` : "Episode count open"}
          {time.episodeMinutes !== null ? ` · ${time.episodeMinutes} min${time.format === "MOVIE" ? "" : " each"}` : ""}
          {time.minutesEstimate && <span className="estimate-label">Estimated runtime</span>}
        </p>
        {time.featureFilms !== null && <FilmEquivalent films={time.featureFilms} />}
      </div>;
    })}
    <p className="graphic-note">One film icon = two hours. Estimates use a typical episode length when the source has no runtime.</p>
  </section>;
}

export function MetricDuel({ metric, index, a, b }: { metric: ComparisonMetric; index: number; a: Anime; b: Anime }) {
  const winner = winnerOf(metric.a, metric.b);
  const result = winner === "none" ? "Round undecided" : winner === "draw" ? "Evenly matched" : `${winner === "a" ? a.title : b.title} leads`;
  return <article className={`metric-duel result-${winner}`}>
    <header><span className="round-number">{String(index + 1).padStart(2, "0")}</span>
      <div><span className="arena-kicker">{metric.group === "criterion" ? "Review criterion" : "Decision signal"}</span><h3>{metric.name}</h3></div>
      <span className="metric-scale">/{metric.scale}</span>
    </header>
    <div className="metric-lanes">
      {(["a", "b"] as const).map((side) => {
        const anime = side === "a" ? a : b;
        const value = metric[side];
        return <div key={side} className={`metric-lane side-${side}`}>
          <span className="mini-poster" aria-hidden="true"><DetailArtwork src={anime.posterSmall || anime.poster} title={anime.title} /></span>
          <div className="metric-lane-main"><span className="metric-contender">{side.toUpperCase()} · {anime.title}</span>
            <div className={`metric-track${value === null ? " is-missing" : ""}`} role="img" aria-label={`${anime.title}: ${scoreText(value, metric.scale)}`}>
              {value !== null && <span style={{ width: `${Math.max(0, Math.min(100, value / metric.scale * 100))}%` }} />}
            </div>
          </div>
          <strong className="metric-value">{value === null ? "N/A" : Number(value.toFixed(1))}</strong>
        </div>;
      })}
    </div>
    <p className="metric-result"><span aria-hidden="true">{winner === "none" ? "?" : winner === "draw" ? "=" : winner.toUpperCase()}</span>{result}</p>
    <details className="metric-evidence"><summary>Why this round?</summary>
      {(["a", "b"] as const).map((side) => <div key={side} className={`metric-proof side-${side}`}>
        <h4>{side === "a" ? a.title : b.title}</h4>
        <p>{side === "a" ? metric.basisA : metric.basisB}</p>
        {(side === "a" ? metric.evidenceA : metric.evidenceB).map((item, i) => <blockquote key={`${item.reviewId}-${i}`}>
          <p>{item.excerpt}</p>{item.url && <a href={item.url} target="_blank" rel="noopener noreferrer">Read the source ↗</a>}
        </blockquote>)}
      </div>)}
    </details>
  </article>;
}
