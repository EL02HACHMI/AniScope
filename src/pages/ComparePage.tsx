import { useState } from "react";
import { Link, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api } from "../api";
import { useDebounce } from "../components";
import { DetailArtwork, ScoreBar, ScoreRing } from "../detail/Infographics";
import { calculateTimeInvestment, formatMinutes } from "../shared/time-investment";
import type { AnimeEvaluation } from "../shared/evaluation";
import type { DecisionSignals } from "../shared/decision-signals";
import type { Anime } from "../shared/types";
import type { WorthScore } from "../shared/worth-score";
import "../detail/detail.css";
import "./compare.css";

type PublicAnime = Anime & { warnings?: string[] };
type EvaluationResponse = AnimeEvaluation & { worth?: WorthScore; decision?: DecisionSignals };

function slugOf(anime: PublicAnime) {
  return anime.publicPath
    ? anime.publicPath.replace(/^\/anime\//, "")
    : anime.id;
}

function useAnimeData(slug: string | null) {
  const anime = useQuery({
    queryKey: ["compare-anime", slug],
    queryFn: () => api<PublicAnime>(`/anime/${encodeURIComponent(slug!)}`),
    enabled: !!slug,
    staleTime: 30 * 60000,
  });
  const evaluation = useQuery({
    queryKey: ["compare-eval", slug],
    queryFn: () => api<EvaluationResponse>(`/anime/${encodeURIComponent(slug!)}/evaluation`),
    enabled: !!slug,
    staleTime: 30 * 60000,
  });
  return { anime, evaluation };
}

function Picker({
  label,
  value,
  onChange,
}: {
  label: string;
  value: string;
  onChange: (slug: string) => void;
}) {
  const [q, setQ] = useState("");
  const debounced = useDebounce(q, 300);
  const search = useQuery({
    queryKey: ["compare-search", debounced],
    queryFn: () =>
      api<{ items: PublicAnime[] }>(`/search?q=${encodeURIComponent(debounced)}&limit=6`),
    enabled: debounced.trim().length >= 2,
  });
  const items = search.data?.items || [];
  const showList = debounced.trim().length >= 2 && items.length > 0;

  return (
    <div className="compare-picker">
      <span className="compare-picker-label">{label}</span>
      <input
        type="search"
        role="combobox"
        aria-expanded={showList}
        value={q}
        placeholder="Search an anime…"
        onChange={(e) => setQ(e.target.value)}
      />
      {showList && (
        <ul role="listbox" className="compare-picker-list">
          {items.map((anime) => (
            <li key={anime.id} role="option">
              <button
                type="button"
                onClick={() => {
                  onChange(slugOf(anime));
                  setQ("");
                }}
              >
                <span>{anime.title}</span>
                <small>{anime.year || ""} · {anime.format}</small>
              </button>
            </li>
          ))}
        </ul>
      )}
      {value && <span className="compare-picker-selected">#{value}</span>}
    </div>
  );
}

function MetricsColumn({
  slug,
}: {
  slug: string | null;
}) {
  const { anime, evaluation } = useAnimeData(slug);
  const isLoading = !slug || anime.isLoading || evaluation.isLoading;
  const a = anime.data;
  const ev = evaluation.data;
  const worth = ev?.worth;

  if (isLoading) {
    return (
      <div className="compare-column compare-loading" role="status">
        {slug ? <span>Loading…</span> : <span>Pick an anime to compare.</span>}
      </div>
    );
  }

  const investment = a ? calculateTimeInvestment(a) : null;
  const supported = ev ? ev.criteria.filter((c) => c.score !== null).length : 0;

  return (
    <div className="compare-column">
      {a && (
        <div className="compare-card-head">
          <div className="compare-poster">
            <DetailArtwork src={a.poster} title={a.title} />
          </div>
          <div>
            <Link to={a.publicPath || `/anime/${slug}`}>{a.title}</Link>
            <p className="muted">
              {a.year || ""} · {a.format}
              {a.episodes ? ` · ${a.episodes} episodes` : ""}
            </p>
          </div>
        </div>
      )}

      <div className="compare-score">
        <ScoreRing
          score={worth ? worth.score : ev?.verdict.score ?? null}
          scale={worth ? 100 : 10}
          label={worth ? "Worth It Score" : "Review evidence"}
        />
        <div>
          <strong className="compare-verdict">
            {worth?.verdict.label || ev?.verdict.label || "Not enough data"}
          </strong>
          {worth && <span className="muted">{worth.coverage}% coverage</span>}
        </div>
      </div>

      {worth && (
        <section className="compare-block">
          <h3>Signals</h3>
          <ul className="compare-signals">
            {worth.signals.map((signal) => (
              <li key={signal.key}>
                <span>{signal.label}</span>
                <ScoreBar value={signal.score} label={signal.label} />
                <output>{signal.score === null ? "—" : signal.score.toFixed(0)}</output>
              </li>
            ))}
          </ul>
        </section>
      )}

      {ev && (
        <section className="compare-block">
          <h3>Criteria · {supported}/7</h3>
          <ul className="compare-signals">
            {ev.criteria.map((criterion) => (
              <li key={criterion.key}>
                <span>{criterion.shortLabel}</span>
                <ScoreBar value={criterion.score} scale={10} label={criterion.label} />
                <output>
                  {criterion.score === null ? "—" : criterion.score.toFixed(1)}
                </output>
              </li>
            ))}
          </ul>
        </section>
      )}

      <section className="compare-block">
        <h3>Time</h3>
        <p className="compare-time">
          {investment && investment.totalMinutes !== null
            ? formatMinutes(investment.totalMinutes)
            : investment?.episodes
              ? `${investment.episodes} episodes`
              : "Not supplied"}
        </p>
        {worth?.polarization && (
          <p className="muted">{worth.polarization.label} audience</p>
        )}
      </section>
    </div>
  );
}

export default function ComparePage() {
  const [params, setParams] = useSearchParams();
  const aSlug = params.get("a");
  const bSlug = params.get("b");

  const setSlot = (slot: "a" | "b") => (slug: string) => {
    const next = new URLSearchParams(params);
    next.set(slot, slug);
    setParams(next, { replace: true });
  };

  return (
    <main className="container page compare-page" aria-labelledby="compare-title">
      <div className="eyebrow">ANIWORTH / COMPARE</div>
      <h1 id="compare-title">Anime vs anime</h1>
      <p className="lead">
        Put two titles side by side: score, reviews, pacing and time commitment —
        all from the same sourced evidence.
      </p>

      <div className="compare-pickers">
        <Picker label="Title A" value={aSlug || ""} onChange={setSlot("a")} />
        <span className="compare-vs" aria-hidden="true">vs</span>
        <Picker label="Title B" value={bSlug || ""} onChange={setSlot("b")} />
      </div>

      {!aSlug && !bSlug && (
        <div className="compare-empty panel">
          <p>Search and select two anime above to start the comparison.</p>
        </div>
      )}

      {aSlug && bSlug && (
        <div className="compare-grid">
          <MetricsColumn slug={aSlug} />
          <MetricsColumn slug={bSlug} />
        </div>
      )}
    </main>
  );
}
