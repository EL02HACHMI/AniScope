import { Link } from "react-router-dom";
import { useAPI } from "./api";
import { AnimeCard, Loading, Notice } from "./components";
import { tr } from "./i18n";
import type { SearchResult } from "./shared/types";
import { DeferredImage } from "./DeferredImage";

type RailProps = {
  title: string;
  query: string;
  award?: boolean;
};

function Rail({ title, query, award = false }: RailProps) {
  const result = useAPI<SearchResult>(`/search?${query}&limit=12`);
  return (
    <section className={"home-rail" + (award ? " home-rail-awards" : "")}>
      <div className="home-rail-heading">
        <div>
          <div className="eyebrow">{award ? tr("LES ANIME PRIMÉS") : tr("À LA UNE")}</div>
          <h2>{title}</h2>
        </div>
        <Link to={"/search?" + query}>{tr("Tout explorer")}</Link>
      </div>
      {result.isLoading ? (
        <Loading cards />
      ) : result.isError ? (
        <Notice error>{tr("Cette sélection est momentanément indisponible.")}</Notice>
      ) : result.data?.items.length ? (
        <div className="home-rail-track" tabIndex={0} aria-label={title}>
          {result.data.items.map((anime) => (
            <div className="home-rail-card" key={anime.id}>
              {award && <span className="home-award-badge">{tr("Award-Winning")}</span>}
              {award && anime.banner && (
                <DeferredImage
                  className="home-award-backdrop"
                  src={anime.banner}
                  alt=""
                  loading="lazy"
                  decoding="async"
                  width="300"
                  height="428"
                  aria-hidden="true"
                />
              )}
              <AnimeCard anime={anime} deferPoster />
            </div>
          ))}
        </div>
      ) : (
        <Notice>{tr("Aucun titre disponible pour cette sélection.")}</Notice>
      )}
    </section>
  );
}

export function HomeDiscovery() {
  const year = new Date().getFullYear();
  return (
    <div className="home-discovery">
      <Rail
        title={tr("Les plus populaires maintenant")}
        query="sort=popular"
      />
      <Rail
        title={tr("Les sorties populaires de l’année")}
        query={`sort=popular&year=${year}`}
      />
      <Rail
        title={tr("Les mieux notés du catalogue")}
        query="sort=score"
      />
      <Rail
        title={tr("Les anime récompensés")}
        query="sort=score&genre=Award%20Winning"
        award
      />
    </div>
  );
}
