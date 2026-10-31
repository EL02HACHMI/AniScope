import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate, useParams, useSearchParams } from "react-router-dom";
import { useQuery } from "@tanstack/react-query";
import { api, useAPI } from "../api";
import { useDebounce } from "../components";
import { DetailArtwork } from "../detail/Infographics";
import type { AnimeEvaluation } from "../shared/evaluation";
import type { DecisionSignals } from "../shared/decision-signals";
import type { Anime } from "../shared/types";
import type { WorthScore } from "../shared/worth-score";
import catMark from "../assets/aniworth-cat-mark.png";
import "../detail/detail.css";
import "./compare.css";

type PublicAnime = Anime & { warnings?: string[] };
type EvaluationResponse = AnimeEvaluation & { worth?: WorthScore; decision?: DecisionSignals };

function slugOf(anime: PublicAnime) {
  return anime.publicPath ? anime.publicPath.replace(/^\/anime\//, "") : anime.id;
}

function useAnimeData(slug: string | null) {
  const path = slug ? `/anime/${encodeURIComponent(slug)}` : "";
  const anime = useQuery({
    queryKey: [path],
    queryFn: () => api<PublicAnime>(path),
    enabled: !!slug,
    staleTime: 30 * 60000,
  });
  const evaluation = useQuery({
    queryKey: [`${path}/evaluation`],
    queryFn: () => api<EvaluationResponse>(`${path}/evaluation`),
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
      api<{ items: PublicAnime[] }>(
        `/search?q=${encodeURIComponent(debounced)}&limit=6`,
      ),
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
                <small>
                  {anime.year || ""} · {anime.format}
                </small>
              </button>
            </li>
          ))}
        </ul>
      )}
      {value && <span className="compare-picker-selected">#{value}</span>}
    </div>
  );
}

interface Spell {
  key: string;
  name: string;
  group: "signal" | "criterion";
  a: number | null;
  b: number | null;
  scale: number;
}

function buildSpells(a: EvaluationResponse | undefined, b: EvaluationResponse | undefined): Spell[] {
  const spells: Spell[] = [];
  if (a?.worth && b?.worth) {
    for (const signal of a.worth.signals) {
      spells.push({
        key: `signal-${signal.key}`,
        name: signal.label,
        group: "signal",
        a: signal.score,
        b: b.worth.signals.find((s) => s.key === signal.key)?.score ?? null,
        scale: 100,
      });
    }
  }
  if (a && b) {
    for (const criterion of a.criteria) {
      spells.push({
        key: `criterion-${criterion.key}`,
        name: criterion.shortLabel,
        group: "criterion",
        a: criterion.score,
        b: b.criteria.find((c) => c.key === criterion.key)?.score ?? null,
        scale: 10,
      });
    }
  }
  return spells;
}

function winnerOf(a: number | null, b: number | null): "a" | "b" | "draw" | "none" {
  if (a == null || b == null) return "none";
  if (a === b) return "draw";
  return a > b ? "a" : "b";
}

function ArenaLoader({ label }: { label: string }) {
  return (
    <div className="arena-loader" role="status" aria-label={label}>
      <div className="arena-loader-mark">
        <img src={catMark} alt="AniWorth" width="96" height="96" />
        <span className="arena-loader-scan" aria-hidden="true" />
      </div>
      <strong>{label}</strong>
      <p>Loading both contenders…</p>
    </div>
  );
}

function SpellDuel({ spell, index }: { spell: Spell; index: number }) {
  const win = winnerOf(spell.a, spell.b);
  const aPct = spell.a == null ? 0 : Math.min(100, (spell.a / spell.scale) * 100);
  const bPct = spell.b == null ? 0 : Math.min(100, (spell.b / spell.scale) * 100);
  const result =
    win === "none"
      ? "Not enough data"
      : win === "draw"
        ? "Draw"
        : win === "a"
          ? "Title A wins"
          : "Title B wins";
  return (
    <article
      className={`spell spell-result-${win}`}
      style={{ animationDelay: `${index * 70}ms` }}
    >
      <header className="spell-head">
        <span className="spell-group">{spell.group}</span>
        <h4>{spell.name}</h4>
      </header>
      <div className="spell-duel">
        <div className="spell-side is-a">
          <span className="spell-meter" style={{ height: `${aPct}%` }} />
          <strong>{spell.a == null ? "—" : spell.a.toFixed(0)}</strong>
        </div>
        <div className="spell-vs" aria-hidden="true">
          <span>VS</span>
        </div>
        <div className="spell-side is-b">
          <span className="spell-meter" style={{ height: `${bPct}%` }} />
          <strong>{spell.b == null ? "—" : spell.b.toFixed(0)}</strong>
        </div>
      </div>
      <footer className="spell-result">{result}</footer>
    </article>
  );
}

