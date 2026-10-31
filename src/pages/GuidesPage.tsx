import {
  useEffect,
  useMemo,
  useRef,
  useState,
  type CSSProperties,
  type KeyboardEvent,
} from "react";
import { Link } from "react-router-dom";
import {
  ArrowDown,
  ArrowUpRight,
  BookOpen,
  ChevronLeft,
  ChevronRight,
  Search,
  Sparkles,
  X,
} from "lucide-react";
import {
  guideCardBackground,
  guideCardKicker,
  guideCardMeta,
  guides,
  type Guide,
} from "../shared/guides";
import { GuideArtwork } from "./GuideArtwork";
import { setEditorialMetadata } from "../editorial-metadata";

const featured =
  guides.find((guide) => guide.slug === "anime-like-frieren") ?? guides[0];

const preferredCategories = [
  "Drama",
  "Action",
  "Fantasy",
  "Comedy",
  "Romance",
  "Mystery",
  "Sci-Fi",
  "Slice of Life",
  "Sports",
  "Horror",
  "Adventure",
  "Supernatural",
  "Thriller",
  "Music",
];

const categoryAccents = [
  "#ff8a65",
  "#ff6b35",
  "#c5e478",
  "#ffd166",
  "#ff8fab",
  "#8ecae6",
  "#90caf9",
  "#a8dadc",
  "#b8f2e6",
  "#ef6f6c",
  "#f4a261",
  "#cdb4db",
  "#a9def9",
  "#e4c1f9",
];

const categories = preferredCategories.filter(
  (category) =>
    guides.filter((guide) => guideCardMeta(guide).genres.includes(category))
      .length >= 3,
);

function categoryId(category: string) {
  return `guides-${category.toLowerCase().replace(/[^a-z0-9]+/g, "-")}`;
}

function GuideShelfCard({
  guide,
  index,
  category,
}: {
  guide: Guide;
  index: number;
  category: string;
}) {
  const meta = guideCardMeta(guide);
  const picks = guide.sections.flatMap((section) => section.picks ?? []).length;
  return (
    <li
      className="guides-shelf-item"
      style={
        {
          "--card-index": index,
          "--card-tilt": `${index % 2 ? 0.7 : -0.7}deg`,
        } as CSSProperties
      }
    >
      <Link
        className="guides-shelf-card"
        to={`/guides/${guide.slug}`}
        aria-label={guide.title}
      >
        <span className="guides-shelf-art">
          <img
            className="guides-shelf-fallback"
            src={guideCardBackground(guide)}
            alt=""
            width="1200"
            height="630"
            loading="lazy"
            decoding="async"
          />
          {meta.artTitle && (
            <GuideArtwork
              className="guides-shelf-anime"
              title={meta.artTitle}
              landscape
            />
          )}
          <span className="guides-shelf-category">{category}</span>
          <span className="guides-shelf-number" aria-hidden="true">
            {String(index + 1).padStart(2, "0")}
          </span>
        </span>
        <span className="guides-shelf-copy">
          <span className="guides-shelf-kicker">{guideCardKicker(guide)}</span>
          <strong>{meta.name}</strong>
          <span className="guides-shelf-subtitle">{meta.subtitle}</span>
          <span className="guides-shelf-footer">
            <span>{meta.genres.slice(0, 2).join(" · ")}</span>
            <span>
              {picks ? `${picks} picks` : "Read guide"}
              <ArrowUpRight size={16} aria-hidden="true" />
            </span>
          </span>
        </span>
      </Link>
    </li>
  );
}

