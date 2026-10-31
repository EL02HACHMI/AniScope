import { useEffect, useMemo, useState, type CSSProperties } from "react";
import { Link } from "react-router-dom";
import { ArrowDown, ArrowUpRight, BookOpen, Search, Sparkles, X } from "lucide-react";
import { guideCardBackground, guideCardKicker, guideCardMeta, guides, type Guide } from "../shared/guides";
import { GuideArtwork } from "./GuideArtwork";
import { setEditorialMetadata } from "../editorial-metadata";

const moods = ["All guides", "Action", "Fantasy", "Mystery", "Romance", "Comedy", "Sci-Fi", "Sports"];
const featured = guides.find((guide) => guide.slug === "anime-like-frieren") ?? guides[0];

function GuideCard({ guide, index }: { guide: Guide; index: number }) {
  const meta = guideCardMeta(guide);
  const picks = guide.sections.flatMap((section) => section.picks ?? []).length;
  return (
    <li className="guides-poster-item" style={{ "--i": index % 6 } as CSSProperties}>
      <Link className="guides-poster" to={`/guides/${guide.slug}`} aria-label={guide.title}>
        <img className="guides-poster-art" src={guideCardBackground(guide)} alt="" width="1200" height="630" loading="lazy" decoding="async" />
        {meta.artTitle && <GuideArtwork className="guides-poster-anime" title={meta.artTitle} landscape />}
        <span className="guides-poster-shade" aria-hidden="true" />
        <span className="guides-poster-watermark" aria-hidden="true">{meta.name}</span>
        <span className="guides-poster-content">
          <span className="guides-poster-kicker"><span>{guideCardKicker(guide)}</span><span>{String(index + 1).padStart(2, "0")} / FIELD NOTES</span></span>
          <span className="guides-poster-heading">
            <span className="guides-poster-title">{meta.name}</span>
            <span className="guides-poster-subtitle">{meta.subtitle}</span>
          </span>
          <span className="guides-poster-footer">
            <span className="guides-poster-tags">{meta.genres.join(" / ")}</span>
            <span className="guides-poster-count">{picks ? `${picks} picks` : "Read guide"} <ArrowUpRight size={15} aria-hidden="true" /></span>
          </span>
        </span>
      </Link>
    </li>
  );
}

export default function GuidesPage() {
  const [query, setQuery] = useState("");
  const [mood, setMood] = useState("All guides");
  const filtered = useMemo(() => guides.filter((guide) => {
    const meta = guideCardMeta(guide);
    const matchesMood = mood === "All guides" || meta.genres.some((genre) => genre.toLowerCase() === mood.toLowerCase());
    return matchesMood && `${meta.name} ${meta.subtitle} ${meta.genres.join(" ")}`.toLowerCase().includes(query.trim().toLowerCase());
  }), [query, mood]);

  useEffect(() => {
    setEditorialMetadata({
      title: "Anime guides | AniWorth",
      description: `Find your next anime with ${guides.length} spoiler-aware guides. Explore curated recommendations by show, genre and mood.`,
      image: "/social/aniworth-guides.jpg",
      imageAlt:
        "AniWorth Guides wordmark on a dark green editorial background",
      type: "website",
    });
  }, []);

  function resetFilters() { setQuery(""); setMood("All guides"); }

  return (
    <main className="guides-page">
      <section className="guides-world" aria-labelledby="guides-title">
        <div className="container guides-hero">
          <div className="guides-hero-copy">
            <div className="eyebrow"><span className="guides-status-dot" /> THE ANIWORTH FIELD GUIDE</div>
            <h1 id="guides-title">Great anime.<br />Your next <span className="guides-title-accent">obsession.</span></h1>
            <p className="lead">The credits rolled. The feeling stayed. Find what comes next with handpicked routes from the worlds you love.</p>
            <div className="guides-hero-actions">
              <a className="guides-enter" href="#guide-archive">Find your next watch <ArrowDown size={16} aria-hidden="true" /></a>
              <span className="guides-hero-note"><BookOpen size={14} aria-hidden="true" /> {guides.length} guides. Zero spoilers.</span>
            </div>
          </div>
          <Link className="guides-feature" to={`/guides/${featured.slug}`} aria-label={`Featured guide: ${featured.title}`}>
            <img className="guides-feature-fallback" src={guideCardBackground(featured)} alt="" width="1200" height="630" fetchPriority="high" />
            <GuideArtwork className="guides-feature-art" title={guideCardMeta(featured).name} landscape eager />
            <span className="guides-feature-shade" aria-hidden="true" />
            <span className="guides-feature-top"><span><Sparkles size={12} aria-hidden="true" /> EDITOR’S PICK</span><ArrowUpRight size={20} aria-hidden="true" /></span>
            <span className="guides-feature-copy"><small>BEYOND THE JOURNEY</small><strong>Still thinking<br />about Frieren?</strong><span>6 quiet fantasy journeys to try next <ArrowUpRight size={15} aria-hidden="true" /></span></span>
          </Link>
        </div>
        <div className="container guides-hero-bottom"><span>GOOD STORIES DON’T END. THEY LEAD SOMEWHERE.</span><span>SCROLL TO DISCOVER <ArrowDown size={12} aria-hidden="true" /></span></div>
      </section>

      <section className="container guides-archive" id="guide-archive" aria-labelledby="guides-archive-title">
        <header className="guides-library-head">
          <div><div className="eyebrow">A NEW WORLD IS ONE CLICK AWAY</div><h2 id="guides-archive-title">The watchlist starts here<span>.</span></h2></div>
          <span className="guides-library-meta">{guides.length} CURATED GUIDES</span>
        </header>
        <div className="guides-tools">
          <div className="guides-filters" role="group" aria-label="Filter guides by genre">
            {moods.map((item) => <button key={item} type="button" aria-pressed={mood === item} onClick={() => setMood(item)}>{item}</button>)}
          </div>
          <label className="guides-search"><Search size={16} aria-hidden="true" /><span className="guides-sr-only">Search guides</span><input type="search" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Find your anime…" /></label>
        </div>
        <div className="guides-results-meta"><span role="status">{filtered.length} {filtered.length === 1 ? "guide" : "guides"}{mood !== "All guides" ? ` / ${mood}` : " / All worlds"}</span><span>SPOILER-AWARE. ALWAYS.</span></div>
        {filtered.length ? <ol className="guides-poster-list">{filtered.map((guide, index) => <GuideCard guide={guide} index={index} key={guide.slug} />)}</ol> : <div className="guides-empty"><Search size={28} aria-hidden="true" /><h3>No guides in this corner of the universe.</h3><p>Try another title or explore a different genre.</p><button className="guides-enter" type="button" onClick={resetFilters}><X size={15} aria-hidden="true" /> Clear filters</button></div>}
        <aside className="guides-archive-cta"><div><div className="eyebrow">A SCENE YOU CAN’T FORGET?</div><h2>Some stories stay with you.</h2><p>Remember the moment, but not the name? Describe it. We’ll help you find your way back.</p></div><button className="guides-enter" type="button" onClick={() => window.dispatchEvent(new Event("aniworth:memory"))}>Find a forgotten anime <ArrowUpRight size={16} aria-hidden="true" /></button></aside>
      </section>
    </main>
  );
}
