import { tr, intlLocale } from "./i18n";
import { useEffect, useId, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import { useAPI } from "./api";
import type { Anime, SearchResult } from "./shared/types";
import { animeHref } from "./shared/slug";
import { DeferredImage } from "./DeferredImage";
export function useDebounce(value: string, ms = 350) {
  const [debounced, set] = useState(value);
  useEffect(() => {
    const id = setTimeout(() => set(value), ms);
    return () => clearTimeout(id);
  }, [value, ms]);
  return debounced;
}
export function SearchBox({
  large = false,
  compact = false,
  placeholder,
}: {
  large?: boolean;
  compact?: boolean;
  placeholder?: string;
}) {
  const [value, set] = useState("");
  const [open, show] = useState(false);
  const [active, select] = useState(-1);
  const debounced = useDebounce(value);
  const navigate = useNavigate();
  const id = useId();
  const query = useAPI<SearchResult>(
    `/search?q=${encodeURIComponent(debounced)}&limit=6`,
    debounced.trim().length >= 2 && open,
  );
  const items = query.data?.items || [];
  const go = (url: string) => {
    show(false);
    set("");
    navigate(url);
  };
  return (
    <div
      className={
        "searchbox " +
        (large ? "searchbox-large " : "") +
        (compact ? "searchbox-compact" : "")
      }
    >
      <form
        role="search"
        onSubmit={(e) => {
          e.preventDefault();
          if (active >= 0 && items[active]) go(animeHref(items[active]));
          else if (value.trim())
            go("/search?q=" + encodeURIComponent(value.trim()));
        }}
      >
        <input
          aria-label={tr("Rechercher un anime")}
          role="combobox"
          aria-expanded={open && !!items.length}
          aria-controls={id}
          aria-autocomplete="list"
          aria-activedescendant={active >= 0 ? `${id}-${active}` : undefined}
          value={value}
          onChange={(e) => {
            set(e.target.value);
            show(true);
            select(-1);
          }}
          onFocus={() => show(true)}
          onBlur={() => setTimeout(() => show(false), 180)}
          placeholder={
            placeholder ||
            tr("Un titre, un univers, votre prochain coup de c\u0153ur\u2026")
          }
          onKeyDown={(e) => {
            if (e.key === "ArrowDown") {
              e.preventDefault();
              select((x) => Math.min(x + 1, items.length - 1));
            }
            if (e.key === "ArrowUp") {
              e.preventDefault();
              select((x) => Math.max(-1, x - 1));
            }
            if (e.key === "Escape") show(false);
          }}
        />
        <button aria-label={tr("Lancer la recherche")} type="submit">
          {tr("Rechercher")}
        </button>
      </form>
      {open && debounced.length >= 2 && (
        <div className="suggestions" id={id} role="listbox">
          {query.isLoading ? (
            <p>{tr("Recherche en cours\u2026")}</p>
          ) : query.isError ? (
            <p>{tr("Recherche indisponible. R\u00E9essayez.")}</p>
          ) : query.data?.availability === "not_configured" ? (
            <div className="catalog-blocked">
              <p>
                {tr(
                  "Recherche indisponible : aucune source de catalogue configurée.",
                )}
              </p>
              <Link to="/sources" onMouseDown={(e) => e.preventDefault()}>
                {tr("Vérifier les sources")}
              </Link>
            </div>
          ) : items.length ? (
            items.map((a, i) => (
              <button
                key={a.id}
                id={`${id}-${i}`}
                role="option"
                aria-selected={i === active}
                className={i === active ? "selected" : ""}
                onMouseDown={(e) => e.preventDefault()}
                onClick={() => go(animeHref(a))}
              >
                {a.poster && (
                  <img
                    src={a.posterSmall || a.poster}
                    alt={tr("Affiche de {0}", [a.title])}
                    width="48"
                    height="68"
                    loading="lazy"
                  />
                )}
                <span>
                  {a.title}
                  <small>
                    {a.year || tr("Ann\u00E9e inconnue")} · {tr(a.format)}
                  </small>
                </span>
              </button>
            ))
          ) : (
            <p>
              {tr("Aucun r\u00E9sultat disponible.")}{" "}
              <Link to="/sources">{tr("V\u00E9rifier les sources")}</Link>
            </p>
          )}
        </div>
      )}
    </div>
  );
}
export function AnimeCard({ anime: a, deferPoster = false }: { anime: Anime; deferPoster?: boolean }) {
  const score = a.scores[0];
  const Poster = deferPoster ? DeferredImage : "img";
  return (
    <Link
      to={animeHref(a)}
      className="anime-card"
      aria-label={tr("Voir les détails de {0}", [a.title])}
    >
      <div className="poster">
        {a.poster ? (
          <Poster
            src={a.posterSmall || a.poster}
            alt={tr("Affiche de {0}", [a.title])}
            width="300"
            height="428"
            loading="lazy"
            decoding="async"
          />
        ) : (
          <div className="poster-empty">{a.title.slice(0, 1)}</div>
        )}
        {a.format !== "UNKNOWN" && (
          <span className="poster-format">{tr(a.format)}</span>
        )}
        <span className="anime-card-tooltip">
          {a.episodes ? tr("{0} épisodes", [a.episodes]) : tr("Épisodes non fournis")}
          {score && ` · ${score.value}/${score.scale}`}
          <span>{tr("Voir les détails")}</span>
        </span>
      </div>
      {(a.year || a.genres[0]) && (
        <div className="card-meta">
          {a.year && (
            <span>
              {a.year.toLocaleString(intlLocale(), { useGrouping: false })}
            </span>
          )}
          {a.genres[0] && <span>{tr(a.genres[0])}</span>}
        </div>
      )}
      <h3>{a.title}</h3>
      {!!a.scores.length && (
        <div className="card-score">
          {a.scores.length ? (
            <>
              <b>{a.scores[0].value.toLocaleString(intlLocale())}</b>
              <span>
                /{a.scores[0].scale.toLocaleString(intlLocale())} ·{" "}
                {a.scores[0].provider === "anilist"
                  ? "AniList"
                  : a.scores[0].provider === "tenrai"
                    ? "MAL · Tenrai"
                    : a.scores[0].provider === "jikan"
                      ? "MAL · Jikan"
                      : a.scores[0].provider === "community"
                        ? "AniWorth"
                          : a.scores[0].provider === "kitsu"
                            ? "Kitsu"
                          : "MAL"}
              </span>
            </>
          ) : (
            <span>{tr("Note non disponible")}</span>
          )}
        </div>
      )}
    </Link>
  );
}
export function AnimeGrid({ items }: { items: Anime[] }) {
  return (
    <div className="anime-grid">
      {items.map((a) => (
        <AnimeCard key={a.id} anime={a} />
      ))}
    </div>
  );
}
export function Loading({ cards = false }: { cards?: boolean }) {
  return (
    <div
      role="status"
      aria-label={tr("Chargement")}
      className={cards ? "anime-grid" : "loading"}
    >
      {cards ? (
        Array.from({ length: 6 }, (_, i) => (
          <div key={i} className="skeleton skeleton-card" />
        ))
      ) : (
        <>
          <span className="spinner" />
          {tr("Chargement des donn\u00E9es\u2026") + " "}
        </>
      )}
    </div>
  );
}
export function SkeletonCard() {
  return <div className="skeleton skeleton-card" aria-hidden="true" />;
}
export function ReviewSkeleton() {
  return (
    <div className="reviews-grid" aria-hidden="true">
      {Array.from({ length: 3 }, (_, i) => (
        <div className="skeleton skeleton-review" key={i} />
      ))}
    </div>
  );
}
export function Notice({
  children,
  error = false,
}: {
  children: React.ReactNode;
  error?: boolean;
}) {
  return (
    <div
      role={error ? "alert" : "status"}
      className={"notice " + (error ? "notice-error" : "")}
    >
      <div>{typeof children === "string" ? tr(children) : children}</div>
    </div>
  );
}
export function Empty({
  title = tr("Les d\u00E9couvertes commencent ici"),
  text = tr(
    "Connectez une source autoris\u00E9e pour explorer les titres, leurs notes et les avis disponibles.",
  ),
}: {
  title?: string;
  text?: string;
}) {
  return (
    <div className="empty">
      <h3>{title}</h3>
      <p>{text}</p>
      <Link className="button secondary" to="/sources">
        {tr("Sources et configuration") + " "}
      </Link>
    </div>
  );
}
export function Pager({
  page,
  next,
  onChange,
}: {
  page: number;
  next: boolean;
  onChange: (n: number) => void;
}) {
  return (
    <nav className="pager" aria-label={tr("Pagination")}>
      <button disabled={page <= 1} onClick={() => onChange(page - 1)}>
        {tr("Pr\u00E9c\u00E9dent") + " "}
      </button>
      <span>
        {tr("Page") + " "}
        {page.toLocaleString(intlLocale())}
      </span>
      <button disabled={!next} onClick={() => onChange(page + 1)}>
        {tr("Suivant") + " "}
      </button>
    </nav>
  );
}
export function SectionHeading({
  eyebrow,
  title,
  link,
}: {
  eyebrow: string;
  title: string;
  link?: string;
}) {
  return (
    <div className="section-heading">
      <div>
        <div className="eyebrow">{eyebrow}</div>
        <h2>{title}</h2>
      </div>
      {link && (
        <Link className="text-link" to={link}>
          {tr("Tout explorer") + " "}
        </Link>
      )}
    </div>
  );
}
