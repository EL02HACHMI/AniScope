import { useEffect, useState } from "react";
import {
  clearStoredProfile,
  loadStoredProfile,
  saveStoredProfile,
  type StoredProfile,
} from "./connect";

const PKCE_KEY = "aniscope.personal-pkce.v1";

type State =
  | { kind: "checking" }
  | { kind: "not-configured" }
  | { kind: "ready"; url: string }
  | { kind: "importing" }
  | { kind: "done"; profile: StoredProfile }
  | { kind: "error"; message: string };

function originBase() {
  return window.location.origin + "/passport";
}

function randomVerifier() {
  const bytes = new Uint8Array(24);
  crypto.getRandomValues(bytes);
  return Array.from(bytes, (b) => b.toString(16).padStart(2, "0")).join("");
}

/**
 * Connect an external anime history to the local passport. The server stays
 * stateless: it exchanges the code, reduces the list to a small profile, and
 * returns it; this component stores only that derived profile.
 */
export function PersonalImportPanel() {
  const [state, setState] = useState<State>({ kind: "checking" });
  const [profile, setProfile] = useState<StoredProfile | null>(() =>
    loadStoredProfile(),
  );

  useEffect(() => {
    const params = new URLSearchParams(window.location.search);
    const provider = params.get("import");
    const code = params.get("code");
    if (provider && code) {
      setState({ kind: "importing" });
      const verifier = sessionStorage.getItem(`${PKCE_KEY}${provider}`) || "";
      const redirect = originBase();
      void (async () => {
        try {
          const query =
            `/api/v1/personal/import?provider=${encodeURIComponent(provider)}` +
            `&code=${encodeURIComponent(code)}` +
            `&redirect=${encodeURIComponent(redirect)}` +
            `&code_verifier=${encodeURIComponent(verifier)}`;
          const response = await fetch(query);
          if (!response.ok) {
            let codeErr = "IMPORT_FAILED";
            try {
              codeErr = (await response.json())?.error?.code || codeErr;
            } catch {
              /* ignore */
            }
            throw new Error(codeErr);
          }
          const imported = (await response.json()) as StoredProfile;
          saveStoredProfile(imported);
          setProfile(imported);
          setState({ kind: "done", profile: imported });
          window.history.replaceState({}, "", "/passport");
        } catch {
          setState({ kind: "error", message: "Import failed. Please try again." });
          window.history.replaceState({}, "", "/passport");
        }
      })();
      return;
    }
    if (profile) {
      setState({ kind: "done", profile });
      return;
    }
    void (async () => {
      const redirect = originBase();
      const query = `/api/v1/personal/auth-url?provider=anilist&redirect=${encodeURIComponent(redirect)}`;
      try {
        const response = await fetch(query);
        if (response.status === 503) {
          setState({ kind: "not-configured" });
          return;
        }
        if (!response.ok) {
          setState({ kind: "error", message: "Unable to check import status." });
          return;
        }
        const data = (await response.json()) as { url: string };
        setState({ kind: "ready", url: data.url });
      } catch {
        setState({ kind: "error", message: "Unable to check import status." });
      }
    })();
  }, [profile]);

  const connect = (source: "anilist" | "myanimelist") => {
    if (state.kind !== "ready") return;
    sessionStorage.setItem(`${PKCE_KEY}${source}`, randomVerifier());
    window.location.href = state.url;
  };

  return (
    <section className="panel personal-import-panel">
      <h2>Personal scores · import your history</h2>

      {state.kind === "checking" && <p>Checking import availability…</p>}

      {state.kind === "not-configured" && (
        <p>
          Import is built and waiting for API keys. Once the operator adds
          AniList/MyAnimeList OAuth credentials, your scores will personalize
          here automatically.
        </p>
      )}

      {state.kind === "ready" && (
        <div className="personal-import-actions">
          <p>
            Connect your AniList to base your personal-fit score on your actual
            viewing history instead of just this browser.
          </p>
          <button
            type="button"
            className="button primary"
            onClick={() => connect("anilist")}
          >
            Connect AniList
          </button>
        </div>
      )}

      {state.kind === "importing" && <p>Importing your history…</p>}

      {state.kind === "error" && (
        <p className="muted">{state.message} Your local passport is unaffected.</p>
      )}

      {state.kind === "done" && profile && (
        <div className="personal-import-done">
          <p>
            Connected as <strong>{profile.username}</strong> —{" "}
            {profile.ratedCount} rated titles imported. Your personal-fit score
            now uses this history alongside your local ratings.
          </p>
          {profile.genres.length > 0 && (
            <ul className="personal-import-genres">
              {profile.genres.slice(0, 5).map((row) => (
                <li key={row.genre}>
                  {row.genre} <span>({row.count})</span>
                </li>
              ))}
            </ul>
          )}
          <button
            type="button"
            className="button secondary"
            onClick={() => {
              clearStoredProfile();
              setProfile(null);
              setState({ kind: "checking" });
            }}
          >
            Disconnect
          </button>
        </div>
      )}
    </section>
  );
}
