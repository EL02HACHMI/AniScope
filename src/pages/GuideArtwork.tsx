import { useEffect, useRef, useState } from "react";
import { useAPI } from "../api";
import type { Anime } from "../shared/types";

type SearchResult = { items: Anime[] };

/** Loads a catalogue cover only when its artwork is close to the viewport. */
export function GuideArtwork({
  title,
  className,
}: {
  title: string;
  className: string;
}) {
  const host = useRef<HTMLSpanElement>(null);
  const [visible, setVisible] = useState(false);
  const result = useAPI<SearchResult>(
    `/search?q=${encodeURIComponent(title)}&limit=8`,
    visible,
  );

  useEffect(() => {
    const node = host.current;
    if (!node) return;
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
  }, []);

  const normalized = title.toLocaleLowerCase().replace(/[^a-z0-9]/g, "");
  const anime = result.data?.items.find((item) =>
    [item.title, ...item.titles]
      .filter(Boolean)
      .some((candidate) => candidate.toLocaleLowerCase().replace(/[^a-z0-9]/g, "") === normalized),
  ) ?? result.data?.items[0];

  return (
    <span className={className} ref={host} aria-hidden="true">
      {anime?.poster && (
        <img src={anime.posterSmall || anime.poster} alt="" loading="lazy" decoding="async" />
      )}
    </span>
  );
}
