import { useEffect, useRef, useState } from "react";
import type { CSSProperties } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, ArrowLeft, RotateCw, X, Check } from "lucide-react";
import { api, useAPI, type Config } from "./api";
import { tr } from "./i18n";
import { animeHref } from "./shared/slug";
import type { Anime } from "./shared/types";
import type { RoulettePreferences } from "./shared/roulette";
import "./roulette.css";

const defaultPreferences: RoulettePreferences = {
  genres: [],
  format: "any",
  length: "any",
  priority: "popular",
  mood: "",
  excludeIds: [],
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
const palette = [
  "#f06b45",
  "#543d68",
  "#a35553",
  "#343f65",
  "#bb7844",
  "#4f4a70",
  "#914859",
  "#423b58",
];
const storageKey = "aniworth.roulette.preferences.v1";
type Stage =
  "quiz" | "loading" | "ready" | "spinning" | "result" | "empty" | "error";
type Selection = { items: Anime[]; considered: number; partial: boolean; aiAssisted?: boolean; aiFallback?: boolean; reasons?: Record<string, string> };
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
  return [200 + Math.cos(radians) * radius, 200 + Math.sin(radians) * radius];
}
function sector(index: number, count: number) {
  const start = -90 + (index * 360) / count,
    end = start + 360 / count;
  const a = point(start, 191),
    b = point(end, 191);
  return `M200,200 L${a[0]},${a[1]} A191,191 0 ${360 / count > 180 ? 1 : 0} 1 ${b[0]},${b[1]} Z`;
}

function RouletteDialog() {
  const dialog = useRef<HTMLDialogElement>(null),
    timer = useRef<ReturnType<typeof setTimeout> | null>(null),
    request = useRef<AbortController | null>(null);
  const [step, setStep] = useState(0),
    [stage, setStage] = useState<Stage>("quiz"),
    [preferences, setPreferences] =
      useState<RoulettePreferences>(defaultPreferences);
  const [pool, setPool] = useState<Anime[]>([]),
    [drawn, setDrawn] = useState<string[]>([]),
    [winner, setWinner] = useState<Anime | null>(null),
    [rotation, setRotation] = useState(0),
    [error, setError] = useState(""),
    [partial, setPartial] = useState(false),
    [aiAssisted, setAiAssisted] = useState(false),
    [aiFallback, setAiFallback] = useState(false),
    [reasons, setReasons] = useState<Record<string, string>>({}),
    [reduced, setReduced] = useState(false);
  const config = useAPI<Config>("/config");
  const duration = reduced ? 180 : 5200;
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
      )
        setPreferences({
          genres: stored.genres,
          format: stored.format,
          length: stored.length,
          priority: stored.priority,
          mood: typeof stored.mood === "string" ? stored.mood.slice(0, 400) : "",
          excludeIds: [],
        });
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
      void prepare();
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
    timer.current = setTimeout(() => {
      setWinner(chosen.a);
      setDrawn((previous) => [...previous, chosen.a.id].slice(-50));
      setStage("result");
    }, duration + 40);
  }
  async function prepare() {
    request.current?.abort();
    const controller = new AbortController();
    request.current = controller;
    setStage("loading");
    setError("");
    setWinner(null);
    try {
      const result = await api<Selection>("/roulette", {
        method: "POST",
        body: JSON.stringify({ ...preferences, excludeIds: drawn }),
        signal: controller.signal,
      });
      if (controller.signal.aborted) return;
      setPool(result.items);
      setPartial(result.partial);
      setAiAssisted(result.aiAssisted === true);
      setAiFallback(result.aiFallback === true);
      setReasons(result.reasons || {});
      setRotation(0);
      try {
        localStorage.setItem(
          storageKey,
          JSON.stringify({ ...preferences, excludeIds: [] }),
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
  const labels = pool.length
    ? pool.map((a) => a.title)
    : [
        "Action",
        "Fantasy",
        "Mystery",
        "Romance",
        "Sci-Fi",
        "Adventure",
        "Comedy",
        "Drama",
      ];
  function edit() {
    if (timer.current) clearTimeout(timer.current);
    setStage("quiz");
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
          <button
            type="button"
            className="roulette-close"
            aria-label={tr("Close anime roulette")}
            onClick={close}
          >
            <X size={20} />
          </button>
          <div className="roulette-stage">
            <div className="roulette-brand">
              ANIWORTH <span>/ {tr("AFTER HOURS")}</span>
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
                <svg viewBox="0 0 400 400" aria-hidden="true">
                  <defs>
                    <radialGradient id="roulette-shade">
                      <stop offset="0" stopColor="#08090f" stopOpacity=".7" />
                      <stop offset="1" stopColor="#08090f" stopOpacity="0" />
                    </radialGradient>
                  </defs>
                  {labels.map((label, i) => (
                    <g key={i}>
                      <path
                        d={sector(i, labels.length)}
                        fill={palette[i % palette.length]}
                        stroke="#11121b"
                        strokeWidth="2"
                      />
                      <g
                        transform={`rotate(${((i + 0.5) * 360) / labels.length} 200 200)`}
                      >
                        <text
                          x="200"
                          y="44"
                          textAnchor="middle"
                          fill="#fff5e9"
                          fontSize="10"
                          fontWeight="600"
                        >
                          {label.length > 21 ? label.slice(0, 19) + "…" : label}
                        </text>
                        <text
                          x="200"
                          y="92"
                          textAnchor="middle"
                          fill="#ffffff80"
                          fontSize="27"
                          fontWeight="300"
                        >
                          {String(i + 1).padStart(2, "0")}
                        </text>
                      </g>
                    </g>
                  ))}
                  <circle
                    cx="200"
                    cy="200"
                    r="190"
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
                  aria-label={tr("Question {0} of 3", [step + 1])}
                >
                  {[0, 1, 2].map((i) => (
                    <span key={i} className={i <= step ? "active" : ""} />
                  ))}
                </div>
                <div className="eyebrow">
                  {tr("MAKE IT YOURS")} / 0{step + 1}
                </div>
                <h2 id="roulette-title">
                  {step === 0
                    ? tr("Which worlds pull you in?")
                    : step === 1
                      ? tr("How much time have you got?")
                      : tr("Crowd favourite, top rated, or wild card?")}
                </h2>
                <p className="roulette-question-help">
                  {step === 0
                    ? tr(
                        "Pick up to three genres. A match can belong to any of them.",
                      )
                    : step === 1
                      ? tr("Choose the kind of watch that fits your plans.")
                      : tr(
                          "We shortlist the strongest matches. Then chance makes the final call.",
                        )}
                </p>
                {step === 0 ? (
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
                ) : step === 1 ? (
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
                      {preferences.genres.length}/3
                    </span>
                  )}
                  <button
                    type="button"
                    className="roulette-primary"
                    disabled={!preferences.genres.length}
                    onClick={() =>
                      step < 2 ? setStep((s) => s + 1) : void prepare()
                    }
                  >
                    {step === 2 ? tr("Let fate choose") : tr("Continue")}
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
              </div>
            ) : stage === "result" && winner ? (
              <div className="roulette-result" aria-live="polite">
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
                  {stage === "error"
                    ? error
                    : tr(
                        "Not enough matching titles were found. Try a different genre or a wider episode range.",
                      )}
                </p>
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
