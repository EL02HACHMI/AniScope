import { tr } from "./i18n";
import type { Anime } from "./shared/types";
import type { ReactNode } from "react";

const markdownToken =
  /(\[!\[([\s\S]*?)\]\((https?:\/\/[^)\s]+)\)\]\((https?:\/\/[^)\s]+)\)|!\[([\s\S]*?)\]\((https?:\/\/[^)\s]+)\)|\[([\s\S]*?)\]\((https?:\/\/[^)\s]+)\))/g;

function renderMarkdownToken(token: string, key: number): ReactNode {
  const linkedImage = token.match(
    /^\[!\[([\s\S]*?)\]\((https?:\/\/[^)\s]+)\)\]\((https?:\/\/[^)\s]+)\)$/,
  );
  if (linkedImage)
    return (
      <a key={key} href={linkedImage[3]} target="_blank" rel="noreferrer">
        <img
          className="synopsis-inline-image"
          src={linkedImage[2]}
          alt={linkedImage[1]}
          loading="lazy"
        />
      </a>
    );
  const image = token.match(
    /^!\[([\s\S]*?)\]\((https?:\/\/[^)\s]+)\)$/,
  );
  if (image)
    return (
      <img
        key={key}
        className="synopsis-inline-image"
        src={image[2]}
        alt={image[1]}
        loading="lazy"
      />
    );
  const link = token.match(/^\[([\s\S]*?)\]\((https?:\/\/[^)\s]+)\)$/);
  if (link)
    return (
      <a key={key} href={link[2]} target="_blank" rel="noreferrer">
        {link[1]}
      </a>
    );
  return token;
}

export function renderSynopsis(value: string): ReactNode {
  const rendered: ReactNode[] = [];
  let cursor = 0;
  let match: RegExpExecArray | null;
  markdownToken.lastIndex = 0;
  while ((match = markdownToken.exec(value))) {
    if (match.index > cursor) rendered.push(value.slice(cursor, match.index));
    rendered.push(renderMarkdownToken(match[0], rendered.length));
    cursor = match.index + match[0].length;
  }
  if (cursor < value.length) rendered.push(value.slice(cursor));
  return rendered.length ? rendered : value;
}

export function AnimeIntroduction({
  anime,
  compact = false,
}: {
  anime: Anime;
  compact?: boolean;
}) {
  const synopsis = anime.synopsis.trim();
  const paragraph = synopsis
    .split(/\n\s*\n/)[0]
    .replace(/\s+/g, " ")
    .trim();
  // Quote only the opening of the source synopsis; no invented plot details.
  const opening =
    paragraph.length > (compact ? 260 : 420)
      ? paragraph
          .slice(0, compact ? 260 : 420)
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
        {opening ? renderSynopsis(opening) :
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
                {renderSynopsis(synopsis)}
              </p>
            </details>
          )}
        </>
      )}
    </section>
  );
}
