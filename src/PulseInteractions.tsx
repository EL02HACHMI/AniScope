import { useId, useState } from "react";

const pollOptions = ["Watching", "On my list", "Not for me"] as const;
type PollChoice = (typeof pollOptions)[number];
type PollProps = { slug: string; question: string };
type ShareProps = { slug: string; title: string };

export function PulsePoll(props: PollProps) {
  return <DevicePoll key={props.slug} {...props} />;
}

function DevicePoll({ slug, question }: PollProps) {
  const descriptionId = useId();
  const storageKey = `aniworth:pulse:poll:${slug}`;
  const [state, setState] = useState(() => {
    try {
      const stored = window.localStorage.getItem(storageKey);
      const choice = pollOptions.find((option) => option === stored) ?? null;
      return { choice, message: "" };
    } catch {
      return {
        choice: null as PollChoice | null,
        message: "Device storage is unavailable. Your choice may not be saved.",
      };
    }
  });

  function choose(choice: PollChoice | null) {
    let message: string;
    try {
      if (choice === null) window.localStorage.removeItem(storageKey);
      else window.localStorage.setItem(storageKey, choice);
      message =
        choice === null
          ? "Your choice has been cleared."
          : "Your choice is saved on this device.";
    } catch {
      message =
        choice === null
          ? "Your choice is cleared for this visit, but could not be removed from device storage."
          : "Your choice is selected for this visit, but could not be saved on this device.";
    }
    setState({ choice, message });
  }

  return (
    <section className="pulse-poll" aria-label="Personal poll">
      <fieldset aria-describedby={descriptionId}>
        <legend>{question}</legend>
        <p id={descriptionId}>
          Your choice stays on this device. No public vote counts.
        </p>
        <div className="pulse-poll-options">
          {pollOptions.map((option) => (
            <button
              key={option}
              type="button"
              className="pulse-button"
              aria-pressed={state.choice === option}
              onClick={() => choose(option)}
            >
              {option}
            </button>
          ))}
        </div>
        {state.choice !== null && (
          <button
            type="button"
            className="pulse-button pulse-button-secondary"
            onClick={() => choose(null)}
          >
            Clear choice
          </button>
        )}
      </fieldset>
      <p role="status">{state.message}</p>
    </section>
  );
}

function escapeXML(value: string) {
  // Keep only XML 1.0 characters, including valid supplementary Unicode pairs.
  return Array.from(value)
    .filter((character) => {
      const code = character.codePointAt(0)!;
      return (
        code === 9 ||
        code === 10 ||
        code === 13 ||
        (code >= 0x20 && code <= 0xd7ff) ||
        (code >= 0xe000 && code <= 0xfffd) ||
        (code >= 0x10000 && code <= 0x10ffff)
      );
    })
    .join("")
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&apos;");
}

function wrapTitle(title: string) {
  const characters = Array.from(title.replace(/\s+/gu, " ").trim());
  const lines: string[] = [];
  while (characters.length && lines.length < 6) {
    let length = Math.min(26, characters.length);
    if (characters.length > length) {
      const space = characters.slice(0, length + 1).lastIndexOf(" ");
      if (space > 10) length = space;
    }
    const line = characters.splice(0, length).join("").trim();
    while (characters[0] === " ") characters.shift();
    lines.push(line);
  }
  if (characters.length)
    lines[5] = `${Array.from(lines[5]).slice(0, 25).join("").trimEnd()}…`;
  return lines.length ? lines : ["Anime Pulse"];
}

