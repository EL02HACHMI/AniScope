import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import {
  ArrowRight,
  ArrowLeft,
  RotateCw,
  X,
  Check,
  Eye,
  Search,
  Plus,
  Volume2,
  VolumeX,
  LoaderCircle,
} from "lucide-react";
import { api, ApiError, useAPI, type Config } from "./api";
import { tr } from "./i18n";
import { animeHref } from "./shared/slug";
import type { Anime, SearchResult } from "./shared/types";
import type { RoulettePreferences } from "./shared/roulette";
import { playSpinStart, playWinFanfare } from "./rouletteSound";
import rouletteLogo from "./assets/tools/roulette-logo.webp";
import "./roulette.css";

const defaultPreferences: RoulettePreferences = {
  genres: [],
  format: "any",
  length: "any",
  priority: "popular",
  mood: "",
  excludeIds: [],
  watchedIds: [],
  yearFrom: null,
  yearTo: null,
};
const genres = [
  "Action",
  "Adventure",
  "Fantasy",
  "Romance",
  "Comedy",
  "Drama",
  "Mystery",
  "Sci-Fi",
  "Thriller",
  "Horror",
  "Sports",
  "Slice of Life",
];
const placeholderLabels = [
  "Action",
  "Fantasy",
  "Mystery",
  "Romance",
  "Sci-Fi",
  "Adventure",
  "Comedy",
  "Drama",
  "Sports",
  "Thriller",
  "Horror",
  "Slice of Life",
];
const palette = [
  "#f06b45",
  "#543d68",
  "#a35553",
  "#343f65",
  "#bb7844",
  "#4f4a70",
  "#914859",
  "#423b58",
  "#7d4a3d",
  "#5c5273",
  "#8a5a4e",
  "#3d3a55",
];
const storageKey = "aniworth.roulette.preferences.v1";
const watchedKey = "aniworth.roulette.watched.v1";
const soundKey = "aniworth.roulette.sound.v1";
type Stage =
  "quiz" | "loading" | "ready" | "spinning" | "result" | "empty" | "error";
type Selection = { items: Anime[]; considered: number; partial: boolean; aiAssisted?: boolean; aiFallback?: boolean; reasons?: Record<string, string>; sessionId?: string | null };
type WatchedEntry = { id: string; title: string };
type Era = { from: string; to: string };
function randomIndex(count: number) {
  const values = new Uint32Array(1),
    limit = Math.floor(4294967296 / count) * count;
  do {
    crypto.getRandomValues(values);
  } while (values[0] >= limit);
  return values[0] % count;
}
function point(angle: number, radius: number) {
  const radians = (angle * Math.PI) / 180;
  return [250 + Math.cos(radians) * radius, 250 + Math.sin(radians) * radius];
}
function sector(index: number, count: number) {
  const start = -90 + (index * 360) / count,
    end = start + 360 / count;
  const a = point(start, 244),
    b = point(end, 244);
  return `M250,250 L${a[0]},${a[1]} A244,244 0 ${360 / count > 180 ? 1 : 0} 1 ${b[0]},${b[1]} Z`;
}
function loadWatched(): WatchedEntry[] {
  try {
    const parsed: unknown = JSON.parse(localStorage.getItem(watchedKey) || "[]");
    if (!Array.isArray(parsed)) return [];
    return parsed
      .filter(
        (entry): entry is WatchedEntry =>
          !!entry &&
          typeof entry === "object" &&
          typeof (entry as WatchedEntry).id === "string" &&
          typeof (entry as WatchedEntry).title === "string",
      )
      .slice(0, 600);
  } catch {
    return [];
  }
}
function saveWatched(entries: WatchedEntry[]) {
  try {
    localStorage.setItem(watchedKey, JSON.stringify(entries.slice(0, 600)));
  } catch {
    /* Storage is optional. */
  }
}

