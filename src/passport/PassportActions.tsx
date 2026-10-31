import { useEffect } from "react";
import { Bookmark, BookmarkCheck } from "lucide-react";
import { tr } from "../i18n";
import {
  passportHas,
  passportStore,
  usePassport,
} from "./passport-store";
import type { Anime } from "../shared/types";
import "./passport.css";

/**
 * Detail-page actions feeding the local anime passport: automatic view
 * tracking plus a save-to-list toggle. Everything is stored in the browser
 * only; no account and no network request is involved.
 */
export function PassportActions({ anime }: { anime: Anime }) {
  const record = usePassport();
  useEffect(() => {
    passportStore.trackViewed(anime);
    // Track each anime at most once per mount.
  }, [anime.id]);
  const saved = passportHas(record, "watchlist", anime.id);
  return (
    <div className="passport-actions" aria-label={tr("My anime passport")}>
      <button
        type="button"
        className={`button secondary passport-save${saved ? " saved" : ""}`}
        aria-pressed={saved}
        onClick={() => passportStore.toggleWatchlist(anime)}
      >
        {saved ? (
          <BookmarkCheck size={16} aria-hidden="true" />
        ) : (
          <Bookmark size={16} aria-hidden="true" />
        )}
        {saved ? tr("Saved to my list") : tr("Add to my list")}
      </button>
      <small className="muted passport-privacy">
        {tr("Stored only in this browser — see your passport for details.")}
      </small>
    </div>
  );
}