export function createPulseShareSVG(title: string, url: string) {
  const lines = wrapTitle(title);
  return `<svg xmlns="http://www.w3.org/2000/svg" width="1200" height="630" viewBox="0 0 1200 630" role="img" aria-labelledby="card-title">
  <title id="card-title">${escapeXML(title)}</title>
  <defs>
    <linearGradient id="background" x2="1" y2="1"><stop stop-color="#11182e"/><stop offset="1" stop-color="#33234f"/></linearGradient>
    <linearGradient id="ribbon"><stop stop-color="#79efce"/><stop offset="1" stop-color="#a694ff"/></linearGradient>
  </defs>
  <rect width="1200" height="630" fill="url(#background)"/>
  <g fill="none" stroke="url(#ribbon)">
    <circle cx="1080" cy="160" r="240" stroke-width="2" opacity=".5"/>
    <circle cx="1080" cy="160" r="180" stroke-width="32" opacity=".15"/>
    <path d="M0 500 Q300 320 580 530 T1200 420" stroke-width="65" opacity=".12"/>
    <path d="M820 0 L1000 240 880 410 1200 600" stroke-width="4" opacity=".6"/>
  </g>
  <g font-family="sans-serif" fill="#ffffff">
    <text x="72" y="92" font-size="28" font-weight="700" letter-spacing="4">Anime Pulse</text>
    <text font-size="40" font-weight="700">${lines.map((line, index) => `<tspan x="72" y="${190 + index * 50}">${escapeXML(line)}</tspan>`).join("")}</text>
    <path d="M72 522 H1128" stroke="#79efce" stroke-width="2"/>
    <text x="72" y="570" font-size="20"${Array.from(url).length > 80 ? ' textLength="1056" lengthAdjust="spacingAndGlyphs"' : ""}>${escapeXML(url)}</text>
  </g>
</svg>`;
}

export function PulseShare(props: ShareProps) {
  return <ArticleShare key={props.slug} {...props} />;
}

function ArticleShare({ slug, title }: ShareProps) {
  const [message, setMessage] = useState("");
  const [showURL, setShowURL] = useState(false);
  const url = `${window.location.origin}/pulse/${encodeURIComponent(slug)}`;

  async function copyLink() {
    setMessage("");
    try {
      await navigator.clipboard.writeText(url);
      setShowURL(false);
      setMessage("Link copied.");
    } catch {
      setShowURL(true);
      setMessage(
        "Automatic copying is unavailable. Select and copy the link below.",
      );
    }
  }

  async function shareArticle() {
    setMessage("");
    setShowURL(false);
    try {
      if (typeof navigator.share === "function") {
        await navigator.share({ title, url });
        setMessage("Article shared.");
      } else {
        await copyLink();
      }
    } catch (error) {
      if (
        typeof error === "object" &&
        error !== null &&
        "name" in error &&
        error.name === "AbortError"
      ) {
        setMessage("Sharing canceled.");
        return;
      }
      await copyLink();
    }
  }

  function downloadCard() {
    let objectURL: string | undefined;
    let link: HTMLAnchorElement | undefined;
    try {
      const blob = new Blob([createPulseShareSVG(title, url)], {
        type: "image/svg+xml;charset=utf-8",
      });
      objectURL = URL.createObjectURL(blob);
      link = document.createElement("a");
      link.href = objectURL;
      link.download = "anime-pulse-share-card.svg";
      document.body.appendChild(link);
      link.click();
      setMessage("Share card download requested.");
    } catch {
      setMessage(
        "The share card could not be downloaded. You can still copy the article link.",
      );
    } finally {
      link?.remove();
      // Give the browser time to consume the download before releasing its Blob.
      if (objectURL !== undefined) {
        const downloadURL = objectURL;
        window.setTimeout(() => URL.revokeObjectURL(downloadURL), 1000);
      }
    }
  }

  return (
    <section className="pulse-share" aria-label="Share this article">
      <button
        type="button"
        className="pulse-button"
        onClick={() => void shareArticle()}
      >
        Share article
      </button>
      <button
        type="button"
        className="pulse-button pulse-button-secondary"
        onClick={() => void copyLink()}
      >
        Copy link
      </button>
      <button
        type="button"
        className="pulse-button pulse-button-secondary"
        onClick={downloadCard}
      >
        Download share card
      </button>
      {showURL && (
        <label>
          Article URL
          <input
            type="url"
            readOnly
            value={url}
            onFocus={(event) => event.currentTarget.select()}
          />
        </label>
      )}
      <p role="status">{message}</p>
    </section>
  );
}