function Fireworks({ burstKey }: { burstKey: string }) {
  const canvas = useRef<HTMLCanvasElement>(null);
  useEffect(() => {
    const element = canvas.current;
    if (!element) return;
    const context = element.getContext("2d");
    if (!context) return;
    const dpr = Math.min(window.devicePixelRatio || 1, 2);
    const width = element.clientWidth,
      height = element.clientHeight;
    element.width = width * dpr;
    element.height = height * dpr;
    context.scale(dpr, dpr);
    type Particle = {
      x: number; y: number; vx: number; vy: number;
      life: number; decay: number; hue: number; size: number;
    };
    let particles: Particle[] = [];
    let raf = 0;
    let last = performance.now();
    const start = last;
    const hues = [18, 35, 320, 265, 8];
    const burst = () => {
      const x = width * (0.15 + Math.random() * 0.7),
        y = height * (0.1 + Math.random() * 0.45),
        hue = hues[randomIndex(hues.length)];
      for (let i = 0; i < 44; i++) {
        const angle = (Math.PI * 2 * i) / 44 + Math.random() * 0.2,
          speed = 60 + Math.random() * 140;
        particles.push({
          x, y,
          vx: Math.cos(angle) * speed,
          vy: Math.sin(angle) * speed,
          life: 1,
          decay: 0.55 + Math.random() * 0.5,
          hue: hue + Math.random() * 30 - 15,
          size: 1.2 + Math.random() * 2.2,
        });
      }
    };
    burst();
    const schedule = [400, 850, 1300, 1750, 2200].map((offset) => start + offset);
    const frame = (now: number) => {
      const dt = Math.min((now - last) / 1000, 0.05);
      last = now;
      context.clearRect(0, 0, width, height);
      context.globalCompositeOperation = "lighter";
      while (schedule.length && now >= schedule[0]) {
        schedule.shift();
        burst();
      }
      particles = particles.filter((p) => p.life > 0);
      for (const p of particles) {
        p.life -= dt * p.decay * 0.85;
        p.vy += 160 * dt;
        p.vx *= 0.985;
        p.x += p.vx * dt;
        p.y += p.vy * dt;
        context.globalAlpha = Math.max(p.life, 0);
        context.fillStyle = `hsl(${p.hue} 100% ${55 + p.life * 25}%)`;
        context.beginPath();
        context.arc(p.x, p.y, p.size, 0, Math.PI * 2);
        context.fill();
      }
      context.globalAlpha = 1;
      context.globalCompositeOperation = "source-over";
      if (now - start < 3400) raf = requestAnimationFrame(frame);
      else context.clearRect(0, 0, width, height);
    };
    raf = requestAnimationFrame(frame);
    return () => cancelAnimationFrame(raf);
  }, [burstKey]);
  return <canvas ref={canvas} className="roulette-fireworks" aria-hidden="true" />;
}

