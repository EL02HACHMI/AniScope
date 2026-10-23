import { useEffect, useRef, useState } from "react";
import type { CSSProperties, FormEvent } from "react";
import { Link } from "react-router-dom";
import { ArrowRight, X } from "lucide-react";
import { api, ApiError, useAPI, type Config } from "./api";
import { tr, useLocale } from "./i18n";
import { animeHref } from "./shared/slug";
import type { MemorySearchResponse } from "./shared/memory-search";
import { Notice } from "./components";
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

  function launch(key: ToolKey) {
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
    const handler = () => setActive("memory");
    window.addEventListener("aniworth:memory", handler);
    return () => window.removeEventListener("aniworth:memory", handler);
  }, []);

  function close() {
    dialog.current?.close();
    setActive(null);
  }

  return (
    <>
      <div className="floating-tools" role="group" aria-label={tr("Fun tools")}>
        {tools.map((tool, index) => {
          return (
            <button
              key={tool.key}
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
              onClick={() => launch(tool.key)}
            >
              <img
                className="float-tool-avatar"
                src={tool.avatar}
                alt=""
                loading="lazy"
                decoding="async"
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