function CategoryRail({
  category,
  categoryGuides,
  accent,
}: {
  category: string;
  categoryGuides: Guide[];
  accent: string;
}) {
  const sectionRef = useRef<HTMLElement>(null);
  const railRef = useRef<HTMLOListElement>(null);
  const [visible, setVisible] = useState(false);
  const [canMove, setCanMove] = useState({ previous: false, next: true });

  useEffect(() => {
    const section = sectionRef.current;
    if (!section || typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry?.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "120px", threshold: 0.1 },
    );
    observer.observe(section);
    return () => observer.disconnect();
  }, []);

  useEffect(() => {
    const rail = railRef.current;
    if (!rail) return;
    const update = () => {
      const maximum = rail.scrollWidth - rail.clientWidth;
      setCanMove({
        previous: rail.scrollLeft > 8,
        next: maximum > 8 && rail.scrollLeft < maximum - 8,
      });
    };
    update();
    rail.addEventListener("scroll", update, { passive: true });
    window.addEventListener("resize", update);
    return () => {
      rail.removeEventListener("scroll", update);
      window.removeEventListener("resize", update);
    };
  }, [categoryGuides.length]);

  const move = (direction: -1 | 1) => {
    const rail = railRef.current;
    if (!rail) return;
    rail.scrollBy({
      left: direction * Math.min(rail.clientWidth * 0.82, 920),
      behavior: "smooth",
    });
  };

  const handleRailKeys = (event: KeyboardEvent<HTMLOListElement>) => {
    if (event.key === "ArrowLeft") {
      event.preventDefault();
      move(-1);
    }
    if (event.key === "ArrowRight") {
      event.preventDefault();
      move(1);
    }
  };

  const headingId = `${categoryId(category)}-title`;
  return (
    <section
      ref={sectionRef}
      id={categoryId(category)}
      className={`guides-category${visible ? " is-visible" : ""}`}
      style={{ "--rail-accent": accent } as CSSProperties}
      aria-labelledby={headingId}
    >
      <header className="guides-category-head">
        <div>
          <span className="guides-category-label">Category</span>
          <h3 id={headingId}>{category}</h3>
          <span className="guides-category-count">
            {categoryGuides.length} curated {categoryGuides.length === 1 ? "route" : "routes"}
          </span>
        </div>
        <div className="guides-rail-controls" aria-label={`${category} carousel controls`}>
          <button
            type="button"
            aria-label={`Scroll ${category} guides left`}
            onClick={() => move(-1)}
            disabled={!canMove.previous}
          >
            <ChevronLeft size={20} aria-hidden="true" />
          </button>
          <button
            type="button"
            aria-label={`Scroll ${category} guides right`}
            onClick={() => move(1)}
            disabled={!canMove.next}
          >
            <ChevronRight size={20} aria-hidden="true" />
          </button>
        </div>
      </header>
      <ol
        ref={railRef}
        className="guides-horizontal-list"
        aria-label={`${category} guide cards`}
        tabIndex={0}
        onKeyDown={handleRailKeys}
      >
        {categoryGuides.map((guide, index) => (
          <GuideShelfCard
            guide={guide}
            index={index}
            category={category}
            key={`${category}-${guide.slug}`}
          />
        ))}
      </ol>
    </section>
  );
}

