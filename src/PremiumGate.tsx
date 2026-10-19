import { useState } from "react";
import type { ReactNode } from "react";
import { Link } from "react-router-dom";
import { ChevronDown, LockKeyhole } from "lucide-react";
import { tr } from "./i18n";

/**
 * Masque le contenu Premium derrière un bouton : rien n'est affiché
 * (ni flouté) tant que l'utilisateur ne demande pas à voir la section.
 * Une fois ouvert, la note affiche une accroche et un lien vers /premium.
 */
export function PremiumGate({
  label,
  children,
}: {
  label: string;
  children: ReactNode;
}) {
  const [open, setOpen] = useState(false);
  return (
    <div className="premium-gate">
      <button
        type="button"
        className="button secondary premium-gate-toggle"
        aria-expanded={open}
        onClick={() => setOpen((value) => !value)}
      >
        {open ? (
          <ChevronDown size={15} aria-hidden="true" />
        ) : (
          <LockKeyhole size={15} aria-hidden="true" />
        )}
        {open ? tr("Masquer") : label}
      </button>
      {open && (
        <div className="premium-gate-body">
          {children}
          <p className="premium-gate-note small muted">
            {tr("Premium unlocks personalized AI verdicts.")}{" "}
            <Link to="/premium">{tr("See Premium plans")}</Link>
          </p>
        </div>
      )}
    </div>
  );
}
