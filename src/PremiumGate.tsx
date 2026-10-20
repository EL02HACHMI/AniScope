import { useEffect, useId, useRef, useState } from "react";
import type { ReactNode } from "react";
import { createPortal } from "react-dom";
import { Link } from "react-router-dom";
import { LockKeyhole, X } from "lucide-react";
import { tr } from "./i18n";
import {
  premiumFeatureCopy,
  type PremiumFeature,
} from "./shared/premium-offer";

/**
 * Masque le contenu Premium derrière un bouton : rien n'est affiché
 * (ni flouté) tant que l'utilisateur ne demande pas à voir la section.
 * Une fois ouvert, la note affiche une accroche et un lien vers /premium.
 */
export function PremiumGate({
  label,
  children,
  feature = "editorial",
}: {
  label: string;
  children: ReactNode;
  feature?: PremiumFeature;
}) {
  const [open, setOpen] = useState(false);
  const [closing, setClosing] = useState(false);
  const dialog = useRef<HTMLDialogElement>(null);
  const trigger = useRef<HTMLButtonElement>(null);
  const timer = useRef<ReturnType<typeof setTimeout> | undefined>(undefined);
  const titleId = useId();
  const copy = premiumFeatureCopy[feature];
  useEffect(() => {
    if (!open) return;
    const previous = document.body.style.overflow;
    document.body.style.overflow = "hidden";
    dialog.current?.showModal();
    return () => {
      clearTimeout(timer.current);
      document.body.style.overflow = previous;
    };
  }, [open]);
  function close() {
    if (closing) return;
    setClosing(true);
    timer.current = setTimeout(
      () => {
        dialog.current?.close();
        setOpen(false);
        setClosing(false);
        trigger.current?.focus();
      },
      window.matchMedia("(prefers-reduced-motion: reduce)").matches ? 0 : 180,
    );
  }
  return (
    <div className="premium-gate">
      <button
        type="button"
        className="premium-gate-toggle"
        ref={trigger}
        aria-haspopup="dialog"
        aria-expanded={open}
        onClick={() => setOpen(true)}
      >
        <span className="premium-gate-orb" aria-hidden="true">
          <LockKeyhole size={19} />
        </span>
        <span className="premium-gate-label">{label}</span>
      </button>
      {open &&
        createPortal(
          <dialog
            ref={dialog}
            className="premium-dialog"
            data-closing={closing}
            aria-labelledby={titleId}
            onKeyDown={(event) => {
              if (event.key !== "Tab") return;
              const controls = [...event.currentTarget.querySelectorAll<HTMLElement>(
                'button:not(:disabled), a[href], input:not(:disabled), select:not(:disabled), textarea:not(:disabled), [tabindex="0"]',
              )].filter((element) => element.getClientRects().length > 0);
              const first = controls[0];
              const last = controls.at(-1);
              if (event.shiftKey && document.activeElement === first) {
                event.preventDefault();
                last?.focus();
              } else if (!event.shiftKey && document.activeElement === last) {
                event.preventDefault();
                first?.focus();
              }
            }}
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
              className="premium-dialog-close"
              aria-label="Close Premium window"
              onClick={close}
            >
              <X size={20} aria-hidden="true" />
            </button>
            <span className="eyebrow">AniWorth Premium</span>
            <h2 id={titleId}>{copy.title}</h2>
            <p>{copy.description}</p>
            <ul>
              {copy.benefits.map((benefit) => (
                <li key={benefit}>{benefit}</li>
              ))}
            </ul>
            {children}
            <p className="premium-gate-note small muted">
              {tr("Premium unlocks personalized AI verdicts.")}{" "}
              <Link to="/premium">{tr("See Premium plans")}</Link>
            </p>
            <Link className="button primary" to="/premium" onClick={close}>
              Explore Premium
            </Link>
          </dialog>,
          document.body,
        )}
    </div>
  );
}