export default function GuidesPage() {
  const [query, setQuery] = useState("");
  const normalizedQuery = query.trim().toLowerCase();
  const searchResults = useMemo(
    () =>
      guides.filter((guide) => {
        const meta = guideCardMeta(guide);
        return `${meta.name} ${meta.subtitle} ${meta.genres.join(" ")}`
          .toLowerCase()
          .includes(normalizedQuery);
      }),
    [normalizedQuery],
  );

  const rows = useMemo(
    () =>
      normalizedQuery
        ? [
            {
              category: "Search results",
              guides: searchResults,
              accent: "#ff8a65",
            },
          ]
        : categories.map((category, index) => ({
            category,
            guides: guides.filter((guide) =>
              guideCardMeta(guide).genres.includes(category),
            ),
            accent: categoryAccents[index % categoryAccents.length]!,
          })),
    [normalizedQuery, searchResults],
  );

  useEffect(() => {
    setEditorialMetadata({
      title: "Anime guides | AniWorth",
      description: `Find your next anime with ${guides.length} spoiler aware guides. Explore curated recommendations by show, genre and mood.`,
      image: "/social/aniworth-guides.jpg",
      imageAlt: "AniWorth Guides wordmark on a dark green editorial background",
      type: "website",
    });
  }, []);

  return (
    <main className="guides-page">
      <section className="guides-world" aria-labelledby="guides-title">
        <div className="container guides-hero">
          <div className="guides-hero-copy">
            <div className="eyebrow">
              <span className="guides-status-dot" /> THE ANIWORTH FIELD GUIDE
            </div>
            <h1 id="guides-title">
              Great anime.
              <br />
              Your next <span className="guides-title-accent">obsession.</span>
            </h1>
            <p className="lead">
              The credits rolled. The feeling stayed. Find what comes next with
              handpicked routes from the worlds you love.
            </p>
            <div className="guides-hero-actions">
              <a className="guides-enter" href="#guide-archive">
                Browse by category <ArrowDown size={16} aria-hidden="true" />
              </a>
              <span className="guides-hero-note">
                <BookOpen size={14} aria-hidden="true" /> {guides.length} guides.
                Zero spoilers.
              </span>
            </div>
          </div>
          <Link
            className="guides-feature"
            to={`/guides/${featured.slug}`}
            aria-label={`Featured guide: ${featured.title}`}
          >
            <img
              className="guides-feature-fallback"
              src={guideCardBackground(featured)}
              alt=""
              width="1200"
              height="630"
              fetchPriority="high"
            />
            <GuideArtwork
              className="guides-feature-art"
              title={guideCardMeta(featured).name}
              landscape
              eager
            />
            <span className="guides-feature-shade" aria-hidden="true" />
            <span className="guides-feature-top">
              <span>
                <Sparkles size={12} aria-hidden="true" /> EDITOR’S PICK
              </span>
              <ArrowUpRight size={20} aria-hidden="true" />
            </span>
            <span className="guides-feature-copy">
              <small>BEYOND THE JOURNEY</small>
              <strong>
                Still thinking
                <br />
                about Frieren?
              </strong>
              <span>
                6 quiet fantasy journeys to try next
                <ArrowUpRight size={15} aria-hidden="true" />
              </span>
            </span>
          </Link>
        </div>
        <div className="container guides-hero-bottom">
          <span>GOOD STORIES DON’T END. THEY LEAD SOMEWHERE.</span>
          <span>
            SCROLL TO DISCOVER <ArrowDown size={12} aria-hidden="true" />
          </span>
        </div>
      </section>

      <section
        className="container guides-archive"
        id="guide-archive"
        aria-labelledby="guides-archive-title"
      >
        <header className="guides-library-head">
          <div>
            <div className="eyebrow">PICK A MOOD. FOLLOW THE SHELF.</div>
            <h2 id="guides-archive-title">
              Explore by category<span>.</span>
            </h2>
          </div>
          <span className="guides-library-meta">
            {categories.length} CATEGORIES · {guides.length} GUIDES
          </span>
        </header>

        <div className="guides-tools guides-category-tools">
          {!normalizedQuery && (
            <nav className="guides-category-jumps" aria-label="Jump to a guide category">
              {categories.map((category) => (
                <a href={`#${categoryId(category)}`} key={category}>
                  {category}
                </a>
              ))}
            </nav>
          )}
          <label className="guides-search">
            <Search size={16} aria-hidden="true" />
            <span className="guides-sr-only">Search guides</span>
            <input
              type="search"
              value={query}
              onChange={(event) => setQuery(event.target.value)}
              placeholder="Find your anime…"
            />
          </label>
        </div>

        <div className="guides-results-meta">
          <span role="status">
            {normalizedQuery
              ? `${searchResults.length} ${searchResults.length === 1 ? "guide" : "guides"} matching your search`
              : `${guides.length} guides across ${categories.length} categories`}
          </span>
          <span>SWIPE, SCROLL, OR USE THE ARROWS.</span>
        </div>

        {normalizedQuery && !searchResults.length ? (
          <div className="guides-empty">
            <Search size={28} aria-hidden="true" />
            <h3>No guides in this corner of the universe.</h3>
            <p>Try another title or browse every category.</p>
            <button
              className="guides-enter"
              type="button"
              onClick={() => setQuery("")}
            >
              <X size={15} aria-hidden="true" /> Clear search
            </button>
          </div>
        ) : (
          <div className="guides-category-stack">
            {rows.map((row) => (
              <CategoryRail
                category={row.category}
                categoryGuides={row.guides}
                accent={row.accent}
                key={row.category}
              />
            ))}
          </div>
        )}

        <aside className="guides-archive-cta">
          <div>
            <div className="eyebrow">A SCENE YOU CAN’T FORGET?</div>
            <h2>Some stories stay with you.</h2>
            <p>
              Remember the moment, but not the name? Describe it. We’ll help you
              find your way back.
            </p>
          </div>
          <button
            className="guides-enter"
            type="button"
            onClick={() => window.dispatchEvent(new Event("aniworth:memory"))}
          >
            Find a forgotten anime <ArrowUpRight size={16} aria-hidden="true" />
          </button>
        </aside>
      </section>
    </main>
  );
}
