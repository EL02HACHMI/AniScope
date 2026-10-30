import { Link } from "react-router-dom";
import { loadStoredProfile } from "../personal/connect";

/** A quiet, dismissible nudge to connect an external history for personal scores. */
export function PersonalFitPrompt() {
  if (loadStoredProfile()) return null;
  return (
    <aside className="personal-fit-prompt" aria-label="Personalized scores">
      <span className="personal-fit-prompt-mark" aria-hidden="true">✦</span>
      <p>
        <strong>Want scores built for you?</strong> Connect your AniList or
        MyAnimeList history for a personal-fit signal on every title.
      </p>
      <Link to="/passport#connect">Connect</Link>
    </aside>
  );
}
