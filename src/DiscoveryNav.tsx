import { useEffect, useId, useRef, useState } from "react";
import { BookOpen, BookUser, ChevronDown, MessagesSquare } from "lucide-react";
import { NavLink, useLocation } from "react-router-dom";
import "./discovery-nav.css";

export function DiscoveryNav({ mobile = false }: { mobile?: boolean }) {
  const [open, setOpen] = useState(false);
  const id = useId();
  const panelId = `discovery-nav-${id}`;
  const root = useRef<HTMLDivElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const location = useLocation();
  const active = /^\/(guides|pulse|passport)(\/|$)/.test(location.pathname);

  useEffect(() => {
    setOpen(false);
  }, [location]);

  useEffect(() => {
    if (!open) return;
    const closeOutside = (event: PointerEvent) => {
      if (
        event.target instanceof Node &&
        !root.current?.contains(event.target)
      ) {
        setOpen(false);
      }
    };
    document.addEventListener("pointerdown", closeOutside, true);
    return () =>
      document.removeEventListener("pointerdown", closeOutside, true);
  }, [open]);

  return (
    <div
      ref={root}
      className={`discovery-nav${mobile ? " discovery-nav--mobile" : ""}${active ? " active" : ""}`}
      onKeyDown={(event) => {
        if (event.key === "Escape" && open) {
          event.preventDefault();
          event.stopPropagation();
          setOpen(false);
          trigger.current?.focus();
        }
      }}
    >
      <button
        ref={trigger}
        type="button"
        className={`discovery-nav-trigger${active ? " active" : ""}`}
        aria-expanded={open}
        aria-controls={panelId}
        onClick={() => setOpen((value) => !value)}
      >
        Explore
        <ChevronDown size={14} aria-hidden="true" />
      </button>
      <div id={panelId} className="discovery-nav-panel" hidden={!open}>
        <NavLink
          to="/guides"
          className="discovery-nav-card"
          aria-labelledby={`${id}-guides-title`}
          aria-describedby={`${id}-guides-description`}
          onClick={() => setOpen(false)}
        >
          <BookOpen size={20} aria-hidden="true" />
          <span>
            <strong id={`${id}-guides-title`}>Guides</strong>
            <span id={`${id}-guides-description`}>
              Curated routes to your next anime.
            </span>
          </span>
        </NavLink>
        <NavLink
          to="/pulse"
          className="discovery-nav-card"
          aria-labelledby={`${id}-pulse-title`}
          aria-describedby={`${id}-pulse-description`}
          onClick={() => setOpen(false)}
        >
          <MessagesSquare size={20} aria-hidden="true" />
          <span>
            <strong id={`${id}-pulse-title`}>Anime Pulse</strong>
            <span id={`${id}-pulse-description`}>
              Anime conversations worth following.
            </span>
          </span>
        </NavLink>
        <NavLink
          to="/passport"
          className="discovery-nav-card"
          aria-labelledby={`${id}-passport-title`}
          aria-describedby={`${id}-passport-description`}
          onClick={() => setOpen(false)}
        >
          <BookUser size={20} aria-hidden="true" />
          <span>
            <strong id={`${id}-passport-title`}>Passport</strong>
            <span id={`${id}-passport-description`}>
              Your private anime journal, stored in your browser.
            </span>
          </span>
        </NavLink>
      </div>
    </div>
  );
}
