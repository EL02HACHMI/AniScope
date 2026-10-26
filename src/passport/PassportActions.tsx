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
 * tracking plus a save-to-list toggle and a local rating. Everything is
 * stored in the browser only; no account and no network request is involved.
 */
export function PassportActions({ anime }: { anime: Anime }) {
  const record = usePassport();
  useEffect(() => {
    passportStore.trackViewed(anime);
    // Track each anime at most once per mount.
  }, [anime.id]);
  const saved = passportHas(record, "watchlist", anime.id);
  const rating = record.ratings.find((row) => row.id === anime.id);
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
      <label className="passport-rate">
        {tr("My rating")}
        <select
          value={rating ? String(rating.rating) : ""}
          onChange={(event) => {
            const value = event.target.value;
            passportStore.setRating(
              anime,
              value === "" ? null : Number(value),
            );
          }}
        >
          <option value="">{tr("Not rated")}</option>
          {Array.from({ length: 10 }, (_, index) => index + 1).map((value) => (
            <option value={value} key={value}>
              {value}/10
            </option>
          ))}
        </select>
      </label>
      <small className="muted passport-privacy">
        {tr("Stored only in this browser — see your passport for details.")}
      </small>
    </div>
  );
}
