import { useEffect, useRef, useState } from "react";
import { useAPI } from "../api";
import type { Anime } from "../shared/types";
import { findGuideAnime } from "../shared/guide-artwork";

type SearchResult = { items: Anime[] };

/** Loads a catalogue cover only when its artwork is close to the viewport. */
export function GuideArtwork({
  title,
  className,
  landscape = false,
  eager = false,
}: {
  title: string;
  className: string;
  landscape?: boolean;
  eager?: boolean;
}) {
  const host = useRef<HTMLSpanElement>(null);
  const [visible, setVisible] = useState(eager);
  const [failedSource, setFailedSource] = useState<string | null>(null);
  const result = useAPI<SearchResult>(
    `/search?q=${encodeURIComponent(title)}&limit=8`,
    visible,
  );

  useEffect(() => {
    const node = host.current;
    if (!node || eager) return;
    if (typeof IntersectionObserver === "undefined") {
      setVisible(true);
      return;
    }
    const observer = new IntersectionObserver(
      ([entry]) => {
        if (entry.isIntersecting) {
          setVisible(true);
          observer.disconnect();
        }
      },
      { rootMargin: "240px" },
    );
    observer.observe(node);
    return () => observer.disconnect();
  }, [eager]);

  const anime = findGuideAnime(title, result.data?.items ?? []);
  // Never substitute the first search result: it may belong to another anime.
  const source = landscape
    ? anime?.banner || anime?.poster
    : anime?.posterSmall || anime?.poster;

  return (
    <span className={className} ref={host} aria-hidden="true">
      {source && failedSource !== source && (
        <img
          src={source}
          alt=""
          loading={eager ? "eager" : "lazy"}
          decoding="async"
          onError={() => setFailedSource(source)}
        />
      )}
    </span>
  );
}
