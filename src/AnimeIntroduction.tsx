import { tr } from "./i18n";
import type { Anime } from "./shared/types";

export function AnimeIntroduction({ anime }: { anime: Anime }) {
  const synopsis = anime.synopsis.trim();
  const paragraph = synopsis
    .split(/\n\s*\n/)[0]
    .replace(/\s+/g, " ")
    .trim();
  // Quote only the opening of the source synopsis; no invented plot details.
  const opening =
    paragraph.length > 420
      ? paragraph
          .slice(0, 420)
          .replace(/\s+\S*$/, "")
          .trimEnd() + "…"
      : paragraph;
  const shortened = synopsis.replace(/\s+/g, " ") !== opening;
  return (
    <section
      className="anime-introduction"
      aria-label={tr("Introduction de l’anime")}
    >
      <h2>{tr("Introduction")}</h2>
      <p className="synopsis" dir="auto">
        {opening ||
          tr(
            "Introduction indisponible : cette source ne fournit pas de synopsis.",
          )}
      </p>
      {synopsis && (
        <>
          <small className="muted">
            {tr("Présentation issue du synopsis de la source.")}
          </small>
          {shortened && (
            <details key={anime.id}>
              <summary>{tr("Lire le synopsis complet")}</summary>
              <p className="synopsis" dir="auto">
                {synopsis}
              </p>
            </details>
          )}
        </>
      )}
    </section>
  );
}