function FighterPoster({ slug, data }: { slug: string; data: PublicAnime | undefined }) {
  return (
    <div className="vs-fighter">
      <div className="vs-poster">
        {data ? (
          <DetailArtwork src={data.poster} title={data.title || slug} />
        ) : (
          <div className="detail-artwork-fallback">…</div>
        )}
      </div>
      <div className="vs-fighter-copy">
        {data ? (
          <Link to={data.publicPath || `/anime/${slug}`}>{data.title}</Link>
        ) : (
          <strong>Loading…</strong>
        )}
        {data && (
          <small>
            {data.year || ""} · {data.format}
          </small>
        )}
      </div>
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
              <span className="duel-pair">
                <span className="duel-name">{duel.a.title}</span>
                <span className="duel-vs" aria-hidden="true">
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
    if (!aSlug || !bSlug) return;
    const titleA = a.anime.data?.title || aSlug;
    const titleB = b.anime.data?.title || bSlug;
    const title = `${titleA} vs ${titleB}: which is worth watching? — AniWorth`;
    const canonicalPath = `/compare/${encodeURIComponent(aSlug)}-vs-${encodeURIComponent(bSlug)}`;
    document.title = title;
    setMeta("name", "description", `${titleA} vs ${titleB} compared on score, review criteria, pacing and time commitment.`);
    setMeta("property", "og:title", title);
    setMeta("property", "og:description", `${titleA} vs ${titleB} — AniWorth compares both titles on the same evidence.`);
    setMeta("property", "og:type", "article");
    setCanonical(new URL(canonicalPath, window.location.origin).href);
  }, [aSlug, bSlug, a.anime.data?.title, b.anime.data?.title]);

  const bothSelected = !!aSlug && !!bSlug;
  const loading =
    bothSelected &&
    (a.anime.isLoading || a.evaluation.isLoading || b.anime.isLoading || b.evaluation.isLoading);

  const spells = useMemo(
    () => (bothSelected ? buildSpells(a.evaluation.data, b.evaluation.data) : []),
    [bothSelected, a.evaluation.data, b.evaluation.data],
  );

  const tally = useMemo(() => {
    let aw = 0;
    let bw = 0;
    let draws = 0;
    for (const spell of spells) {
      const w = winnerOf(spell.a, spell.b);
      if (w === "a") aw += 1;
      else if (w === "b") bw += 1;
      else if (w === "draw") draws += 1;
    }
    return { aw, bw, draws };
  }, [spells]);

  return (
    <main className="container page compare-page" aria-labelledby="compare-title">
      <div className="eyebrow">ANIWORTH / ARENA</div>
      <h1 id="compare-title">Anime vs anime</h1>
      <p className="lead">
        Two titles enter. Every criterion and signal becomes a spell — the better
        value wins the round.
      </p>

      <div className="compare-pickers">
        <Picker label="Contender A" value={aSlug || ""} onChange={setSlot("a")} />
        <span className="compare-vs" aria-hidden="true">vs</span>
        <Picker label="Contender B" value={bSlug || ""} onChange={setSlot("b")} />
      </div>

      {!bothSelected && (
        <>
          <div className="compare-empty panel">
            <p>Search and select two anime above to start the fight.</p>
          </div>
          <PopularDuels />
        </>
      )}

      {bothSelected && loading && <ArenaLoader label="Preparing the battle" />}

      {bothSelected && !loading && (
        <>
          <div className="vs-hero">
            <div className="vs-corner vs-corner-a">
              <FighterPoster slug={aSlug!} data={a.anime.data} />
            </div>
            <div className="vs-emblem">
              <span>VS</span>
            </div>
            <div className="vs-corner vs-corner-b">
              <FighterPoster slug={bSlug!} data={b.anime.data} />
            </div>
          </div>

          <div className="vs-scoreboard">
            <strong className="vs-score-a">{tally.aw}</strong>
            <span>spells won</span>
            <strong className="vs-score-draw">{tally.draws}</strong>
            <span>draws</span>
            <strong className="vs-score-b">{tally.bw}</strong>
            <span>spells won</span>
          </div>

          <div className="spells-grid">
            {spells.map((spell, index) => (
              <SpellDuel key={spell.key} spell={spell} index={index} />
            ))}
          </div>
        </>
      )}
    </main>
  );
}
