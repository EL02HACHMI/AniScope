import { useEffect, useState } from "react";
import { useLocale } from "./i18n";
import adventure from "./assets/home-adventure-1672.webp";
import adventureSmall from "./assets/home-adventure-960.webp";
import city from "./assets/home-night-city-1672.webp";
import citySmall from "./assets/home-night-city-960.webp";
import fantasy from "./assets/home-fantasy-1672.webp";
import fantasySmall from "./assets/home-fantasy-960.webp";

const scenes = [
  { src: adventure, small: adventureSmall },
  { src: city, small: citySmall },
  { src: fantasy, small: fantasySmall },
];
const labels = {
  fr: {
    pause: "Pause",
    play: "Animer",
    scene: "Afficher le décor",
    group: "Décors animés",
  },
  en: {
    pause: "Pause",
    play: "Play",
    scene: "Show background",
    group: "Animated backgrounds",
  },
  ar: {
    pause: "إيقاف مؤقت",
    play: "تشغيل",
    scene: "عرض الخلفية",
    group: "الخلفيات المتحركة",
  },
};

export function HomeBackdrop() {
  const language = useLocale();
  const copy = labels[language];
  const [active, setActive] = useState(0);
  const [ready, setReady] = useState<number[]>([]);
  const [requested, setRequested] = useState<number[]>([0]);
  const [selection, setSelection] = useState<number | null>(null);
  const [paused, setPaused] = useState(false);
  const [reduced, setReduced] = useState(false);
  const [visible, setVisible] = useState(true);
  useEffect(() => {
    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const motion = () => setReduced(media.matches);
    const visibility = () => setVisible(!document.hidden);
    motion();
    visibility();
    media.addEventListener("change", motion);
    document.addEventListener("visibilitychange", visibility);
    return () => {
      media.removeEventListener("change", motion);
      document.removeEventListener("visibilitychange", visibility);
    };
  }, []);
  const stopped = paused || reduced || !visible;
  useEffect(() => {
    if (selection !== null && ready.includes(selection)) {
      setActive(selection);
      setSelection(null);
    }
  }, [ready, selection]);
  useEffect(() => {
    if (stopped || !ready.includes(active)) return;
    // Give the initial hero priority, then prefetch just the next scene before
    // its transition. Paused/reduced-motion users do not fetch hidden scenes.
    const timer = window.setTimeout(() => {
      const next = (active + 1) % scenes.length;
      setRequested((current) =>
        current.includes(next) ? current : [...current, next],
      );
    }, 6000);
    return () => window.clearTimeout(timer);
  }, [active, stopped, ready]);
  useEffect(() => {
    if (stopped || !ready.includes(active)) return;
    const timer = window.setInterval(() => {
      setActive((current) => {
        for (let offset = 1; offset < scenes.length; offset++) {
          const next = (current + offset) % scenes.length;
          if (ready.includes(next)) return next;
        }
        return current;
      });
    }, 8000);
    return () => window.clearInterval(timer);
  }, [stopped, ready, active]);
  return (
    <>
      <div className="home-backdrops" data-paused={stopped} aria-hidden="true">
        {scenes.map(({ src, small }, index) => (
          <img
            key={src}
            className={`search-backdrop home-slide${active === index ? " is-active" : ""}`}
            src={requested.includes(index) ? src : undefined}
            srcSet={
              requested.includes(index)
                ? `${small} 960w, ${src} 1672w`
                : undefined
            }
            sizes="100vw"
            alt=""
            width="1672"
            height="941"
            fetchPriority={index === 0 ? "high" : "low"}
            decoding="async"
            draggable={false}
            onLoad={() =>
              setReady((current) =>
                current.includes(index) ? current : [...current, index],
              )
            }
            onError={(event) => {
              if (
                index === 0 &&
                !event.currentTarget.src.endsWith("anime-search-bg.jpg")
              ) {
                event.currentTarget.removeAttribute("srcset");
                event.currentTarget.src = "/assets/anime-search-bg.jpg";
              }
            }}
          />
        ))}
      </div>
      <div className="home-scene-controls" role="group" aria-label={copy.group}>
        {scenes.map(({ src }, index) => (
          <button
            key={src}
            type="button"
            className="home-scene-dot"
            aria-label={`${copy.scene} ${index + 1}`}
            aria-pressed={active === index}
            aria-busy={selection === index}
            onClick={() => {
              setRequested((current) =>
                current.includes(index) ? current : [...current, index],
              );
              setSelection(index);
            }}
          >
            <span />
          </button>
        ))}
        {!reduced && (
          <button
            type="button"
            className="home-scene-pause"
            onClick={() => setPaused(!paused)}
          >
            {paused ? copy.play : copy.pause}
          </button>
        )}
      </div>
    </>
  );
}
