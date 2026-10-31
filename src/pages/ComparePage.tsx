import { useEffect, useId, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api, useAPI } from "../api";
import { useDebounce } from "../components";
import { DetailArtwork } from "../detail/Infographics";
import type { Anime } from "../shared/types";
import {
  BattleScoreboard, FighterCard, MetricDuel, ProfileRadar, Reveal, WatchTime,
  comparisonMetrics, type EvaluationResponse,
} from "../compare/ComparisonGraphics";
import catMark from "../assets/aniworth-cat-mark.png";
import "../detail/detail.css";
import "./compare.css";

type PublicAnime = Anime & { warnings?: string[] };

function slugOf(anime: PublicAnime) {
  return anime.publicPath ? anime.publicPath.replace(/^\/anime\//, "") : anime.id;
}

function useAnimeData(slug: string | null) {
  const path = slug ? `/anime/${encodeURIComponent(slug)}` : "";
  const anime = useQuery({
    queryKey: [path],
    queryFn: ({ signal }) => api<PublicAnime>(path, { signal }),
    enabled: !!slug,
    staleTime: 30 * 60000,
  });
  const evaluation = useQuery({
    queryKey: [`${path}/evaluation`],
    queryFn: ({ signal }) => api<EvaluationResponse>(`${path}/evaluation`, { signal }),
    enabled: !!slug,
    staleTime: 30 * 60000,
  });
  return { anime, evaluation };
}

function Picker({
  label,
  value,
  selectedTitle,
  onChange,
}: {
  label: string;
  value: string;
  selectedTitle?: string;
  onChange: (slug: string) => void;
}) {
  const [q, setQ] = useState("");
  const [focused, setFocused] = useState(false);
  const [active, setActive] = useState(-1);
  const id = useId();
  const debounced = useDebounce(q, 300);
  const search = useQuery({
    queryKey: ["compare-search", debounced],
    queryFn: ({ signal }) =>
      api<{ items: PublicAnime[] }>(
        `/search?q=${encodeURIComponent(debounced)}&limit=6`,
        { signal },
      ),
    enabled: debounced.trim().length >= 2,
  });
  const items = search.data?.items || [];
  const ready = q === debounced && debounced.trim().length >= 2;
  const showList = focused && ready && items.length > 0;
  const select = (anime: PublicAnime) => {
    onChange(slugOf(anime));
    setQ("");
    setActive(-1);
  };

  return (
    <div className="compare-picker">
      <label htmlFor={id} className="compare-picker-label">{label}</label>
      <input
        id={id}
        type="search"
        role="combobox"
        autoComplete="off"
        aria-autocomplete="list"
        aria-controls={showList ? `${id}-results` : undefined}
        aria-activedescendant={showList && items[active] ? `${id}-option-${active}` : undefined}
        aria-describedby={value ? `${id}-selected` : undefined}
        aria-expanded={showList}
        value={q}
        placeholder="Search an anime…"
        onFocus={() => setFocused(true)}
        onBlur={() => { setFocused(false); setActive(-1); }}
        onChange={(e) => { setQ(e.target.value); setActive(-1); setFocused(true); }}
        onKeyDown={(event) => {
          if (event.key === "Escape") { setFocused(false); setActive(-1); }
          if (ready && items.length && ["ArrowDown", "ArrowUp"].includes(event.key)) {
            event.preventDefault();
            setFocused(true);
            const next = event.key === "ArrowDown"
              ? (active + 1) % items.length
              : active <= 0 ? items.length - 1 : active - 1;
            setActive(next);
            document.getElementById(`${id}-option-${next}`)?.scrollIntoView?.({ block: "nearest" });
          }
          if (event.key === "Enter" && showList && items[active]) {
            event.preventDefault();
            select(items[active]!);
          }
        }}
      />
      {showList && (
        <ul id={`${id}-results`} role="listbox" aria-label={`${label} search results`} className="compare-picker-list">
          {items.map((anime, index) => (
            <li key={anime.id} id={`${id}-option-${index}`} role="option"
              aria-selected={active === index}
              onMouseDown={(event) => event.preventDefault()}
              onClick={() => select(anime)}>
              <span className="mini-poster" aria-hidden="true"><DetailArtwork src={anime.posterSmall || anime.poster} title={anime.title} /></span>
              <span><strong>{anime.title}</strong><small>{[anime.year, anime.format].filter(Boolean).join(" · ")}</small></span>
            </li>
          ))}
        </ul>
      )}
      {focused && q.trim().length >= 2 && <span className="picker-status" role="status">
        {!ready || search.isFetching ? "Searching the catalogue…" : search.isError ? "Search unavailable. Please try again." : !items.length ? "No anime found. Try another title." : ""}
      </span>}
      {value && <span id={`${id}-selected`} className="compare-picker-selected">Selected: {selectedTitle || value}</span>}
    </div>
  );
}

function ArenaLoader({ label }: { label: string }) {
  return (
    <div className="arena-loader" role="status" aria-label={label}>
      <div className="arena-loader-posters" aria-hidden="true"><span /><img src={catMark} alt="" width="96" height="96" /><span /></div>
      <strong>{label}</strong>
      <p>Loading both contenders…</p>
    </div>
  );
}

function setMeta(attribute: "name" | "property", key: string, content: string) {
  const selector = `meta[${attribute}="${key}"]`;
  let node = document.querySelector<HTMLMetaElement>(selector);
  if (!node) {
    node = document.createElement("meta");
    node.setAttribute(attribute, key);
    document.head.append(node);
  }
  node.setAttribute("content", content);
}

function setCanonical(href: string) {
  let canonical = document.querySelector<HTMLLinkElement>('link[rel="canonical"]');
  if (!canonical) {
    canonical = document.createElement("link");
    canonical.rel = "canonical";
    document.head.append(canonical);
  }
  canonical.href = href;
}

function PopularDuels() {
  const duels = useAPI<{
    items: Array<{
      a: { slug: string; title: string; poster: string | null };
      b: { slug: string; title: string; poster: string | null };
      genres: string[];
      path: string;
    }>;
  }>("/compare/popular?limit=8");
  const items = duels.data?.items || [];
  if (duels.isLoading) return <p className="popular-duels" role="status">Finding catalogue matchups…</p>;
  if (duels.isError) return <div className="arena-notice" role="status"><p>Popular duels could not load.</p><button type="button" onClick={() => void duels.refetch()}>Try again</button></div>;
  if (!items.length) return null;
  return (
    <section className="popular-duels" aria-labelledby="popular-duels-title">
      <h2 id="popular-duels-title">Popular duels</h2>
      <p className="popular-duels-lead">
        Matchups built from the catalogue: two titles that share at least two
        genres, decided only by sourced values.
      </p>
      <ul className="popular-duels-grid">
        {items.map((duel) => (
          <li key={duel.path}>
            <Link to={duel.path} className="duel-card">
              <span className="duel-artwork" aria-hidden="true">
                <span><DetailArtwork src={duel.a.poster} title={duel.a.title} /></span>
                <span><DetailArtwork src={duel.b.poster} title={duel.b.title} /></span>
                <span className="duel-artwork-vs">VS</span>
              </span>
              <span className="duel-pair">
                <span className="duel-name">{duel.a.title}</span>
                <span className="duel-vs">
                  vs
                </span>
                <span className="duel-name">{duel.b.title}</span>
              </span>
              <span className="duel-genres">
                {duel.genres.join(" · ")}
              </span>
            </Link>
          </li>
        ))}
      </ul>
    </section>
  );
}

export default function ComparePage() {
  const { matchup } = useParams();
  const [params] = useSearchParams();
  const navigate = useNavigate();

  let aSlug: string | null = null;
  let bSlug: string | null = null;
  if (matchup) {
    const sep = matchup.indexOf("-vs-");
    if (sep > -1) {
      aSlug = matchup.slice(0, sep);
      bSlug = matchup.slice(sep + 4);
    }
  } else {
    aSlug = params.get("a");
    bSlug = params.get("b");
  }

  const a = useAnimeData(aSlug);
  const b = useAnimeData(bSlug);

  const setSlot = (slot: "a" | "b") => (slug: string) => {
    const nextA = slot === "a" ? slug : aSlug;
    const nextB = slot === "b" ? slug : bSlug;
    if (nextA && nextB) {
      navigate(`/compare/${encodeURIComponent(nextA)}-vs-${encodeURIComponent(nextB)}`);
    } else {
      navigate(`/compare?${slot}=${encodeURIComponent(slug)}`);
    }
  };

  useEffect(() => {
    if (!aSlug || !bSlug) {
      document.title = "Anime vs Anime: compare two titles honestly | AniWorth";
      setMeta("name", "description", "Compare two anime through their scores, review criteria and viewing time. Find your next watch with AniWorth.");
      setMeta("property", "og:title", document.title);
      setMeta("property", "og:description", "Two stories. One next watch. Compare anime on the same evidence.");
      setMeta("property", "og:type", "website");
      setCanonical(new URL("/compare", window.location.origin).href);
      return;
    }
    const titleA = a.anime.data?.title || aSlug;
    const titleB = b.anime.data?.title || bSlug;
    const title = `${titleA} vs ${titleB}: which is worth watching? | AniWorth`;
    const canonicalPath = `/compare/${encodeURIComponent(aSlug)}-vs-${encodeURIComponent(bSlug)}`;
    document.title = title;
    setMeta("name", "description", `${titleA} vs ${titleB} compared on score, review criteria, pacing and time commitment.`);
    setMeta("property", "og:title", title);
    setMeta("property", "og:description", `${titleA} vs ${titleB} | AniWorth compares both titles on the same evidence.`);
    setMeta("property", "og:type", "article");
    setCanonical(new URL(canonicalPath, window.location.origin).href);
  }, [aSlug, bSlug, a.anime.data?.title, b.anime.data?.title]);

  const bothSelected = !!aSlug && !!bSlug;
  const loading =
    bothSelected &&
    (a.anime.isLoading || a.evaluation.isLoading || b.anime.isLoading || b.evaluation.isLoading);

  const metrics = useMemo(
    () => (bothSelected ? comparisonMetrics(a.evaluation.data, b.evaluation.data) : []),
    [bothSelected, a.evaluation.data, b.evaluation.data],
  );

  const catalogueFailed = a.anime.isError || b.anime.isError;
  const evaluationFailed = a.evaluation.isError || b.evaluation.isError;
  const retry = () => {
    for (const query of [a.anime, b.anime, a.evaluation, b.evaluation])
      if (query.isError) void query.refetch();
  };

  return (
    <main className="container page compare-page" aria-labelledby="compare-title">
      <div className="arena-kicker compare-eyebrow">ANIWORTH / ARENA</div>
      <h1 id="compare-title">Anime vs Anime</h1>
      <p className="lead">
        Two stories. One next watch. Compare their strengths, scores and the time they ask of you.
      </p>

      <div className="compare-pickers">
        <Picker label="Contender A" value={aSlug || ""} selectedTitle={a.anime.data?.title} onChange={setSlot("a")} />
        <span className="compare-vs" aria-hidden="true">vs</span>
        <Picker label="Contender B" value={bSlug || ""} selectedTitle={b.anime.data?.title} onChange={setSlot("b")} />
      </div>

      {!bothSelected && (
        <>
          <div className="compare-empty">
            <img src={catMark} alt="" width="64" height="64" />
            <div><strong>{aSlug || bSlug ? "One contender ready. Who is the rival?" : "Build your own matchup."}</strong>
              <p>Search and select two anime above, or open a duel below.</p></div>
          </div>
          <PopularDuels />
        </>
      )}

      {bothSelected && loading && <ArenaLoader label="Preparing the battle" />}

      {bothSelected && !loading && catalogueFailed && <div className="arena-notice" role="alert">
        <h2>We could not load {a.anime.isError && b.anime.isError ? "either contender" : a.anime.isError ? "contender A" : "contender B"}.</h2>
        <p>Try again or choose another anime above.</p><button type="button" onClick={retry}>Try again</button>
      </div>}

      {bothSelected && !loading && a.anime.data && b.anime.data && (
        <>
          <Reveal className="battle-hero">
            <FighterCard anime={a.anime.data} evaluation={a.evaluation.data} side="a" />
            {metrics.length ? <BattleScoreboard metrics={metrics} /> : <div className="battle-unavailable"><strong>VS</strong><p>Round results unavailable</p></div>}
            <FighterCard anime={b.anime.data} evaluation={b.evaluation.data} side="b" />
          </Reveal>
          {evaluationFailed && <div className="arena-notice" role="alert"><p>We could not load the evaluation for {a.evaluation.isError && b.evaluation.isError ? "either contender" : a.evaluation.isError ? "contender A" : "contender B"}. The available catalogue details are shown below.</p><button type="button" onClick={retry}>Retry evaluation</button></div>}
          <Reveal className={`arena-infographics${metrics.length ? "" : " single-graphic"}`}>
            {metrics.length > 0 && <ProfileRadar metrics={metrics} a={a.anime.data} b={b.anime.data} />}
            <WatchTime a={a.anime.data} b={b.anime.data} />
          </Reveal>
          {metrics.length > 0 && <section className="comparison-rounds" id="comparison-rounds" aria-labelledby="rounds-title">
            <Reveal className="rounds-intro">
              <span className="arena-kicker">The evidence, round by round</span>
              <h2 id="rounds-title" className="arena-tagline">{"Find your next watch.".split(" ").map((word, i) => <span key={i} style={{ transitionDelay: `${i * 90}ms` }}>{word} </span>)}<br />{"See what sets them apart.".split(" ").map((word, i) => <span key={i} style={{ transitionDelay: `${(i + 4) * 90}ms` }}>{word} </span>)}</h2>
              <p>Each round compares the same metric. The Worth It score is weighted separately. <Link to="/methodology">See the methodology ↗</Link></p>
            </Reveal>
            <div className="metrics-grid">{metrics.map((metric, index) => <Reveal key={`${aSlug}-${bSlug}-${metric.key}`}><MetricDuel metric={metric} index={index} a={a.anime.data!} b={b.anime.data!} /></Reveal>)}</div>
          </section>}
        </>
      )}
    </main>
  );
}
