import { useEffect, useState } from "react";
import { useLocale } from "./i18n";

const scenes = [
  "/assets/home-adventure.webp",
  "/assets/home-night-city.webp",
  "/assets/home-fantasy.webp",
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
    if (stopped || ready.length < 2) return;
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
  }, [stopped, ready]);
  return (
    <>
      <div className="home-backdrops" data-paused={stopped} aria-hidden="true">
        {scenes.map((src, index) => (
          <img
            key={src}
            className={`search-backdrop home-slide${active === index ? " is-active" : ""}`}
            src={src}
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
              )
                event.currentTarget.src = "/assets/anime-search-bg.jpg";
            }}
          />
        ))}
      </div>
      <div className="home-scene-controls" role="group" aria-label={copy.group}>
        {scenes.map((src, index) => (
          <button
            key={src}
            type="button"
            className="home-scene-dot"
            aria-label={`${copy.scene} ${index + 1}`}
            aria-pressed={active === index}
            disabled={!ready.includes(index)}
            onClick={() => setActive(index)}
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
