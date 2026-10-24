import { useEffect, useLayoutEffect, useRef, useState } from "react";
import type {
  CSSProperties,
  FormEvent,
  MouseEvent as ReactMouseEvent,
  PointerEvent as ReactPointerEvent,
} from "react";
import { Link, useLocation } from "react-router-dom";
import { ArrowRight, X } from "lucide-react";
import { api, ApiError, useAPI, type Config } from "./api";
import { tr, useLocale } from "./i18n";
import { animeHref } from "./shared/slug";
import type { MemorySearchResponse } from "./shared/memory-search";
import { Notice } from "./components";
import {
  clamp,
  createBody,
  placeBody,
  resizeBody,
  stepBodies,
  type Bounds,
  type PhysicsBody,
  type PhysicsProfile,
  type Pointer,
} from "./floating-tools-physics";
import byMemoryAvatar from "./assets/tools/by-memory-avatar.webp";
import byMemoryLogo from "./assets/tools/by-memory-logo.webp";
import nextStoryAvatar from "./assets/tools/next-story-avatar.webp";
import nextStoryLogo from "./assets/tools/next-story-logo.webp";
import rouletteAvatar from "./assets/tools/roulette-avatar.webp";

type ToolKey = "fate" | "story" | "memory";
type FormTool = Exclude<ToolKey, "fate">;

const tools: {
  key: ToolKey;
  label: string;
  translation: string;
  hint: string;
  avatar: string;
  tone: string;
}[] = [
  {
    key: "fate",
    label: "ROULETTE",
    translation: "ROULETTE",
    hint: "One spin. One wild card.",
    avatar: rouletteAvatar,
    tone: "#ff7a52",
  },
  {
    key: "story",
    label: "YOUR NEXT STORY",
    translation: "YOUR NEXT STORY",
    hint: "Describe what you want to watch.",
    avatar: nextStoryAvatar,
    tone: "#e9bd78",
  },
  {
    key: "memory",
    label: "BY MEMORY",
    translation: "BY MEMORY",
    hint: "Find a half-remembered title.",
    avatar: byMemoryAvatar,
    tone: "#7fd0bc",
  },
];

const physicsProfiles: Record<ToolKey, PhysicsProfile> = {
  fate: {
    id: "fate",
    mass: 1.22,
    stiffness: 2.55,
    damping: 1.82,
    gravity: 24,
    drift: 27,
    driftSpeed: 0.56,
    spin: 1.35,
    restAngle: 0.08,
    pointerStrength: 54,
  },
  story: {
    id: "story",
    mass: 0.9,
    stiffness: 3.45,
    damping: 2.05,
    gravity: 18,
    drift: 34,
    driftSpeed: 0.72,
    spin: 0.72,
    restAngle: -0.07,
    pointerStrength: 62,
  },
  memory: {
    id: "memory",
    mass: 1.08,
    stiffness: 2.05,
    damping: 2.62,
    gravity: 13,
    drift: 19,
    driftSpeed: 0.41,
    spin: 0.34,
    restAngle: 0.045,
    pointerStrength: 34,
  },
};

const phases: Record<ToolKey, number> = {
  fate: 0.7,
  story: 2.4,
  memory: 4.6,
};

type DragState = {
  index: number;
  pointerId: number;
  offsetX: number;
  offsetY: number;
  startX: number;
  startY: number;
  lastX: number;
  lastY: number;
  lastTime: number;
  moved: boolean;
};

const formCopy: Record<
  FormTool,
  {
    eyebrow: string;
    title: string;
    description: string;
    placeholder: string;
    submit: string;
    waiting: string;
    note: string;
  }
> = {
  story: {
    eyebrow: "YOUR NEXT STORY",
    title: "What are you in the mood for?",
    description:
      "A world, a feeling, a kind of hero — describe it. We will point you to stories that fit.",
    placeholder:
      "A cosy fantasy adventure with a stubborn heroine and a very sarcastic cat…",
    submit: "Find my next story",
    waiting: "Reading the catalogue for stories that fit…",
    note: "Picks come from the connected catalogue, never from a hidden profile.",
  },
  memory: {
    eyebrow: "BY MEMORY",
    title: "What do you remember?",
    description:
      "A scene, a character, a colour, a song… Any clue can lead back to the title.",
    placeholder:
      "A boy joins a school where the students all have strange powers…",
    submit: "Find that anime",
    waiting: "Following your clues through the catalogue…",
    note: "The more clues you give, the sharper the match.",
  },
};