function RouletteDialog() {
  const dialog = useRef<HTMLDialogElement>(null),
    timer = useRef<ReturnType<typeof setTimeout> | null>(null),
    request = useRef<AbortController | null>(null);
  const [step, setStep] = useState(0),
    [stage, setStage] = useState<Stage>("quiz"),
    [preferences, setPreferences] =
      useState<RoulettePreferences>(defaultPreferences),
    [era, setEra] = useState<Era>({ from: "", to: "" });
  const [pool, setPool] = useState<Anime[]>([]),
    [drawn, setDrawn] = useState<string[]>([]),
    [winner, setWinner] = useState<Anime | null>(null),
    [rotation, setRotation] = useState(0),
    [error, setError] = useState(""),
    [errorCode, setErrorCode] = useState(""),
    [rouletteSessionId, setRouletteSessionId] = useState<string | null>(null),
    [partial, setPartial] = useState(false),
    [aiAssisted, setAiAssisted] = useState(false),
    [aiFallback, setAiFallback] = useState(false),
    [reasons, setReasons] = useState<Record<string, string>>({}),
    [reduced, setReduced] = useState(false),
    [watched, setWatched] = useState<WatchedEntry[]>(() => loadWatched()),
    [watchedSearch, setWatchedSearch] = useState(""),
    [watchedResults, setWatchedResults] = useState<Anime[]>([]),
    [soundOn, setSoundOn] = useState(() => {
      try {
        return localStorage.getItem(soundKey) !== "off";
      } catch {
        return true;
      }
    });
  const config = useAPI<Config>("/config");
  const duration = reduced ? 180 : 5200;
  const currentYear = new Date().getFullYear() + 1;
  const years = Array.from(
    { length: currentYear - 1960 + 1 },
    (_, i) => currentYear - i,
  );
  const options = genres.filter(
    (g) =>
      !config.data?.genres.length ||
      config.data.genres.includes(g) ||
      (g === "Thriller" && config.data.genres.includes("Suspense")),
  );
  useEffect(() => {
    const media = matchMedia("(prefers-reduced-motion: reduce)");
    setReduced(media.matches);
    const change = () => setReduced(media.matches);
    media.addEventListener("change", change);
    return () => {
      media.removeEventListener("change", change);
      if (timer.current) clearTimeout(timer.current);
      request.current?.abort();
    };
  }, []);
  // Catalogue-wide search that feeds the watched-anime library.
  useEffect(() => {
    if (stage !== "quiz" || step !== 0) return;
    const controller = new AbortController();
    const launch = setTimeout(() => {
      api<SearchResult>(
        `/search?q=${encodeURIComponent(watchedSearch.trim())}&limit=8&sort=popular`,
        { signal: controller.signal },
      )
        .then((result) => setWatchedResults(result.items || []))
        .catch(() => {
          /* The library keeps whatever is already selected. */
        });
    }, 320);
    return () => {
      clearTimeout(launch);
      controller.abort();
    };
  }, [watchedSearch, stage, step]);
  function open() {
    try {
      const stored = JSON.parse(localStorage.getItem(storageKey) || "null");
      if (
        stored &&
        Array.isArray(stored.genres) &&
        stored.genres.length > 0 &&
        stored.genres.length <= 3 &&
        stored.genres.every(
          (genre: unknown) =>
            typeof genre === "string" && genres.includes(genre),
        ) &&
        ["any", "series", "movie"].includes(stored.format) &&
        ["any", "short", "long"].includes(stored.length) &&
        ["popular", "score", "wildcard"].includes(stored.priority)
      ) {
        setPreferences({
          genres: stored.genres,
          format: stored.format,
          length: stored.length,
          priority: stored.priority,
          mood: typeof stored.mood === "string" ? stored.mood.slice(0, 400) : "",
          excludeIds: [],
          watchedIds: [],
          yearFrom: null,
          yearTo: null,
        });
        setEra({
          from:
            Number.isInteger(stored.yearFrom) &&
            stored.yearFrom >= 1960 &&
            stored.yearFrom <= currentYear
              ? String(stored.yearFrom)
              : "",
          to:
            Number.isInteger(stored.yearTo) &&
            stored.yearTo >= 1960 &&
            stored.yearTo <= currentYear
              ? String(stored.yearTo)
              : "",
        });
      }
    } catch {
      /* A guest can still use the picker without storage. */
    }
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
  }
  // The floating "THE NEXT EPISODE IS FATE" orb opens this dialog on any page.
  const openRef = useRef(open);
  openRef.current = open;
  useEffect(() => {
    const handler = () => openRef.current();
    window.addEventListener("aniworth:roulette", handler);
    return () => window.removeEventListener("aniworth:roulette", handler);
  }, []);
  function close() {
    if (timer.current) clearTimeout(timer.current);
    request.current?.abort();
    setRouletteSessionId(null);
    if (stage === "spinning" || stage === "loading" || stage === "ready") {
      setStage("quiz");
      setStep(0);
      setPool([]);
      setWinner(null);
      setRotation(0);
    }
    dialog.current?.close();
  }
  function spin(items = pool, already = drawn) {
    const eligible = items
      .map((a, i) => ({ a, i }))
      .filter(({ a }) => !already.includes(a.id));
    if (!eligible.length) {
      void prepare(true);
      return;
    }
    const chosen = eligible[randomIndex(eligible.length)];
    const target = (360 - ((chosen.i + 0.5) * 360) / items.length) % 360;
    const delta = (target - (rotation % 360) + 360) % 360;
    setWinner(null);
    setStage("spinning");
    setRotation(
      rotation +
        (reduced ? 0 : 360 * (5 + randomIndex(3))) +
        (reduced && delta > 180 ? delta - 360 : delta),
    );
    if (soundOn) playSpinStart();
    timer.current = setTimeout(() => {
      setWinner(chosen.a);
      setDrawn((previous) => [...previous, chosen.a.id].slice(-50));
      setStage("result");
      if (soundOn) playWinFanfare();
    }, duration + 40);
  }
  async function prepare(continueSession = false) {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setStage("loading");
    setError("");
    setErrorCode("");
    setWinner(null);
    try {
      const result = await api<Selection>("/roulette", {
        method: "POST",
        body: JSON.stringify({
          ...preferences,
          excludeIds: drawn,
          watchedIds: watched.map((entry) => entry.id),
          ...(continueSession && rouletteSessionId
            ? { sessionId: rouletteSessionId }
            : {}),
          ...(era.from ? { yearFrom: Number(era.from) } : {}),
          ...(era.to ? { yearTo: Number(era.to) } : {}),
        }),
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      setPool(result.items);
      setRouletteSessionId(result.sessionId || null);
      setPartial(result.partial);
      setAiAssisted(result.aiAssisted === true);
      setAiFallback(result.aiFallback === true);
      setReasons(result.reasons || {});
      setRotation(0);
      try {
        localStorage.setItem(
          storageKey,
          JSON.stringify({
            ...preferences,
            excludeIds: [],
            ...(era.from ? { yearFrom: Number(era.from) } : {}),
            ...(era.to ? { yearTo: Number(era.to) } : {}),
          }),
        );
      } catch {
        /* Storage is optional. */
      }
      if (result.items.length < 2) {
        setStage("empty");
        return;
      }
      setStage("ready");
    } catch (e) {
      if (!controller.signal.aborted) {
        setError(
          e instanceof Error
            ? e.message
            : tr("The selection is unavailable. Try again."),
        );
        setErrorCode(e instanceof ApiError ? e.code : "");
        setStage("error");
      }
    }
  }
  // Wait for the new segments to render before the single automatic draw.
  useEffect(() => {
    if (stage !== "ready") return;
    const launch = setTimeout(() => spin(pool, drawn), reduced ? 40 : 500);
    return () => clearTimeout(launch);
  }, [stage, pool, drawn, reduced]);
  const busy = stage === "loading" || stage === "spinning" || stage === "ready";
  const wheelItems = pool.length ? pool : null;
  const labels = wheelItems
    ? wheelItems.map((a) => a.title)
    : placeholderLabels;
  function edit() {
    if (timer.current) clearTimeout(timer.current);
    setStage("quiz");
    setRouletteSessionId(null);
    setErrorCode("");
    setStep(0);
    setPool([]);
    setDrawn([]);
    setWinner(null);
    setRotation(0);
  }
  function chooseGenre(genre: string) {
    setPreferences((p) => ({
      ...p,
      genres: p.genres.includes(genre)
        ? p.genres.filter((g) => g !== genre)
        : p.genres.length < 3
          ? [...p.genres, genre]
          : p.genres,
    }));
  }
  function toggleWatched(anime: Anime) {
    setWatched((current) => {
      if (current.some((entry) => entry.id === anime.id)) {
        const next = current.filter((entry) => entry.id !== anime.id);
        saveWatched(next);
        return next;
      }
      const next = [...current, { id: anime.id, title: anime.title }];
      saveWatched(next);
      return next;
    });
  }
  // A winner the viewer has actually seen leaves the wheel and is replaced
  // until an unseen title lands, or the catalogue sends a fresh shortlist.
  function markWatchedAndReplace() {
    if (!winner) return;
    const entry = { id: winner.id, title: winner.title };
    setWatched((current) => {
      if (current.some((w) => w.id === entry.id)) return current;
      const next = [...current, entry];
      saveWatched(next);
      return next;
    });
    const remaining = pool.filter((a) => a.id !== winner.id);
    setPool(remaining);
    const eligible = remaining.filter((a) => !drawn.includes(a.id));
    if (eligible.length >= 2) spin(remaining, drawn);
    else void prepare(true);
  }
  function toggleSound() {
    setSoundOn((current) => {
      const next = !current;
      try {
        localStorage.setItem(soundKey, next ? "on" : "off");
      } catch {
        /* Storage is optional. */
      }
      return next;
    });
  }
  return (
    <dialog
      ref={dialog}
      className="roulette-dialog"
      aria-labelledby="roulette-title"
      onCancel={(e) => {
        e.preventDefault();
        close();
      }}
      onClick={(e) => {
        if (e.target === e.currentTarget) close();
      }}
    >
        <div className="roulette-shell">
          {stage === "result" && winner && !reduced && (
            <Fireworks key={winner.id} burstKey={winner.id} />
          )}
          <button
            type="button"
            className="roulette-close"
            aria-label={tr("Close anime roulette")}
            onClick={close}
          >
            <X size={20} />
          </button>
          <button
            type="button"
            className="roulette-sound"
            aria-label={
              soundOn
                ? tr("Mute the roulette sounds")
                : tr("Unmute the roulette sounds")
            }
            onClick={toggleSound}
          >
            {soundOn ? <Volume2 size={16} /> : <VolumeX size={16} />}
          </button>
          <div className="roulette-stage">
            <div className="roulette-brand">
              <img
                className="roulette-brand-logo"
                src={rouletteLogo}
                alt=""
                width={388}
                height={478}
                loading="lazy"
                decoding="async"
              />
              <div className="roulette-brand-copy">
                ANIWORTH <span>/ {tr("AFTER HOURS")}</span>
              </div>
            </div>
            <div
              className={
                "roulette-wheel-frame " +
                (stage === "spinning" ? "is-spinning" : "") +
                (stage === "result" ? " has-winner" : "")
              }
            >
              <div className="roulette-wheel-glow" />
              <div className="roulette-ticks" />
              <div className="roulette-pointer" aria-hidden="true" />
              <div
                className="roulette-disk"
                style={
                  {
                    transform: `rotate(${rotation}deg)`,
                    "--spin-duration": `${duration}ms`,
                  } as CSSProperties
                }
              >
                <svg viewBox="0 0 500 500" aria-hidden="true">
                  <defs>
                    <radialGradient id="roulette-shade">
                      <stop offset="0" stopColor="#08090f" stopOpacity=".7" />
                      <stop offset="1" stopColor="#08090f" stopOpacity="0" />
                    </radialGradient>
                    {wheelItems?.map((anime, i) => (
                      <clipPath key={anime.id} id={`roulette-clip-${i}`}>
                        <path d={sector(i, wheelItems.length)} />
                      </clipPath>
                    ))}
                  </defs>
                  {labels.map((label, i) => {
                    const anime = wheelItems?.[i];
                    const mid = ((i + 0.5) * 360) / labels.length;
                    return (
                      <g key={anime ? anime.id : label}>
                        <path
                          d={sector(i, labels.length)}
                          fill={palette[i % palette.length]}
                          stroke="#11121b"
                          strokeWidth="2"
                        />
                        <g transform={`rotate(${mid} 250 250)`}>
                          {anime?.poster ? (
                            <image
                              href={anime.posterSmall || anime.poster}
                              x="217"
                              y="33"
                              width="66"
                              height="99"
                              preserveAspectRatio="xMidYMid slice"
                              clipPath={`url(#roulette-clip-${i})`}
                            />
                          ) : null}
                          <text
                            x="250"
                            y={anime?.poster ? 152 : 60}
                            textAnchor="middle"
                            fill="#fff5e9"
                            fontSize="10.5"
                            fontWeight="600"
                          >
                            {label.length > 18 ? label.slice(0, 16) + "…" : label}
                          </text>
                          {!anime && (
                            <text
                              x="250"
                              y="110"
                              textAnchor="middle"
                              fill="#ffffff80"
                              fontSize="27"
                              fontWeight="300"
                            >
                              {String(i + 1).padStart(2, "0")}
                            </text>
                          )}
                        </g>
                      </g>
                    );
                  })}
                  <circle
                    cx="250"
                    cy="250"
                    r="243"
                    fill="url(#roulette-shade)"
                  />
                </svg>
              </div>
              <button
                type="button"
                className="roulette-hub"
                disabled={stage !== "result"}
                aria-label={tr("Spin for another anime")}
                onClick={() => spin()}
              >
                <RotateCw
                  size={22}
                  className={stage === "spinning" ? "hub-spinning" : ""}
                />
                <span>{stage === "spinning" ? tr("FATE") : tr("SPIN")}</span>
              </button>
            </div>
            <div className="roulette-stage-caption">
              <span className="roulette-status-dot" />
              {stage === "spinning"
                ? tr("Your next obsession is on its way.")
                : stage === "result"
                  ? tr("Fate has spoken. Fireworks included.")
                  : tr("Good picks. Equal chances. One winner.")}
            </div>
            <div className="roulette-stage-bottom">
              {tr("YOUR TASTE SETS THE STAGE.")}
              <br />
              <strong>{tr("LET CHANCE DO THE REST.")}</strong>
            </div>
          </div>
          <div className="roulette-panel">
            {stage === "quiz" ? (
              <>
                <div
                  className="roulette-progress"
                  aria-label={tr("Question {0} of 4", [step + 1])}
                >
                  {[0, 1, 2, 3].map((i) => (
                    <span key={i} className={i <= step ? "active" : ""} />
                  ))}
                </div>
                <div className="eyebrow">
                  {tr("MAKE IT YOURS")} / 0{step + 1}
                </div>
                <h2 id="roulette-title">
                  {step === 0
                    ? tr("Which era should fate explore?")
                    : step === 1
                      ? tr("Which worlds pull you in?")
                      : step === 2
                        ? tr("How much time have you got?")
                        : tr("Crowd favourite, top rated, or wild card?")}
                </h2>
                <p className="roulette-question-help">
                  {step === 0
                    ? tr(
                        "Choose the release-year window of the wheel, and pin everything you have already seen so it never comes back.",
                      )
                    : step === 1
                      ? tr(
                          "Pick up to three genres. A match can belong to any of them.",
                        )
                      : step === 2
                        ? tr("Choose the kind of watch that fits your plans.")
                        : tr(
                            "We shortlist the strongest matches. Then chance makes the final call.",
                          )}
                </p>
                {step === 0 ? (
                  <>
                    <span className="roulette-option-label">
                      {tr("RELEASE-YEAR WINDOW")}
                    </span>
                    <div className="roulette-era-row">
                      <select
                        aria-label={tr("From year")}
                        value={era.from}
                        onChange={(event) =>
                          setEra((current) => ({ ...current, from: event.target.value }))
                        }
                      >
                        <option value="">{tr("Any start")}</option>
                        {years.map((year) => (
                          <option key={year} value={year} disabled={!!era.to && year > Number(era.to)}>
                            {year}
                          </option>
                        ))}
                      </select>
                      <span className="roulette-era-arrow">→</span>
                      <select
                        aria-label={tr("To year")}
                        value={era.to}
                        onChange={(event) =>
                          setEra((current) => ({ ...current, to: event.target.value }))
                        }
                      >
                        <option value="">{tr("Any end")}</option>
                        {years.map((year) => (
                          <option key={year} value={year} disabled={!!era.from && year < Number(era.from)}>
                            {year}
                          </option>
                        ))}
                      </select>
                    </div>
                    <span className="roulette-option-label">
                      {tr("ALREADY SEEN")} · {watched.length}
                    </span>
                    <div className="roulette-watched-search">
                      <Search size={14} />
                      <input
                        type="search"
                        value={watchedSearch}
                        maxLength={100}
                        placeholder={tr("Search any anime you have watched…")}
                        onChange={(event) => setWatchedSearch(event.target.value)}
                      />
                    </div>
                    <div className="roulette-watched-results">
                      {watchedResults.map((anime) => {
                        const seen = watched.some((entry) => entry.id === anime.id);
                        return (
                          <button
                            type="button"
                            key={anime.id}
                            aria-pressed={seen}
                            onClick={() => toggleWatched(anime)}
                          >
                            <span className="roulette-watched-thumb">
                              {anime.poster ? (
                                <img src={anime.posterSmall || anime.poster} alt="" loading="lazy" width="30" height="43" />
                              ) : (
                                <span>AW</span>
                              )}
                            </span>
                            <span className="roulette-watched-meta">
                              <b>{anime.title}</b>
                              <small>{anime.year || "—"}</small>
                            </span>
                            {seen ? <Check size={15} /> : <Plus size={15} />}
                          </button>
                        );
                      })}
                    </div>
                  </>
                ) : step === 1 ? (
                  <>
                    <div className="roulette-genres">
                      {options.map((g) => (
                        <button
                          type="button"
                          key={g}
                          aria-pressed={preferences.genres.includes(g)}
                          disabled={
                            preferences.genres.length === 3 &&
                            !preferences.genres.includes(g)
                          }
                          onClick={() => chooseGenre(g)}
                        >
                          {preferences.genres.includes(g) && <Check size={13} />}{" "}
                          {tr(g)}
                        </button>
                      ))}
                    </div>
                    <label className="roulette-option-label" htmlFor="roulette-mood">
                      {tr("OPTIONAL MOOD")}
                    </label>
                    <textarea
                      id="roulette-mood"
                      className="roulette-mood"
                      rows={2}
                      maxLength={400}
                      value={preferences.mood}
                      onChange={(event) => setPreferences((current) => ({ ...current, mood: event.target.value }))}
                      placeholder={tr("A clever mystery with a warm found-family feeling…")}
                    />
                <p className="small muted">{tr("If AI ranking is available, it uses this mood to rank real catalogue titles. Leave it blank for pure chance.")}</p>
                  </>
                ) : step === 2 ? (
                  <div className="roulette-options">
                    <span className="roulette-option-label">
                      {tr("FORMAT")}
                    </span>
                    <div className="roulette-choice-row">
                      {(["any", "series", "movie"] as const).map((v) => (
                        <button
                          type="button"
                          key={v}
                          aria-pressed={preferences.format === v}
                          onClick={() =>
                            setPreferences((p) => ({
                              ...p,
                              format: v,
                              length:
                                v === "movie" && p.length === "long"
                                  ? "any"
                                  : p.length,
                            }))
                          }
                        >
                          {v === "any"
                            ? tr("Either")
                            : v === "series"
                              ? tr("Series")
                              : tr("Movie")}
                        </button>
                      ))}
                    </div>
                    <span className="roulette-option-label">
                      {tr("COMMITMENT")}
                    </span>
                    <div className="roulette-choice-row">
                      {(["any", "short", "long"] as const).map((v) => (
                        <button
                          type="button"
                          key={v}
                          aria-pressed={preferences.length === v}
                          disabled={
                            preferences.format === "movie" && v === "long"
                          }
                          onClick={() =>
                            setPreferences((p) => ({ ...p, length: v }))
                          }
                        >
                          {v === "any"
                            ? tr("No limit")
                            : v === "short"
                              ? tr("Up to 26 episodes")
                              : tr("A longer journey")}
                        </button>
                      ))}
                    </div>
                  </div>
                ) : (
                  <div className="roulette-priorities">
                    {(["popular", "score", "wildcard"] as const).map((v) => (
                      <button
                        type="button"
                        key={v}
                        aria-pressed={preferences.priority === v}
                        onClick={() =>
                          setPreferences((p) => ({ ...p, priority: v }))
                        }
                      >
                        <span className="roulette-radio" />
                        <span>
                          <strong>
                            {v === "popular"
                              ? tr("The crowd favourites")
                              : v === "score"
                                ? tr("The highest rated")
                                : tr("The unexpected pick")}
                          </strong>
                          <small>
                            {v === "popular"
                              ? tr(
                                  "Prioritise titles with the largest source audience.",
                                )
                              : v === "score"
                                ? tr("Prioritise the highest available audience ratings.")
                                : tr("Look beyond the most watched titles, while keeping audience ratings in view.")}
                          </small>
                        </span>
                      </button>
                    ))}
                  </div>
                )}
                <div className="roulette-quiz-actions">
                  {step > 0 ? (
                    <button
                      type="button"
                      className="roulette-back"
                      onClick={() => setStep((s) => s - 1)}
                    >
                      <ArrowLeft size={16} />
                      {tr("Back")}
                    </button>
                  ) : (
                    <span className="roulette-genre-count">
                      {watched.length
                        ? tr("{0} seen pinned", [watched.length])
                        : tr("No era limit")}
                    </span>
                  )}
                  <button
                    type="button"
                    className="roulette-primary"
                    disabled={step === 1 && !preferences.genres.length}
                    onClick={() =>
                      step < 3 ? setStep((s) => s + 1) : void prepare()
                    }
                  >
                    {step === 3 ? tr("Let fate choose") : tr("Continue")}
                    <ArrowRight size={17} />
                  </button>
                </div>
                <p className="roulette-guest-note">
                  {tr("No account needed. Your taste is saved on this device.")}
                </p>
              </>
            ) : busy ? (
              <div className="roulette-await" role="status">
                <span className="roulette-await-index">
                  {stage === "loading" ? "01" : "02"}
                </span>
                <h2 id="roulette-title">
                  {stage === "loading"
                    ? tr("Finding your contenders.")
                    : tr("The choice is out of your hands.")}
                </h2>
                <p>
                  {stage === "loading"
                    ? tr("Matching real catalogue titles to your taste.")
                    : tr(
                        "One of these anime is about to become your next watch.",
                      )}
                </p>
                {pool.length > 0 && (
                  <div className="roulette-contenders">
                    {pool.map((a, i) => (
                      <span key={a.id}>
                        {String(i + 1).padStart(2, "0")} <b>{a.title}</b>
                      </span>
                    ))}
                  </div>
                )}
                {stage === "loading" && (
                  <LoaderCircle
                    className="roulette-loader-icon"
                    size={34}
                    aria-hidden="true"
                  />
                )}
              </div>
            ) : stage === "result" && winner ? (
              <div className="roulette-result" aria-live="polite" key={winner.id}>
                <div className="eyebrow">{tr("FATE HAS GOOD TASTE")}</div>
                <h2 id="roulette-title">{tr("Tonight, you're watching…")}</h2>
                <div className="roulette-winner">
                  <div className="roulette-winner-poster">
                    {winner.poster ? (
                      <img src={winner.posterSmall || winner.poster} alt="" width="180" height="257" decoding="async" />
                    ) : (
                      <span>AW</span>
                    )}
                  </div>
                  <div>
                    <span className="roulette-winner-label">
                      {tr("YOUR NEXT ANIME")}
                    </span>
                    <h3>{winner.title}</h3>
                    {reasons[winner.id] && (
                      <p className="roulette-ai-reason">{reasons[winner.id]}</p>
                    )}
                    <p>{winner.genres.slice(0, 3).join(" · ")}</p>
                    <small>
                      {winner.episodes
                        ? tr("{0} episodes", [winner.episodes])
                        : winner.format === "MOVIE"
                          ? tr("Movie")
                          : tr("Episode count unavailable")}
                    </small>
                  </div>
                </div>
                <Link
                  className="roulette-primary"
                  to={animeHref(winner)}
                  onClick={close}
                >
                  {tr("Is it worth my time?")}
                  <ArrowRight size={17} />
                </Link>
                <button
                  type="button"
                  className="roulette-seen"
                  onClick={markWatchedAndReplace}
                >
                  <Eye size={15} />
                  {tr("Already seen — swap it out")}
                </button>
                <button
                  type="button"
                  className="roulette-again"
                  onClick={() => spin()}
                >
                  <RotateCw size={15} />
                  {tr("Give me another pick")}
                </button>
                <button
                  type="button"
                  className="roulette-change"
                  onClick={edit}
                >
                  {tr("Change my taste")}
                </button>
                <p className="roulette-guest-note">
                  {aiAssisted
                    ? tr("The AI ranked real catalogue titles from your mood. The wheel chose the winner.")
                    : aiFallback
                    ? tr("AI ranking was unavailable, so fate used the catalogue shortlist.")
                    : partial
                    ? tr(
                        "Some catalogues were unavailable; this pick uses the titles received.",
                      )
                    : tr(
                        "Drawn from the matching shortlist returned by the connected catalogues.",
                      )}
                </p>
              </div>
            ) : (
              <div className="roulette-empty" role="status">
                <div className="eyebrow">{tr("A LITTLE PLOT TWIST")}</div>
                <h2 id="roulette-title">
                  {stage === "error"
                    ? tr("The catalogue needs a moment.")
                    : tr("Let's widen the possibilities.")}
                </h2>
                <p>
                  {errorCode === "ROULETTE_WEEKLY_LIMIT"
                    ? tr(
                        "Your free roulette pick is used for this week. Premium gives you unlimited picks.",
                      )
                    : stage === "error"
                      ? error
                      : tr(
                          "Not enough matching titles were found. Try a different genre or a wider episode range.",
                        )}
                </p>
                {errorCode === "ROULETTE_WEEKLY_LIMIT" && (
                  <Link
                    className="roulette-primary roulette-premium-link"
                    to="/premium"
                    onClick={close}
                  >
                    {tr("Get Premium for unlimited picks")}
                    <ArrowRight size={17} />
                  </Link>
                )}
                <button
                  type="button"
                  className="roulette-primary"
                  onClick={edit}
                >
                  {tr("Adjust my choices")}
                  <ArrowRight size={17} />
                </button>
              </div>
            )}
          </div>
        </div>
    </dialog>
  );
}

export function AnimeRoulette() {
  return <RouletteDialog />;
}
