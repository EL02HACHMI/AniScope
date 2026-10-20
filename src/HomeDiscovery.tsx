import { Link } from "react-router-dom";
import { ArrowRight, Brain, Sparkles } from "lucide-react";
import { useAPI } from "./api";
import { AnimeCard, Loading, Notice } from "./components";
import { tr } from "./i18n";
import type { SearchResult } from "./shared/types";
import { openFunTool } from "./FloatingTools";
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

function ToolTeasers() {
  return (
    <section className="home-tools" aria-labelledby="home-tools-title">
      <div className="home-tools-heading">
        <div className="eyebrow">{tr("MORE WAYS TO FIND YOUR NEXT ANIME")}</div>
        <h2 id="home-tools-title">{tr("Not sure what to watch? Play a little.")}</h2>
      </div>
      <div className="home-tools-grid">
        <button
          type="button"
          className="home-tool-card home-tool-story"
          onClick={() => openFunTool("story")}
        >
          <span className="home-tool-orb" aria-hidden="true">
            <Sparkles size={22} />
          </span>
          <span className="home-tool-eyebrow">{tr("YOUR NEXT STORY")}</span>
          <strong>{tr("Describe the story you want.")}</strong>
          <small>
            {tr(
              "A vibe, a world, a kind of hero — we will find stories that fit.",
            )}
          </small>
          <span className="home-tool-cta">
            {tr("Tell us your mood")}
            <ArrowRight size={16} aria-hidden="true" />
          </span>
        </button>
        <button
          type="button"
          className="home-tool-card home-tool-memory"
          onClick={() => openFunTool("memory")}
        >
          <span className="home-tool-orb" aria-hidden="true">
            <Brain size={22} />
          </span>
          <span className="home-tool-eyebrow">{tr("BY MEMORY")}</span>
          <strong>{tr("Half-remembered? We will find it.")}</strong>
          <small>
            {tr("A scene, a character, a song… Any clue can lead back.")}
          </small>
          <span className="home-tool-cta">
            {tr("Search by memory")}
            <ArrowRight size={16} aria-hidden="true" />
          </span>
        </button>
      </div>
    </section>
  );
}

export function HomeDiscovery() {
  const year = new Date().getFullYear();
  return (
    <div className="home-discovery">
      <ToolTeasers />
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