function ToolForm({
  tool,
  onNavigate,
}: {
  tool: FormTool;
  onNavigate: () => void;
}) {
  const language = useLocale();
  const copy = formCopy[tool];
  const config = useAPI<Config>("/config");
  const [description, setDescription] = useState("");
  const [result, setResult] = useState<MemorySearchResponse | null>(null);
  const [error, setError] = useState("");
  const [pending, setPending] = useState(false);
  const [refining, setRefining] = useState(false);
  const controller = useRef<AbortController | null>(null);
  const ready = description.trim().length >= 10;
  useEffect(() => () => controller.current?.abort(), []);
  async function submit(event: FormEvent) {
    event.preventDefault();
    if (!ready || pending) return;
    controller.current?.abort();
    const request = new AbortController();
    controller.current = request;
    setPending(true);
    setRefining(false);
    setError("");
    setResult(null);
    const body = JSON.stringify({
      description: description.trim(),
      language,
      mode: tool,
    });
    try {
      const local = await api<MemorySearchResponse>("/memory-search", {
        method: "POST",
        body,
        signal: request.signal,
      });
      if (request.signal.aborted) return;
      setResult(local);
      setPending(false);
      if (config.data?.memoryAiEnabled === false) return;
      setRefining(true);
      try {
        const refined = await api<MemorySearchResponse>("/memory-search/refine", {
          method: "POST",
          body,
          signal: request.signal,
        });
        if (request.signal.aborted) return;
        if (refined.method === "ai-assisted" && refined.items.length)
          setResult(refined);
      } catch {
        // Refinement is optional: keep the local matches already displayed.
      } finally {
        if (controller.current === request) setRefining(false);
      }
    } catch (cause) {
      if (request.signal.aborted) return;
      setError(
        cause instanceof ApiError
          ? cause.message
          : tr("The search is unavailable right now. Try again in a moment."),
      );
    } finally {
      if (controller.current === request) setPending(false);
    }
  }
  return (
    <>
      <form className="fun-form" onSubmit={submit}>
        <label className="sr-only" htmlFor={`fun-${tool}-description`}>
          {tr("Your description")}
        </label>
        <textarea
          id={`fun-${tool}-description`}
          autoFocus
          required
          minLength={10}
          maxLength={800}
          rows={4}
          value={description}
          onChange={(event) => setDescription(event.target.value)}
          placeholder={tr(copy.placeholder)}
        />
        <div className="fun-form-actions">
          <button className="button" type="submit" disabled={!ready || pending}>
            {pending ? tr("Looking…") : tr(copy.submit)}
            <ArrowRight size={16} aria-hidden="true" />
          </button>
          <small>{tr("10 characters minimum")}</small>
        </div>
      </form>
      {pending && (
        <div className="fun-waiting">
          <span className="spinner" aria-hidden="true" />
          <p role="status">{tr(copy.waiting)}</p>
        </div>
      )}
      {error && <Notice error>{error}</Notice>}
      {result && (
        <div className="fun-results" aria-live="polite">
          {result.items.length ? (
            result.items.slice(0, 5).map((item) => (
              <Link
                className="fun-result"
                key={item.id}
                to={animeHref(item)}
                onClick={onNavigate}
              >
                {item.poster ? (
                  <img
                    src={item.posterSmall || item.poster}
                    alt=""
                    width="54"
                    height="77"
                    loading="lazy"
                    decoding="async"
                  />
                ) : (
                  <span className="fun-result-empty">
                    {item.title.slice(0, 1)}
                  </span>
                )}
                <span className="fun-result-copy">
                  <strong>{item.title}</strong>
                  <small>{item.match}</small>
                </span>
                <ArrowRight size={15} aria-hidden="true" />
              </Link>
            ))
          ) : (
            <p className="fun-empty">
              {tr("No match yet. Add one more clue and try again.")}
            </p>
          )}
        </div>
      )}
      {refining && (
        <div className="fun-waiting" role="status">
          <span className="spinner" aria-hidden="true" />
          <p>{tr("Refining with AI…")}</p>
        </div>
      )}
      <p className="fun-note">{tr(copy.note)}</p>
    </>
  );
}

export function FloatingTools() {
  const [active, setActive] = useState<FormTool | null>(null);
  const dialog = useRef<HTMLDialogElement>(null);
  const location = useLocation();
  const container = useRef<HTMLDivElement>(null);
  const buttons = useRef<(HTMLButtonElement | null)[]>([]);
  const bodies = useRef<PhysicsBody[]>([]);
  const bounds = useRef<Bounds>({
    minX: 14,
    minY: 86,
    maxX: 320,
    maxY: 640,
  });
  const pointer = useRef<Pointer>({ x: 0, y: 0, active: false });
  const drag = useRef<DragState | null>(null);
  const suppressClick = useRef(false);
  const reduced = useRef(false);
  const paused = useRef(false);
  const scrollDelta = useRef(0);
  const previousPath = useRef(location.pathname);
  const apply = useRef<(index: number) => void>(() => {});

  function launch(key: ToolKey) {
    const index = tools.findIndex((tool) => tool.key === key);
    const body = bodies.current[index];
    if (body) {
      body.angularVelocity += key === "fate" ? 2.8 : 0.9;
    }
    if (key === "fate") {
      window.dispatchEvent(new Event("aniworth:roulette"));
      return;
    }
    setActive(key);
  }

  useEffect(() => {
    if (!active) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    if (dialog.current && !dialog.current.open) dialog.current.showModal();
    return () => {
      document.body.style.overflow = previous;
    };
  }, [active]);

  useEffect(() => {
    paused.current = Boolean(active);
  }, [active]);

  useEffect(() => {
    const handler = () => setActive("memory");
    window.addEventListener("aniworth:memory", handler);
    return () => window.removeEventListener("aniworth:memory", handler);
  }, []);

  useEffect(() => {
    if (previousPath.current === location.pathname) return;
    previousPath.current = location.pathname;
    if (reduced.current) return;
    const list = bodies.current;
    if (!list.length) return;
    const seed = location.pathname.length % 3;
    list.forEach((body, index) => {
      const direction = (seed + index) % 2 === 0 ? 1 : -1;
      body.vx += direction * (body.id === "story" ? 36 : 26);
      body.vy -= 20 + index * 4;
      body.angularVelocity +=
        direction * (body.id === "fate" ? 0.9 : body.id === "story" ? 0.45 : 0.25);
    });
  }, [location.pathname]);

  useLayoutEffect(() => {
    const shell = container.current;
    if (!shell) return;

    bodies.current = tools.map((tool) =>
      createBody(physicsProfiles[tool.key], phases[tool.key]),
    );

    let running = false;
    let frame: number | null = null;
    let lastFrame = performance.now();
    let lastScroll = window.scrollY;
    let modalOpen = false;
    const lowPower = (navigator.hardwareConcurrency ?? 8) <= 4;
    const frameInterval = lowPower ? 1000 / 30 : 0;

    const applyBody = (index: number) => {
      const body = bodies.current[index];
      const element = buttons.current[index];
      if (!body || !element) return;
      element.style.transform = `translate3d(${body.x.toFixed(2)}px, ${body.y.toFixed(2)}px, 0) rotate(${body.angle.toFixed(4)}rad)`;
      element.style.setProperty("--rotation", `${body.angle.toFixed(4)}rad`);
    };
    apply.current = applyBody;

    const layout = () => {
      const width = window.innerWidth;
      const height = window.innerHeight;
      const compact = width <= 760;
      const header = document.querySelector<HTMLElement>(".site-shell > header");
      const headerBottom = header?.getBoundingClientRect().bottom ?? 0;
      const consent = document.querySelector<HTMLElement>(".consent-notice");
      const consentHeight = consent?.getBoundingClientRect().height ?? 0;
      const top = Math.max(compact ? 76 : 88, headerBottom + 10);
      const bottomInset =
        16 + Math.min(consentHeight + 8, Math.max(0, height * 0.32));
      const maxX = Math.max(14, width - 14 - 66);
      const maxY = Math.max(top, height - bottomInset - 66);
      bounds.current = { minX: 14, minY: top, maxX, maxY };

      const anchors: Record<ToolKey, { x: number; y: number }> = compact
        ? {
            fate: { x: width * 0.81, y: height * 0.64 },
            story: { x: width * 0.9, y: height * 0.44 },
            memory: { x: width * 0.68, y: height * 0.81 },
          }
        : {
            fate: { x: width * 0.89, y: height * 0.62 },
            story: { x: width * 0.94, y: height * 0.4 },
            memory: { x: width * 0.79, y: height * 0.78 },
          };

      bodies.current.forEach((body, index) => {
        const size =
          body.id === "fate"
            ? compact
              ? 60
              : 66
            : compact
              ? 54
              : 60;
        resizeBody(body, size, size);
        const anchor = anchors[body.id];
        placeBody(
          body,
          anchor.x - size / 2,
          anchor.y - size / 2,
          bounds.current,
        );
        applyBody(index);
      });
    };

    const resizeObserver = new ResizeObserver(() => layout());
    const headerElement =
      document.querySelector<HTMLElement>(".site-shell > header");
    if (headerElement) resizeObserver.observe(headerElement);
    const consentElement =
      document.querySelector<HTMLElement>(".consent-notice");
    if (consentElement) resizeObserver.observe(consentElement);

    const loop = (now: number) => {
      if (!running) return;
      frame = requestAnimationFrame(loop);
      const elapsed = now - lastFrame;
      if (frameInterval && elapsed < frameInterval) return;
      lastFrame = now;
      if (document.hidden || paused.current || modalOpen) {
        scrollDelta.current = 0;
        return;
      }

      const dt = Math.min(0.033, Math.max(0.001, elapsed / 1000));
      const scrollPush = scrollDelta.current;
      if (Math.abs(scrollPush) > 0.5) {
        scrollDelta.current = 0;
        const push = clamp(scrollPush * 0.32, -90, 90);
        bodies.current.forEach((body) => {
          body.vy -= push;
          body.angularVelocity += push * 0.0007 * body.spin;
        });
      }

      stepBodies(
        bodies.current,
        dt,
        now / 1000,
        bounds.current,
        pointer.current,
      );
      bodies.current.forEach((_, index) => applyBody(index));
    };

    const stop = () => {
      running = false;
      if (frame !== null) cancelAnimationFrame(frame);
      frame = null;
    };

    const start = () => {
      if (running || reduced.current) return;
      running = true;
      lastFrame = performance.now();
      frame = requestAnimationFrame(loop);
    };

    const media = window.matchMedia("(prefers-reduced-motion: reduce)");
    const syncMotion = () => {
      reduced.current = media.matches;
      shell.dataset.motion = reduced.current
        ? "reduced"
        : lowPower
          ? "lite"
          : "full";
      if (reduced.current) {
        stop();
        layout();
      } else {
        layout();
        start();
      }
    };

    const onPointerMove = (event: PointerEvent) => {
      if (event.pointerType === "touch") {
        pointer.current.active = false;
        return;
      }
      pointer.current = {
        x: event.clientX,
        y: event.clientY,
        active: true,
      };
    };
    const onPointerLeave = () => {
      pointer.current.active = false;
    };
    const onScroll = () => {
      const next = window.scrollY;
      scrollDelta.current += next - lastScroll;
      lastScroll = next;
    };
    const onResize = () => layout();
    const onVisibility = () => {
      if (!document.hidden) lastFrame = performance.now();
    };

    window.addEventListener("pointermove", onPointerMove, { passive: true });
    document.addEventListener("pointerleave", onPointerLeave);
    window.addEventListener("scroll", onScroll, { passive: true });
    window.addEventListener("resize", onResize, { passive: true });
    document.addEventListener("visibilitychange", onVisibility);
    media.addEventListener("change", syncMotion);

    const syncModal = () => {
      modalOpen = Boolean(document.querySelector("dialog[open]"));
    };
    const modalObserver = new MutationObserver(syncModal);
    modalObserver.observe(document.body, {
      subtree: true,
      attributes: true,
      attributeFilter: ["open"],
    });
    syncModal();

    const observer = new MutationObserver(() => layout());
    const siteShell = shell.closest(".site-shell");
    if (siteShell) observer.observe(siteShell, { childList: true });

    shell.dataset.physics = "true";
    layout();
    syncMotion();

    return () => {
      stop();
      media.removeEventListener("change", syncMotion);
      window.removeEventListener("pointermove", onPointerMove);
      document.removeEventListener("pointerleave", onPointerLeave);
      window.removeEventListener("scroll", onScroll);
      window.removeEventListener("resize", onResize);
      document.removeEventListener("visibilitychange", onVisibility);
      observer.disconnect();
      modalObserver.disconnect();
      resizeObserver.disconnect();
      delete shell.dataset.physics;
      delete shell.dataset.motion;
    };
  }, []);

  function startDrag(
    event: ReactPointerEvent<HTMLButtonElement>,
    index: number,
  ) {
    if (reduced.current || event.button !== 0) return;
    const body = bodies.current[index];
    if (!body) return;
    const state: DragState = {
      index,
      pointerId: event.pointerId,
      offsetX: event.clientX - body.x,
      offsetY: event.clientY - body.y,
      startX: event.clientX,
      startY: event.clientY,
      lastX: event.clientX,
      lastY: event.clientY,
      lastTime: performance.now(),
      moved: false,
    };
    drag.current = state;
    body.dragging = true;
    body.hovered = true;
    body.vx = 0;
    body.vy = 0;
    body.angularVelocity *= 0.2;
    suppressClick.current = false;
    try {
      event.currentTarget.setPointerCapture(event.pointerId);
    } catch {
      // Pointer capture is a progressive enhancement; the button still works.
    }
    event.currentTarget.style.zIndex = "3";
  }

  function moveDrag(
    event: ReactPointerEvent<HTMLButtonElement>,
    index: number,
  ) {
    const state = drag.current;
    if (!state || state.index !== index || state.pointerId !== event.pointerId)
      return;
    const body = bodies.current[index];
    if (!body) return;
    const now = performance.now();
    const dt = Math.max(8, now - state.lastTime);
    const dx = event.clientX - state.lastX;
    const dy = event.clientY - state.lastY;
    body.x = clamp(
      event.clientX - state.offsetX,
      bounds.current.minX,
      bounds.current.maxX,
    );
    body.y = clamp(
      event.clientY - state.offsetY,
      bounds.current.minY,
      bounds.current.maxY,
    );
    body.vx = clamp((dx / dt) * 1000, -1200, 1200);
    body.vy = clamp((dy / dt) * 1000, -1200, 1200);
    body.angularVelocity = clamp(
      body.angularVelocity +
        dx * 0.012 * (body.id === "fate" ? 1.6 : 1),
      -9,
      9,
    );
    if (
      Math.hypot(event.clientX - state.startX, event.clientY - state.startY) >
      6
    )
      state.moved = true;
    state.lastX = event.clientX;
    state.lastY = event.clientY;
    state.lastTime = now;
    apply.current(index);
  }

  function endDrag(
    event: ReactPointerEvent<HTMLButtonElement>,
    index: number,
    cancelled = false,
  ) {
    const state = drag.current;
    if (!state || state.index !== index || state.pointerId !== event.pointerId)
      return;
    const body = bodies.current[index];
    if (body) {
      body.dragging = false;
      if (cancelled) {
        body.vx = 0;
        body.vy = 0;
      } else {
        body.vx = clamp(body.vx, -1100, 1100);
        body.vy = clamp(body.vy, -1100, 1100);
      }
      body.angularVelocity = clamp(body.angularVelocity, -8, 8);
    }
    drag.current = null;
    if (state.moved) {
      suppressClick.current = true;
      window.setTimeout(() => {
        suppressClick.current = false;
      }, 0);
    }
    event.currentTarget.style.zIndex = "";
    try {
      event.currentTarget.releasePointerCapture(event.pointerId);
    } catch {
      // The pointer may already have been released by the browser.
    }
  }

  function handleClick(
    event: ReactMouseEvent<HTMLButtonElement>,
    key: ToolKey,
  ) {
    if (suppressClick.current) {
      event.preventDefault();
      suppressClick.current = false;
      return;
    }
    launch(key);
  }

  function close() {
    dialog.current?.close();
    setActive(null);
  }

  return (
    <>
      <div
        ref={container}
        className="floating-tools"
        role="group"
        aria-label={tr("Fun tools")}
      >
        {tools.map((tool, index) => {
          return (
            <button
              key={tool.key}
              ref={(element) => {
                buttons.current[index] = element;
              }}
              type="button"
              className="float-tool"
              data-key={tool.key}
              style={
                {
                  "--index": index,
                  "--tone": tool.tone,
                } as CSSProperties
              }
              aria-label={`${tool.label} — ${tr(tool.translation)} — ${tr(tool.hint)}`}
              aria-haspopup="dialog"
              onPointerDown={(event) => startDrag(event, index)}
              onPointerMove={(event) => moveDrag(event, index)}
              onPointerUp={(event) => endDrag(event, index)}
              onPointerCancel={(event) => endDrag(event, index, true)}
              onLostPointerCapture={(event) =>
                endDrag(event, index, true)
              }
              onPointerEnter={() => {
                const body = bodies.current[index];
                if (body) {
                  body.hovered = true;
                  if (body.id === "fate") body.angularVelocity += 0.7;
                }
              }}
              onPointerLeave={() => {
                const body = bodies.current[index];
                if (body) body.hovered = false;
              }}
              onClick={(event) => handleClick(event, tool.key)}
            >
              <img
                className="float-tool-avatar"
                src={tool.avatar}
                alt=""
                loading="lazy"
                decoding="async"
                draggable={false}
              />
              <span className="float-tool-label">
                <strong>{tool.label}</strong>
                <small className="float-tool-translation">
                  {tr(tool.translation)}
                </small>
                <small>{tr(tool.hint)}</small>
              </span>
            </button>
          );
        })}
      </div>
      {active && (
        <dialog
          ref={dialog}
          className="fun-dialog"
          data-tool={active}
          style={{ "--tone": tools.find((tool) => tool.key === active)!.tone } as CSSProperties}
          aria-labelledby={`fun-${active}-title`}
          onCancel={(event) => {
            event.preventDefault();
            close();
          }}
          onClick={(event) => {
            if (event.target === event.currentTarget) {
              const box = event.currentTarget.getBoundingClientRect();
              if (
                event.clientX < box.left ||
                event.clientX > box.right ||
                event.clientY < box.top ||
                event.clientY > box.bottom
              )
                close();
            }
          }}
        >
          <button
            type="button"
            className="fun-dialog-close"
            aria-label={tr("Close")}
            onClick={close}
          >
            <X size={19} aria-hidden="true" />
          </button>
          <div className="fun-dialog-shell">
            <img
              className="fun-dialog-logo"
              src={active === "story" ? nextStoryLogo : byMemoryLogo}
              alt={tr(active === "story" ? "YOUR NEXT STORY" : "BY MEMORY")}
              width={active === "story" ? 400 : 387}
              height={active === "story" ? 464 : 512}
              decoding="async"
            />
            <span className="eyebrow">{formCopy[active].eyebrow}</span>
            <span className="eyebrow-translation">
              {tr(active === "story" ? "YOUR NEXT STORY" : "BY MEMORY")}
            </span>
            <h2 id={`fun-${active}-title`}>{tr(formCopy[active].title)}</h2>
            <p>{tr(formCopy[active].description)}</p>
            <ToolForm
              key={active}
              tool={active}
              onNavigate={close}
            />
          </div>
        </dialog>
      )}
    </>
  );
}
